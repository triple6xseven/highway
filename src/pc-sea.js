import {DataTexture,LinearFilter,Matrix4,RGBAFormat,RepeatWrapping,ShaderMaterial,UnsignedByteType} from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {waveGrid} from './sea-window.js'

// A periodic 16-m patch solves h_tt = c² laplacian(h) - drag*h_t. Keep CFL²
// below 1/2 for the 2-D five-point stencil. This affects lighting, not the
// original wave silhouette/physics, so the conservative row bounds still hold.
const N=32, M=N-1, stepHz=24
export function makeRippleTile(){
  let now=new Float32Array(N*N),prev=new Float32Array(N*N),step=0,seed=0x5ca1ab1e,last
  const bytes=new Uint8Array(N*N*4)
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>16}
  function tick(){
    if(step++%5===0){
      const x=random()&M,y=random()&M,sign=(random()&1)?1:-1
      now[y*N+x]+=.22*sign
      // Displace a small ring in the opposite direction: no DC water gain.
      now[y*N+((x+1)&M)]-=.055*sign;now[y*N+((x-1)&M)]-=.055*sign
      now[((y+1)&M)*N+x]-=.055*sign;now[((y-1)&M)*N+x]-=.055*sign
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=y*N+x,h=now[i],l=now[y*N+((x-1)&M)],r=now[y*N+((x+1)&M)],
        d=now[((y-1)&M)*N+x],u=now[((y+1)&M)*N+x]
      prev[i]=h+.978*(h-prev[i])+.22*(l+r+d+u-4*h)
    }
    ;[prev,now]=[now,prev]
  }
  function pack(){
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=y*N+x,p=i*4,h=now[i],l=now[y*N+((x-1)&M)],r=now[y*N+((x+1)&M)],
        dy=((y-1)&M)*N,uy=((y+1)&M)*N,d=now[dy+x],u=now[uy+x]
      // XY gradient and one shallow receiving layer: inverse area of a
      // refracted ray footprint from the height Hessian, not an HDR raytrace.
      const xx=(l+r-2*h)*4,zz=(d+u-2*h)*4,
        xz=now[uy+((x+1)&M)]-now[uy+((x-1)&M)]-now[dy+((x+1)&M)]+now[dy+((x-1)&M)]
      const det=(1-.93*xx)*(1-.93*zz)-.93*.93*xz*xz
      bytes[p]=Math.round(128+Math.max(-1,Math.min(1,(r-l)*3))*127)
      bytes[p+1]=Math.round(128+Math.max(-1,Math.min(1,(u-d)*3))*127)
      bytes[p+2]=Math.round(255*Math.max(0,Math.min(1,(1/Math.max(.22,Math.abs(det))-.72)*.44)))
      bytes[p+3]=255
    }
  }
  for(let i=0;i<18;i++)tick()
  pack()
  return {bytes,advance(seconds){
    if(!Number.isFinite(seconds))return 0
    const frame=Math.floor(seconds*stepHz+1e-8)
    const count=last===undefined?0:Math.min(2,Math.max(0,frame-last))
    last=frame
    for(let i=0;i<count;i++)tick()
    if(count)pack()
    return count
  }}
}

const overlay=`
  uniform sampler2D pcRipples,pcReflection;
  uniform mat4 pcMirrorWorld;
  uniform float pcLevel,pcMirrorReady,pcRipplesFx,pcCausticsFx;
  void main(){
    pcBaseWater();
    float dist=length(cameraPosition-vWorld);
    // Fade the repeated micro field before individual ripples become subpixel.
    float nearDetail=1.-smoothstep(27.,98.,dist);
    vec3 rip=vec3(128./255.,128./255.,0.);
    if(nearDetail>0.&&(pcRipplesFx>0.||pcCausticsFx>0.))
      rip=textureLod(pcRipples,vec2(vWorld.x,vWorld.z-run)/16.,0.).rgb;
    vec2 slope=(rip.rg*255.-128.)/(127.*3.);
    vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    n=n.y<0.?-n:n;
    n=normalize(n-vec3(slope.x,0.,slope.y)*nearDetail*pcRipplesFx);
    vec3 eye=normalize(cameraPosition-vWorld);
    float F=.0204+.9796*pow(1.-clamp(abs(dot(n,eye)),0.,1.),5.);
    vec3 bed=gl_FragColor.rgb+vec3(.045,.14,.12)*max(0.,rip.b-.12)*nearDetail*(1.-F)*pcCausticsFx;
    // No target or projection work while the independent mirror is off
    // (or invalid). Beyond its fade distance it cannot change the image.
    if(pcMirrorReady>.5&&dist<305.){
      vec4 projected=pcMirrorWorld*vec4(vWorld.x,pcLevel,vWorld.z,1.);
      vec2 coord=projected.xy/max(.001,projected.w);
      coord+=n.xz*.012;
      vec2 edge=min(coord,1.-coord);
      float valid=pcMirrorReady*step(.01,projected.w)*smoothstep(0.,.04,min(edge.x,edge.y));
      if(valid>0.){
        vec3 mirrored=texture2D(pcReflection,clamp(coord,.001,.999)).rgb;
        // Original sky and surface colours have already been decoded to linear.
        float fog=1.-smoothstep(52.,305.,dist);
        bed=mix(bed,mirrored,F*valid*fog*.82);
      }
    }
    gl_FragColor=vec4(bed,gl_FragColor.a);
  }
`

// The regular material and draw path remain untouched while PC is off.
// A real mirrored-camera scene pass (including moving geometry) uses one
// 256x144 RGBA8 target + depth, no MSAA and at most eight captures/sec.
export function attachPcSea(sea,u){
  const base=sea.material,oldBefore=sea.onBeforeRender
  let active=null,material=null
  function park(){
    if(!active)return
    sea.material=base;sea.onBeforeRender=oldBefore
    active.release();active=null
  }
  function release(){
    park()
    material?.dispose();material=null
  }
  sea.geometry.addEventListener('dispose',release)
  function enable(){
    // A renderer owns this one stable shader material. Returning
    // from a short route/menu detour should not link it again. Keep NO
    // mirror target, ripple texture, capture timestamp or simulation phase.
    material??=new ShaderMaterial({uniforms:{...base.uniforms,pcRipples:{value:null},pcReflection:{value:null},
      pcMirrorWorld:{value:new Matrix4()},pcLevel:{value:waveGrid.level},pcMirrorReady:{value:0},
      pcRipplesFx:u.pcRipplesFx??{value:1},pcCausticsFx:u.pcCausticsFx??{value:1}},side:base.side,vertexShader:base.vertexShader,
      fragmentShader:base.fragmentShader.replace('void main(){','void pcBaseWater(){')+overlay})
    const {pcMirrorWorld,pcLevel:level,pcMirrorReady:ready,pcRipples:ripple,pcReflection:reflection}=material.uniforms
    const world=pcMirrorWorld.value,inverse=new Matrix4()
    world.identity();level.value=waveGrid.level;ready.value=0
    let tile=null,mirror=null,target=null,next=-Infinity,last=-Infinity,lastCam=null,lastLevel=null
    const pose=new Float64Array(16),projection=new Float64Array(16)
    let observed=false
    function retireMirror(){
      ready.value=0;reflection.value=null
      mirror?.dispose();mirror=target=null
      next=last=-Infinity;lastCam=lastLevel=null;observed=false
    }
    function syncResources(){
      const wantsRipples=material.uniforms.pcRipplesFx.value>0||material.uniforms.pcCausticsFx.value>0
      if(wantsRipples&&!ripple.value){
        // Keep the CPU wave phase if one of the individual controls was
        // disabled, but do not retain its GPU texture while both are off.
        tile??=makeRippleTile()
        const tex=new DataTexture(tile.bytes,N,N,RGBAFormat)
        tex.wrapS=tex.wrapT=RepeatWrapping;tex.minFilter=tex.magFilter=LinearFilter;tex.needsUpdate=true
        ripple.value=tex
      }else if(!wantsRipples&&ripple.value){
        ripple.value.dispose();ripple.value=null
      }
      const wantsMirror=u.pcPlanarFx?.value!==0
      if(wantsMirror&&!mirror){
        // Reflector owns only its target/material; sea geometry is borrowed.
        mirror=new Reflector(sea.geometry,{textureWidth:256,textureHeight:144,multisample:0,clipBias:.001})
        target=mirror.getRenderTarget();target.texture.type=UnsignedByteType
        mirror.rotation.x=-Math.PI/2
        reflection.value=target.texture
      }else if(!wantsMirror&&mirror)retireMirror()
    }
    function discontinuity(camera){
      const m=camera.matrixWorld.elements,p=camera.projectionMatrix.elements
      // Compare adjacent presented frames, not distance accumulated over
      // an eighth of a second: normal high-speed travel must retain the
      // same capture cadence. A teleport/turn or viewport jump invalidates
      // the old camera's image without scheduling an extra scene pass.
      let changed=false
      if(observed){
        const dx=m[12]-pose[12],dy=m[13]-pose[13],dz=m[14]-pose[14]
        const forward=m[8]*pose[8]+m[9]*pose[9]+m[10]*pose[10]
        const up=m[4]*pose[4]+m[5]*pose[5]+m[6]*pose[6]
        changed=dx*dx+dy*dy+dz*dz>18*18||forward<.8||up<.8||
          Math.abs(p[0]-projection[0])>.18*Math.abs(projection[0])||
          Math.abs(p[5]-projection[5])>.18*Math.abs(projection[5])||
          Math.abs(p[8]-projection[8])>.2||Math.abs(p[9]-projection[9])>.2
      }
      pose.set(m);projection.set(p);observed=true
      return changed
    }
    sea.onBeforeRender=function(renderer,scene,camera,...args){
      oldBefore.call(this,renderer,scene,camera,...args)
      // Three invokes the callback before testing the indexed draw range.
      // A wholly clipped sea must not trigger a hidden scene render.
      if(!sea.geometry.drawRange.count){ready.value=0;observed=false;return}
      level.value=waveGrid.level-waveGrid.arcadeDrop*u.wide.value
      const t=u.clock.value
      if(ripple.value&&tile.advance(t))ripple.value.needsUpdate=true
      if(!mirror)return
      const jumped=discontinuity(camera)
      // No stale reflection after diving below the plane, reversing time,
      // changing scenes/cameras or toggling Arcade's 55-m ocean drop.
      if(camera.matrixWorld.elements[13]<=level.value+.03){ready.value=0;return}
      if(t>=last&&t<next&&camera===lastCam&&level.value===lastLevel){
        if(jumped)ready.value=0
        return
      }
      ready.value=0
      mirror.position.y=level.value;mirror.updateMatrixWorld(true)
      const res=u.resolution.value,x=res.x,y=res.y,visible=sea.visible
      const dst=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
      const xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate
      sea.visible=false
      try{
        res.set(target.width,target.height)
        mirror.onBeforeRender(renderer,scene,camera)
        // Reflector maps its own local XY plane; our shader has world XZ.
        world.multiplyMatrices(mirror.material.uniforms.textureMatrix.value,inverse.copy(mirror.matrixWorld).invert())
        last=t;next=t+1/8;lastCam=camera;lastLevel=level.value
        ready.value=1
      }finally{
        sea.visible=visible;res.set(x,y);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows
        if(renderer.getRenderTarget()!==dst||face||mip)renderer.setRenderTarget(dst,face,mip)
      }
    }
    active={syncResources,release(){ripple.value?.dispose();ripple.value=null;retireMirror();tile=null}}
    sea.material=material
  }
  function update(enabled){
    if(!enabled){release();return}
    if(!active)enable()
    active.syncResources()
  }
  update.park=park
  return update
}
