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
    vec3 rip=texture2D(pcRipples,vec2(vWorld.x,vWorld.z-run)/16.).rgb;
    vec2 slope=(rip.rg*255.-128.)/(127.*3.);
    vec3 n=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
    n=n.y<0.?-n:n;
    n=normalize(n-vec3(slope.x,0.,slope.y)*nearDetail*pcRipplesFx);
    vec3 eye=normalize(cameraPosition-vWorld);
    float F=.0204+.9796*pow(1.-clamp(abs(dot(n,eye)),0.,1.),5.);
    vec3 bed=gl_FragColor.rgb+vec3(.045,.14,.12)*max(0.,rip.b-.12)*nearDetail*(1.-F)*pcCausticsFx;
    vec4 projected=pcMirrorWorld*vec4(vWorld.x,pcLevel,vWorld.z,1.);
    vec2 coord=projected.xy/max(.001,projected.w);
    coord+=n.xz*.012;
    vec2 edge=min(coord,1.-coord);
    float valid=pcMirrorReady*step(.01,projected.w)*smoothstep(0.,.04,min(edge.x,edge.y));
    vec3 mirrored=valid>0.?texture2D(pcReflection,clamp(coord,.001,.999)).rgb:bed;
    // Original sky and surface colours have already been decoded to linear.
    float fog=1.-smoothstep(52.,305.,dist);
    gl_FragColor=vec4(mix(bed,mirrored,F*valid*fog*.82),gl_FragColor.a);
  }
`

// The regular material and draw path remain untouched while PC is off.
// A real mirrored-camera scene pass (including moving geometry) uses one
// 256x144 RGBA8 target + depth, no MSAA and at most eight captures/sec.
export function attachPcSea(sea,u){
  const base=sea.material,oldBefore=sea.onBeforeRender
  let active=null
  function release(){
    if(!active)return
    sea.material=base;sea.onBeforeRender=oldBefore
    active.material.dispose();active.tex.dispose();active.mirror.dispose();active=null
  }
  sea.geometry.addEventListener('dispose',release)
  function enable(){
    const tile=makeRippleTile(),tex=new DataTexture(tile.bytes,N,N,RGBAFormat)
    tex.wrapS=tex.wrapT=RepeatWrapping;tex.minFilter=tex.magFilter=LinearFilter;tex.needsUpdate=true
    // Reflector owns its target only. The existing sea geometry remains ours.
    const mirror=new Reflector(sea.geometry,{textureWidth:256,textureHeight:144,multisample:0,clipBias:.001})
    const target=mirror.getRenderTarget();target.texture.type=UnsignedByteType
    mirror.rotation.x=-Math.PI/2
    const world=new Matrix4(),inverse=new Matrix4(),level={value:waveGrid.level},ready={value:0}
    const material=new ShaderMaterial({uniforms:{...base.uniforms,pcRipples:{value:tex},pcReflection:{value:target.texture},
      pcMirrorWorld:{value:world},pcLevel:level,pcMirrorReady:ready,pcRipplesFx:u.pcRipplesFx??{value:1},pcCausticsFx:u.pcCausticsFx??{value:1}},side:base.side,vertexShader:base.vertexShader,
      fragmentShader:base.fragmentShader.replace('void main(){','void pcBaseWater(){')+overlay})
    let next=-Infinity,last=-Infinity,lastCam=null,lastLevel=null
    sea.onBeforeRender=function(renderer,scene,camera,...args){
      oldBefore.call(this,renderer,scene,camera,...args)
      // Three invokes the callback before testing the indexed draw range.
      // A wholly clipped sea must not trigger a hidden scene render.
      if(!sea.geometry.drawRange.count)return
      level.value=waveGrid.level-waveGrid.arcadeDrop*u.wide.value
      const t=u.clock.value
      if((material.uniforms.pcRipplesFx.value||material.uniforms.pcCausticsFx.value)&&tile.advance(t))tex.needsUpdate=true
      if(u.pcPlanarFx&&u.pcPlanarFx.value===0){ready.value=0;return}
      // No stale reflection after diving below the plane, reversing time,
      // changing scenes/cameras or toggling Arcade's 55-m ocean drop.
      if(camera.matrixWorld.elements[13]<=level.value+.03){ready.value=0;return}
      if(t>=last&&t<next&&camera===lastCam&&level.value===lastLevel&&ready.value)return
      last=t;next=t+1/8;lastCam=camera;lastLevel=level.value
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
        ready.value=1
      }finally{
        sea.visible=visible;res.set(x,y);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows
        if(renderer.getRenderTarget()!==dst||face||mip)renderer.setRenderTarget(dst,face,mip)
      }
    }
    active={tex,mirror,material};sea.material=material
  }
  return enabled=>{if(enabled){if(!active)enable()}else release()}
}
