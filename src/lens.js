import * as T from 'three'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import {DEFAULT_FISHEYE,DEFAULT_WIDE_FISHEYE,normalizeFisheye,normalizeWideFisheye,fisheyeFov,wideFisheyeFov,wideBarrelCoefficient,projectWideLabel,projectBarrelLabel,lensOpticsGLSL,titleTapeGLSL,neutralHighlightGLSL} from './lens-optics.js'
import {makeSmokeDepth} from './pc-smoke-depth.js'
import {makeScreenAO,screenAOResolve} from './screen-ao.js'

// The scene target has exactly one mip. Use explicit LOD in the edge
// search so derivatives remain defined when neighbouring pixels exit at
// different iterations. Defer the four diagonals until the contrast test.
// Preserve all taps and weights for the pixels that need smoothing.
function resolveFilter(source){
  const diagonals=source.match(/l\.ne = SampleLuminance[\s\S]*?l\.sw = SampleLuminance[^;]+;/)?.[0]
  const shader=source.replace('texture( tex2D, uv )','textureLod( tex2D, uv, 0.0 )')
  const center='l.m = SampleLuminance( tex2D, uv );'
  const neighborhood='SampleLuminanceNeighborhood( sampler2D tex2D, vec2 texSize, vec2 uv )'
  const call='SampleLuminanceNeighborhood( tex2D, texSize, uv )'
  const paths=/if \( ShouldSkipPixel\( luminance \) \) \{\s+return Sample\( tex2D, uv \);\s+\}([\s\S]*?)return Sample\( tex2D, uv \);/
  if(!diagonals||![center,neighborhood,call,'float pixelBlend ='].every(anchor=>shader.includes(anchor))||!paths.test(shader))return shader
  // The center color already supplies the contrast test. Keep it as the
  // result on a flat pixel rather than sampling again at the same UV.
  // Retain one exit for ANGLE/D3D11 and sample the displaced UV on edges.
  return shader.replace(neighborhood,neighborhood.replace('vec2 uv )','vec2 uv, vec4 color )'))
    .replace(center,'l.m = dot( color.rgb, vec3( 0.3, 0.59, 0.11 ) );')
    .replace('LuminanceData luminance = '+call,'vec4 color = Sample( tex2D, uv );\nLuminanceData luminance = '+
      call.replace('uv )','uv, color )'))
    .replace(diagonals,'l.ne = l.nw = l.se = l.sw = 0.0;')
    .replace(paths,'if (!ShouldSkipPixel(luminance)) {$1 color = Sample( tex2D, uv ); } return color;')
    .replace('float pixelBlend =',diagonals.replaceAll('l.','luminance.')+'\nfloat pixelBlend =')
}

// A legacy material can emit a brighter or invalid fragment now that
// the scene target no longer clamps to RGBA8. Bound the lens's HDR inputs
// before arithmetic (including bloom accumulation).
const finiteHDR=`
  vec3 finiteHDR(vec3 c){
    return clamp(mix(c,vec3(0.),isnan(c)),vec3(0.),vec3(64.));
  }
`

// Resolve one bounded buffer into the canvas. FXAA only processes the 3D
// image. Dashboard typography and the thumb controls retain their native edges.
export function makeLens(renderer,{mobileSafePc=false}={}){
  const target=new T.WebGLRenderTarget(1,1,{
    depthBuffer:true,resolveDepthBuffer:false,storeMultisampledDepthBuffer:false
  })
  const gl=renderer.getContext()
  const smokeDepth=makeSmokeDepth(renderer)
  const transientDepth=[gl.DEPTH_ATTACHMENT]
  // A small fixed light buffer softens the hottest neon and exhaust on
  // the two higher settings. No effect composers or per-preset scenes.
  const bloom=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const lighting=new T.ShaderMaterial({
    uniforms:{frame:{value:target.texture},texel:{value:new T.Vector2()}},
    vertexShader:FXAAShader.vertexShader,depthTest:false,depthWrite:false,
    fragmentShader:`
      uniform sampler2D frame;
      uniform vec2 texel;
      varying vec2 vUv;
      #ifdef HDR_BLOOM
      ${finiteHDR}
      #endif
      void main(){
        vec3 total=vec3(0.);
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec3 p=texture2D(frame,vUv+vec2(float(i),float(j))*texel).rgb;
          #ifdef HDR_BLOOM
          p=finiteHDR(p);
          // Keep the energy above diffuse white, not a halo around every pale wall.
          float peak=max(p.r,max(p.g,p.b));
          total+=p*(max(peak-1.,0.)/max(peak,.0001));
          #else
          total+=smoothstep(.42,.88,max(p.r,max(p.g,p.b)))*p;
          #endif
        }
        gl_FragColor=vec4(total/9.,float(any(greaterThan(total,vec3(0.)))));
      }`
  })
  // One R8 flag covers a 2×2 block of bloom texels. The resolve samples
  // at most 1.5 bloom texels away, with bilinear filtering: the union of
  // all possible contributors is the surrounding 6×6 texels. Nine linear
  // samples read all 36 occupancy bits without losing a one-LSB glow.
  const coverage=new T.WebGLRenderTarget(1,1,{depthBuffer:false,format:T.RedFormat,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const classify=new T.ShaderMaterial({
    uniforms:{lights:{value:bloom.texture}},vertexShader:FXAAShader.vertexShader,
    depthTest:false,depthWrite:false,
    fragmentShader:`
      uniform sampler2D lights;
      void main(){
        vec2 inv=1./vec2(textureSize(lights,0));
        vec2 origin=2.*floor(gl_FragCoord.xy)-1.;
        float occupied=0.;
        for(int y=0;y<3;y++)for(int x=0;x<3;x++){
          occupied+=textureLod(lights,(origin+2.*vec2(x,y))*inv,0.).a;
        }
        gl_FragColor=vec4(step(.125,occupied),0.,0.,1.);
      }`
  })
  const material=new T.ShaderMaterial({
    uniforms:T.UniformsUtils.clone(FXAAShader.uniforms),
    vertexShader:FXAAShader.vertexShader,
    fragmentShader:`#ifdef HDR_RESOLVE
      ${finiteHDR}
      #endif
      ${lensOpticsGLSL}
      ${titleTapeGLSL}
      #ifdef HDR_RESOLVE
      ${neutralHighlightGLSL}
      #endif
      `+'uniform sampler2D bloom, region; uniform float masked, amount, rush, filtered; uniform vec4 sky,squall;\n'+resolveFilter(FXAAShader.fragmentShader).replace(
      /void main\(\s*\)/,
      `
      #ifdef PC_AO
      ${screenAOResolve}
      #endif
      #ifdef PC_FILM
      uniform vec4 heatSpan[2],heatProfile[2],heatGuard;
      uniform vec4 heatDepth[2];
      uniform vec2 heatProjection;
      uniform float heatDepthLive;
      #ifdef PC_AO
      // The exhaust segment's perspective depth interpolates in screen
      // space. Convert the scene and plume to view metres, then integrate
      // a soft finite thickness rather than a binary screen-space mask.
      float heatViewZ(float raw){return heatProjection.y/(raw*2.-1.+heatProjection.x);}
      float heatSceneZ(vec2 pixel){
        ivec2 size=textureSize(aoDepth,0);
        float raw=texelFetch(aoDepth,clamp(ivec2(pixel),ivec2(0),size-1),0).r;
        return heatViewZ(raw);
      }
      float heatVisibility(vec2 p,vec4 segment,vec4 profile,vec4 depths){
        if(heatDepthLive<.5)return 1.;
        vec2 span=segment.zw-segment.xy;
        float phase=clamp(dot(p-segment.xy,span)/max(dot(span,span),1.),0.,1.);
        float z=heatViewZ(mix(depths.x,depths.y,phase));
        float radial=length(p-mix(segment.xy,segment.zw,phase))/max(.5,mix(profile.x,profile.y,phase));
        float thickness=max(.035,mix(depths.z,depths.w,phase)*sqrt(max(0.,1.-radial*radial)));
        return smoothstep(z-thickness,z+thickness,heatSceneZ(p));
      }
      #endif
      bool heatSafe(vec2 p){
        return any(lessThan(p,heatGuard.xy))||any(greaterThan(p,heatGuard.zw));
      }
      vec2 heatWave(vec2 p,vec4 segment,vec4 profile,vec4 depths){
        if(profile.z<=0.)return vec2(0.);
        float reach=max(profile.x,profile.y);
        if(any(lessThan(p,min(segment.xy,segment.zw)-reach))||
           any(greaterThan(p,max(segment.xy,segment.zw)+reach)))return vec2(0.);
        vec2 span=segment.zw-segment.xy;
        float phase=clamp(dot(p-segment.xy,span)/max(dot(span,span),1.),0.,1.);
        vec2 center=segment.xy+span*phase;
        float radius=mix(profile.x,profile.y,phase);
        float plume=(1.-smoothstep(.15,1.,length(p-center)/max(radius,.5)))
          *smoothstep(.0,.18,phase)*(1.-smoothstep(.68,1.,phase));
        if(plume<.002)return vec2(0.);
        float t=profile.w;
        vec2 ripple=vec2(sin(p.y*.19+t*7.+sin(p.x*.101-t*3.)),
                         sin(p.x*.23-t*5.+sin(p.y*.115+t*2.)));
        #ifdef PC_AO
        if(heatDepthLive>.5){
          float visible=heatVisibility(p,segment,profile,depths);
          if(visible<.002)return vec2(0.);
          // Advect two scales along the exhaust axis, with transverse
          // curl instead of two screen-locked sine bands. Keep bounded
          // energy and a continuous phase at the 2π time wrap.
          vec2 dir=span*inversesqrt(max(dot(span,span),1.));
          vec2 across=vec2(-dir.y,dir.x);
          vec2 local=vec2(dot(p-segment.xy,dir),dot(p-center,across));
          float eddy=sin(.095*local.x-6.*t+1.4*sin(.21*local.y+3.*t));
          float shear=sin(.24*local.x-11.*t+.13*local.y+eddy);
          vec2 curl=dir*(.36*eddy+.21*cos(.29*local.y-5.*t+shear))
                   +across*(.53*shear+.24*sin(.14*local.y+7.*t+eddy));
          return (.40*ripple+.60*curl)*plume*profile.z*visible;
        }
        #endif
        return ripple*plume*profile.z;
      }
      // Refraction in projected exhaust wakes, not a screen-wide wobble.
      vec2 heatUV(vec2 uv){
        if(max(heatProfile[0].z,heatProfile[1].z)<=0.)return uv;
        vec2 p=uv/resolution;
        if(!heatSafe(p))return uv;
        vec2 a=heatWave(p,heatSpan[0],heatProfile[0],heatDepth[0]),b=heatWave(p,heatSpan[1],heatProfile[1],heatDepth[1]);
        bool first=dot(a,a)>dot(b,b);
        vec2 offset=(first?a:b)*min(6.,1./(resolution.y*100.));
        vec2 displaced=p+offset;
        if(!heatSafe(displaced))return uv;
        #ifdef PC_AO
        if(heatDepthLive>.5&&dot(offset,offset)>.0001){
          // The destination may be behind the plume while its displaced
          // sample is a nearer pole or another car. Reject that leak;
          // protect bilinear/FXAA edges with a small source-depth footprint.
          vec4 segment=first?heatSpan[0]:heatSpan[1],profile=first?heatProfile[0]:heatProfile[1],depths=first?heatDepth[0]:heatDepth[1];
          float safe=heatVisibility(displaced,segment,profile,depths);
          if(filtered>.5){
            safe=min(safe,heatVisibility(displaced+vec2(2.,0.),segment,profile,depths));
            safe=min(safe,heatVisibility(displaced-vec2(2.,0.),segment,profile,depths));
            safe=min(safe,heatVisibility(displaced+vec2(0.,2.),segment,profile,depths));
            safe=min(safe,heatVisibility(displaced-vec2(0.,2.),segment,profile,depths));
          }
          if(safe<.30)return uv;
          offset*=smoothstep(.30,.9,safe);
        }
        #endif
        return heatSafe(p+offset)?clamp(uv+offset*resolution,resolution*.5,1.-resolution*.5):uv;
      }
      #endif
      void main()`
    ).replace(
      'gl_FragColor = ApplyFXAA( tDiffuse, resolution.xy, vUv );',
      `vec4 image;
      vec2 sceneUV=vUv;
      #ifdef LENS_OPTICS
      float r2=lensRadius2(vUv);
      sceneUV=lensUV(vUv,r2);
      #endif
      #ifdef TITLE_TAPE
      sceneUV=tapeUV(sceneUV,resolution.xy);
      #endif
      #ifdef PC_FILM
      vec2 refracted=heatUV(sceneUV);
      if(filtered>.5)image=ApplyFXAA(tDiffuse,resolution.xy,refracted);
      else image=textureLod(tDiffuse,refracted,0.);
      #else
      vec2 refracted=sceneUV;
      if(filtered>.5)image=ApplyFXAA(tDiffuse,resolution.xy,refracted);
      else image=texture2D(tDiffuse,refracted);
      #endif
      #ifdef TITLE_TAPE
      image.rgb=tapeChroma(tDiffuse,image.rgb,refracted,resolution.xy);
      #endif
      #ifdef LENS_OPTICS
      if(lensFlags.y>.5 && r2>.13){
        vec2 shift=lensFringe(vUv,r2,resolution);
        vec2 rb=vec2(textureLod(tDiffuse,refracted+shift,0.).r,
                     textureLod(tDiffuse,refracted-shift,0.).b);
        image.rb=mix(image.rb,rb,.72);
      }
      #endif
      #ifdef HDR_RESOLVE
      image.rgb=finiteHDR(image.rgb);
      #endif
      if(rush>.002){
        vec2 delta=sceneUV-vec2(.5,.53);
        float edge=smoothstep(.115,.34,dot(delta,delta))*rush;
        if(edge>.01){
          vec2 dir=delta*edge*.036;
          vec3 a=texture2D(tDiffuse,sceneUV-dir).rgb;
          vec3 b=texture2D(tDiffuse,sceneUV-dir*2.).rgb;
          #ifdef HDR_RESOLVE
          a=finiteHDR(a);b=finiteHDR(b);
          #endif
          image.rgb=mix(image.rgb,(image.rgb+a+b)/3.,edge*.88);
          image.rb+=vec2(.031,.085)*edge*edge;
        }
      }
      #ifdef PC_AO
      image.rgb=resolveSceneAO(image.rgb,refracted,image.a);
      if(aoLive>1.5)image.a=1.; // private transmission does not leave the opaque canvas
      #endif
      vec2 lightUV=sceneUV;
      #ifdef PC_AO
      lightUV=refracted;
      #endif
      if(amount>0. && (masked<.5 ||
        texelFetch(region,ivec2(lightUV*vec2(textureSize(bloom,0))*.5),0).r>.5)){
        vec2 p=resolution*6.;
        vec2 q=vec2(p.x,-p.y);
        // The mask can diverge within a fragment quad; this light buffer has one mip.
        vec3 core=textureLod(bloom,lightUV,0.).rgb;
        vec3 spread=.155*(textureLod(bloom,lightUV+p,0.).rgb+textureLod(bloom,lightUV-p,0.).rgb+
          textureLod(bloom,lightUV+q,0.).rgb+textureLod(bloom,lightUV-q,0.).rgb);
        vec3 hot=core*.38+spread;
        #ifdef HDR_RESOLVE
        // Film halation around bright *neutral* emitters: warm the skirt,
        // never the lamp itself or the authored blue/pink neon. Reuses all
        // five existing bloom samples, without a second blur or target.
        float skirt=max(0.,min(spread.r,min(spread.g,spread.b))-.62*max(core.r,max(core.g,core.b)));
        image.rgb+=amount*(hot+vec3(.32,.058,.012)*skirt);
        #else
        image.rgb+=amount*hot*(1.-image.rgb);
        #endif
      }
      // Tint the existing resolve. Keep bright lamps legible in the dark.
      if(sky.w+sky.z>.002){
        float band=1.-smoothstep(.015,.39,abs(sceneUV.y-.54));
        float hot=smoothstep(.35,.91,max(max(image.r,image.g),image.b));
        vec3 grade=image.rgb*vec3(.39,.5,.75)+vec3(.007,.009,.035);
        image.rgb=mix(image.rgb,grade,(1.-.85*hot)*sky.w*.89);
        image.rgb=mix(image.rgb,vec3(.19,.168,.34),(.061+.21*band)*sky.z*(1.-.69*hot));
      }
      // Atmospheric fill, never an opaque white frame. This resolve is
      // already on the critical path and adds no extra framebuffer.
      if(squall.y>.001){
        #ifdef HDR_RESOLVE
        // The LDR fill must not subtract energy from HDR lamp pixels.
        // Otherwise bright reflections can turn black during a flash.
        image.rgb+=(vec3(.11,.14,.24)+image.rgb*.21)*max(vec3(0.),1.-image.rgb)*squall.y;
        #else
        image.rgb+=(vec3(.11,.14,.24)+image.rgb*.21)*(1.-image.rgb)*squall.y;
        #endif
      }
      #ifdef TITLE_TAPE
      image.rgb=tapeColor(image.rgb,vUv,resolution.xy);
      #endif
      #ifdef HDR_RESOLVE
      image.rgb=preservePalette(image.rgb);
      #endif
      gl_FragColor=sRGBTransferOETF(image);`
    ),
    depthWrite:false,depthTest:false
  })
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  material.uniforms.tDiffuse.value=target.texture
  material.uniforms.bloom={value:bloom.texture}
  material.uniforms.region={value:coverage.texture}
  material.uniforms.masked={value:0}
  material.uniforms.amount={value:0}
  material.uniforms.rush={value:0}
  material.uniforms.filtered={value:1}
  const lensFlags=new T.Vector2(),sensor=new T.Vector3(1,1,1)
  material.uniforms.lensFlags={value:lensFlags}
  material.uniforms.sensor={value:sensor}
  const wideBarrel={value:0}
  material.uniforms.wideBarrel=wideBarrel
  function syncOpticalProgram(){
    const d=material.defines,optical=!!(lensFlags.x||lensFlags.y||wideActive())
    if(!!d.LENS_OPTICS===optical)return
    if(optical)d.LENS_OPTICS=1
    else delete d.LENS_OPTICS
    material.needsUpdate=true
  }
  const tapeSubject=new T.Vector4(0,0,1,1)
  material.uniforms.tapeSubject={value:tapeSubject}
  material.uniforms.tapeTime={value:0}
  let tapeActive=false
  function setTitleTape(active,time=0,subject){
    active=!!active
    if(tapeActive!==active){
      tapeActive=active
      if(active)material.defines.TITLE_TAPE=1
      else delete material.defines.TITLE_TAPE
      material.needsUpdate=true
    }
    if(active){
      material.uniforms.tapeTime.value=time
      if(subject)tapeSubject.copy(subject)
    }
  }
  let fishEnabled=false,fishOG=false,fishStrength=DEFAULT_FISHEYE,wideStrength=DEFAULT_WIDE_FISHEYE,driveOptics=true,lastBaseFov=54
  const wideActive=()=>driveOptics&&fishEnabled&&!fishOG&&wideStrength>0
  function updateWide(){
    if(!wideActive()){wideBarrel.value=0;return lastBaseFov}
    const capture=wideFisheyeFov(lastBaseFov,wideStrength)
    wideBarrel.value=wideBarrelCoefficient(lastBaseFov,capture,wideStrength)
    return capture
  }
  function updateFish(){
    lensFlags.x=fishOG&&driveOptics?fishStrength:0
    updateWide();syncOpticalProgram()
  }
  function framedFov(fov){
    lastBaseFov=fov
    return wideActive()?updateWide():lensFlags.x?fisheyeFov(fov,lensFlags.x):fov
  }
  function setOptics(options={}){
    if(typeof options.fisheye==='boolean'){
      fishEnabled=options.fisheye
      if(fishEnabled)fishOG=false
    }
    if(typeof options.fisheyeOG==='boolean'){
      fishOG=options.fisheyeOG
      if(fishOG)fishEnabled=false
    }
    if(typeof options.fisheyeWideStrength==='number')wideStrength=normalizeWideFisheye(options.fisheyeWideStrength)
    if(typeof options.fisheyeStrength==='number')fishStrength=normalizeFisheye(options.fisheyeStrength)
    if(typeof options.aberration==='boolean')lensFlags.y=+options.aberration
    updateFish()
  }
  function setOpticsContext(driving){
    if(driveOptics===driving)return
    driveOptics=driving;updateFish()
  }
  const heatSpan=[new T.Vector4(),new T.Vector4()],heatProfile=[new T.Vector4(),new T.Vector4()],heatGuard=new T.Vector4()
  const heatDepth=[new T.Vector4(),new T.Vector4()],heatProjection=new T.Vector2(),heatDepthLive={value:0}
  const clearHeat=()=>{heatProfile[0].z=heatProfile[1].z=0;heatDepthLive.value=0}
  material.uniforms.heatSpan={value:heatSpan}
  material.uniforms.heatProfile={value:heatProfile}
  material.uniforms.heatGuard={value:heatGuard}
  material.uniforms.heatDepth={value:heatDepth}
  material.uniforms.heatProjection={value:heatProjection}
  material.uniforms.heatDepthLive=heatDepthLive
  // Lazily accumulate bounds of the submitted body and four tyre instances.
  // Cache geometry bounds, not moving poses. No readback or per-frame allocation.
  const hotPoint=new T.Vector3(),hotLocal=new T.Vector3(),hotRight=new T.Vector3()
  const hotBounds=new T.Vector3(),hotMatrix=new T.Matrix4(),hotInstance=new T.Matrix4()
  const hotStart=new T.Vector2(),hotEnd=new T.Vector2()
  function projectHeat(p,view){
    p.project(view)
    if(!Number.isFinite(p.x+p.y+p.z)||p.z<=-1||p.z>=1)return false
    p.x=(p.x*.5+.5)*target.width;p.y=(p.y*.5+.5)*target.height
    return true
  }
  function projectGuard(box,matrix,view){
    if(box.isEmpty())return true
    for(let i=0;i<8;i++){
      hotBounds.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).applyMatrix4(matrix)
      // When the chase camera intersects a bound, use no haze; a clipped
      // projection cannot prove the driver's wheels/glass stay sharp.
      if(!projectHeat(hotBounds,view))return false
      heatGuard.x=Math.min(heatGuard.x,hotBounds.x)
      heatGuard.y=Math.min(heatGuard.y,hotBounds.y)
      heatGuard.z=Math.max(heatGuard.z,hotBounds.x)
      heatGuard.w=Math.max(heatGuard.w,hotBounds.y)
    }
    return true
  }
  function guardObject(mesh,shadow,view){
    if(!mesh.visible||mesh===shadow)return true
    if(mesh.isMesh){
      const geometry=mesh.geometry
      if(!geometry.boundingBox)geometry.computeBoundingBox()
      if(mesh.isInstancedMesh){
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,hotInstance)
          hotMatrix.multiplyMatrices(mesh.matrixWorld,hotInstance)
          if(!projectGuard(geometry.boundingBox,hotMatrix,view))return false
        }
      }else if(!projectGuard(geometry.boundingBox,mesh.matrixWorld,view))return false
    }
    for(const child of mesh.children)if(!guardObject(child,shadow,view))return false
    return true
  }
  function wake(body,side,lateral,distance,rise){
    hotPoint.copy(hotLocal)
    hotPoint.x+=(side?side*.34:lateral*.14)*distance
    hotPoint.y+=rise
    hotPoint.z+=side?distance*.83:distance
    hotPoint.applyMatrix4(body.matrixWorld)
  }
  function heat(view,hero,seconds,strength){
    clearHeat()
    const emitters=hero?.userData.exhaust
    // First person/cabin, parked menu and reduced motion are excluded at
    // submission. The caller must renew this declaration for every draw.
    if(!pcFilm||!hero?.visible||!emitters?.length||!(strength>0)||!Number.isFinite(strength+seconds))return
    const body=hero.children[0]
    if(!body)return
    hero.updateWorldMatrix(true,true);view.updateWorldMatrix(true,false)
    const projection=view.projectionMatrix.elements
    if(depthActive&&view.isPerspectiveCamera&&projection[11]===-1&&projection[10]<-1&&projection[14]<0){
      heatProjection.set(projection[10],projection[14]);heatDepthLive.value=1
    }
    heatGuard.set(Infinity,Infinity,-Infinity,-Infinity)
    if(!guardObject(hero,hero.userData.shadow,view)||!Number.isFinite(heatGuard.x+heatGuard.y+heatGuard.z+heatGuard.w))return
    // Cover bilinear and FXAA source taps as well as output pixels. The
    // projected rectangle intentionally overestimates the chassis.
    const padding=material.uniforms.filtered.value?4:2
    heatGuard.x-=padding;heatGuard.y-=padding
    heatGuard.z+=padding;heatGuard.w+=padding
    const side=hero.userData.exhaustSide||0
    hotRight.setFromMatrixColumn(view.matrixWorld,0).normalize()
    // A standard car has a left and right bank; side-exit cars have one
    // plume at the actual sill outlets instead of an invented rear one.
    for(let i=0;i<2;i++){
      if(side&&i===1)break
      const lateral=i===0?-1:1
      hotLocal.set(0,0,0)
      let count=0
      for(const tip of emitters)if(side||tip[0]*lateral>=0){
        hotLocal.x+=tip[0];hotLocal.y+=tip[1];hotLocal.z+=tip[2];count++
      }
      if(!count)continue
      hotLocal.multiplyScalar(1/count);hotLocal.y-=.347
      wake(body,side,lateral,.05,.08)
      if(!projectHeat(hotPoint,view))continue
      hotStart.set(hotPoint.x,hotPoint.y)
      const startDepth=.5+.5*hotPoint.z
      // The close chase camera can bisect a long wake. Retreat along the
      // plume before projection becomes singular; never wrap to the other
      // side of the near plane. Keep viewport work spatially bounded.
      let ready=false
      const maxSpan=1.3*Math.max(target.width,target.height)
      for(let distance=3.1;distance>=.55;distance*=.65){
        wake(body,side,lateral,distance,.08+.52*distance)
        hotBounds.copy(hotPoint).addScaledVector(hotRight,side?.50:.66)
        if(!projectHeat(hotPoint,view)||!projectHeat(hotBounds,view))continue
        hotEnd.set(hotPoint.x,hotPoint.y)
        if(hotEnd.distanceToSquared(hotStart)>maxSpan*maxSpan)continue
        ready=true;break
      }
      if(!ready)continue
      const projectedRadius=Math.abs(hotBounds.x-hotEnd.x),radius=Math.min(.13*Math.min(target.width,target.height),projectedRadius)
      if(radius<1||hotStart.distanceToSquared(hotEnd)<4)continue
      heatSpan[i].set(hotStart.x,hotStart.y,hotEnd.x,hotEnd.y)
      if(heatDepthLive.value){
        const worldRadius=(side?.50:.66)*Math.min(1,radius/projectedRadius)
        heatDepth[i].set(startDepth,.5+.5*hotPoint.z,worldRadius*.6,worldRadius)
      }
      heatProfile[i].set(radius*.6,radius,Math.min(strength,1),seconds%(2*Math.PI))
    }
  }
  renderer.info.autoReset=false
  let pcFilm=false,pcFormat,ao,aoActive=false,depthActive=false,aoLast=false,heatLast=false,heatDepthLast=false
  function highRangeFormat(){
    // RGBA16F renderability is optional even on WebGL2. PC no longer
    // requests multisample HDR, avoiding the problematic resolve path.
    return {hdr:!!gl.getExtension('EXT_color_buffer_float')}
  }
  function resize(w,h,quality,aa='auto',pc=false,ambient=false,controls=null){
    aoLast=heatLast=heatDepthLast=false
    clearHeat()
    const requested=aa==='msaa'?2:aa==='auto'&&(quality==='high'||quality==='ultra')?4:0
    const limit=Math.min(requested,renderer.capabilities.maxSamples)
    // On iOS PC use a single-sample, normalized scene target with stock colour
    // resolve and LDR bloom, until float multisampling is qualified there.
    const format=pc&&!mobileSafePc?(pcFormat??=highRangeFormat()):null
    const type=format?.hdr?T.HalfFloatType:T.UnsignedByteType
    // The real Orchid Maze scene generated extreme radiance outliers
    // only under multisampled HDR. Use the same single-sample FXAA path
    // for all PC targets until that combination is separately qualified.
    const samples=pc?0:limit
    const changeFormat=target.texture.type!==type
    const wantAO=!!(pc&&ambient&&!mobileSafePc&&samples===0),changeAO=wantAO!==aoActive
    const wantDepth=wantAO||!!(pc&&!mobileSafePc&&samples===0&&(controls?.depthHeat||controls?.depthSmoke)),changeDepth=wantDepth!==depthActive
    if(wantDepth&&!ao){
      ao=makeScreenAO()
      Object.assign(material.uniforms,ao.uniforms)
    }
    if(pc!==pcFilm||changeFormat||changeDepth){
      pcFilm=pc
      material.defines=pc?{PC_FILM:1,...(format?.hdr?{HDR_RESOLVE:1}:{}),...(wantDepth?{PC_AO:1}:{})}:{}
      material.needsUpdate=true
    }
    if(changeFormat){
      bloom.dispose()
      bloom.texture.type=type
      lighting.defines=format?.hdr?{HDR_BLOOM:1}:{}
      lighting.needsUpdate=true
    }
    material.uniforms.filtered.value=aa==='none'?0:1
    syncOpticalProgram()
    const diagonal=Math.hypot(w,h)||1
    sensor.set(w/diagonal,h/diagonal,Math.max(.9,Math.min(2.4,.0012*diagonal)))
    // Release the old framebuffer with its original multisample configuration.
    if(target.width!==w||target.height!==h){smokeDepth.release();target.setSize(w,h)}
    else if(changeFormat||target.samples!==samples||changeDepth)target.dispose()
    if(changeDepth){
      // Dispose the old framebuffer *before* replacing its depth
      // attachment; Three owns its GPU allocation and disposal listener.
      target.depthTexture=wantDepth?ao.depth:null
      depthActive=wantDepth
      if(!wantDepth){ao.releaseGPU();smokeDepth.release()}
    }
    aoActive=wantAO
    if(changeAO&&!wantAO&&wantDepth)ao.releaseGPU()
    if(aoActive)ao.resize(w,h)
    target.texture.type=type
    target.samples=samples
    const glow=pc?controls?.bloom!==false:quality==='ultra'||quality==='high'
    material.uniforms.amount.value=glow?(format?.hdr ? .28 : .175):0
    bloom.setSize(glow?Math.ceil(w/5):1,glow?Math.ceil(h/5):1)
    const masked=glow&&w>=64&&h>=64
    material.uniforms.masked.value=+masked
    coverage.setSize(masked?Math.ceil(bloom.width/2):1,masked?Math.ceil(bloom.height/2):1)
    lighting.uniforms.texel.value.set(1.7/w,1.7/h)
    material.uniforms.resolution.value.set(1/w,1/h)
  }
  function draw(scene,view,rush=0,interior,prepass){
    aoLast=heatLast=heatDepthLast=false
    if(!pcFilm||interior)clearHeat()
    try{
      material.uniforms.rush.value=rush
      renderer.info.reset()
      prepass?.()
      renderer.setRenderTarget(target)
      let smokeMask=false
      if(depthActive&&!interior)smokeDepth.begin(scene,view,target,aoActive)
      try{renderer.render(scene,view)}finally{smokeMask=smokeDepth.maskUsed();smokeDepth.end()}
      interior?.(renderer)
      // Without AO the color resolve is the last consumer. Let tile GPUs
      // retire the private depth without storing it to system memory.
      const useAO=aoActive&&!interior,useDepth=depthActive&&!interior
      if(ao)ao.uniforms.aoLive.value=useAO?(smokeMask?2:1):0
      if(useAO){
        // Keep the depth attachment alive only for the active desktop AO.
        // Switch targets before sampling it; no framebuffer feedback.
        ao.prepare(view)
        quad.material=ao.material
        renderer.setRenderTarget(ao.buffer)
        renderer.render(quad,camera)
        quad.material=material
      }else if(!useDepth)gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER,transientDepth)
      if(material.uniforms.amount.value){
        quad.material=lighting
        renderer.setRenderTarget(bloom)
        renderer.render(quad,camera)
        if(material.uniforms.masked.value){
          quad.material=classify
          renderer.setRenderTarget(coverage)
          renderer.render(quad,camera)
        }
        quad.material=material
      }
      renderer.setRenderTarget(null)
      renderer.render(quad,camera)
      aoLast=useAO
      heatLast=pcFilm&&Math.max(heatProfile[0].z,heatProfile[1].z)>0
      heatDepthLast=heatLast&&useDepth&&heatDepthLive.value>0
    }finally{quad.material=material;clearHeat()}
  }
  function warm(scene,view,queue,first){
    const previous=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(target)
      // Three defers WebGL reflection until first use, even after linking.
      // Keep programs unique across the hundreds of shared city meshes.
      const materials=renderer.compile(scene,view)
      function pick(material){
        const variants=renderer.properties.get(material).programs
        if(variants)for(const program of variants.values())queue.add(program)
      }
      if(first?.length){
        const previous=[...queue]
        queue.clear()
        for(const mesh of first)if(materials.has(mesh.material))pick(mesh.material)
        for(const program of previous)queue.add(program)
      }
      for(const material of materials)pick(material)
    }finally{renderer.setRenderTarget(previous)}
  }
  function linkEffect(mesh,view,scene,allowLink){
    const previous=renderer.getRenderTarget()
    if(previous!==null)return []
    // City preparation can already have linked the exact scene material
    // without reflecting it. These meshes only enter the scene target.
    const properties=renderer.properties.get(mesh.material)
    if(properties.currentProgram)return [properties.currentProgram]
    if(!allowLink)return []
    try{
      renderer.setRenderTarget(target)
      // Compile only the named mesh but use the real scene (fog, lighting)
      // and the actual pass target (not the canvas output colour space).
      renderer.compile(mesh,view,scene)
      const program=renderer.properties.get(mesh.material).currentProgram
      return program?[program]:[]
    }finally{renderer.setRenderTarget(previous)}
  }
  let uploadProbe
  function uploadGeometry(geometry){
    if(renderer.getRenderTarget()!==null||gl.isContextLost())return false
    // Three 0.187 projects the mesh and uploads its vertex attributes
    // before checking material.visible. No draw, shader compile, depth
    // resolve or clear; the real indexed draw still owns index/VAO setup.
    uploadProbe??=new T.Mesh(geometry,new T.MeshBasicMaterial({visible:false}))
    uploadProbe.frustumCulled=false
    uploadProbe.geometry=geometry
    const clear=renderer.autoClear
    renderer.autoClear=false
    try{
      renderer.render(uploadProbe,camera)
      return true
    }finally{
      renderer.autoClear=clear
      uploadProbe.geometry=null
    }
  }
  function shrink(){
    aoLast=heatLast=heatDepthLast=false
    clearHeat()
    renderer.setRenderTarget(null)
    target.setSize(1,1)
    smokeDepth.release()
    if(aoActive)ao.buffer.setSize(1,1)
    bloom.setSize(1,1)
    coverage.setSize(1,1)
  }
  function releaseGPU(){
    aoLast=heatLast=heatDepthLast=false
    clearHeat()
    renderer.setRenderTarget(null)
    target.dispose()
    smokeDepth.release()
    ao?.releaseGPU()
    bloom.dispose()
    coverage.dispose()
    classify.dispose()
    quad.geometry.dispose()
    lighting.dispose()
    material.dispose()
    uploadProbe?.material.dispose()
  }
  function releaseLostGPU(){
    if(!gl.isContextLost())return
    pcFormat=undefined
    // Three replaces its GPU caches on restoration. Unhook the old cache's
    // disposal listeners while the context is still lost, before a later
    // resize would try to delete framebuffer objects from its generation.
    // These are lens-owned; in particular, never dispose the geometry
    // temporarily borrowed by uploadGeometry.
    releaseGPU()
  }
  return {draw,heat,setOptics,setOpticsContext,setTitleTape,activeTitleTape:()=>tapeActive,activeFisheye:()=>wideActive()?wideStrength:lensFlags.x,activeFisheyeMode:()=>wideActive()?'wide':lensFlags.x?'og':'off',framedFov,
    projectOptics:ndc=>wideActive()?projectWideLabel(ndc,sensor.x,sensor.y,wideBarrel.value):lensFlags.x?projectBarrelLabel(ndc,sensor.x,sensor.y,lensFlags.x):ndc,resize,warm,linkEffect,uploadGeometry,shrink,releaseGPU,releaseLostGPU,
    storm(value,squall){material.uniforms.sky={value};material.uniforms.squall={value:squall}},samples:()=>target.samples,ambientActive:()=>aoLast,heatActive:()=>heatLast,heatDepthActive:()=>heatDepthLast,smokeDepthReport:smokeDepth.report}
}
