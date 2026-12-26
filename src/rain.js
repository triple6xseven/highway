import * as T from 'three'

// Each streak travels through a camera-relative volume. The shader expands
// its length with speed and uses a real depth, so the car can cover it.
const limit=1120
// Weather can arrive between two otherwise identical frames. Bound the
// phone's added transparent fragments before adaptive telemetry reacts.
function mobileLimit(pixels,eco,reduced){
  const max=reduced?44:eco?96:176
  return Math.max(32,Math.floor(max*Math.min(1,Math.sqrt(770000/Math.max(1,pixels)))))
}
export function rainCurtain(u,lens,mobile=false){
  const storm=new T.Vector4()
  const squall=new T.Vector4()
  u.storm={value:storm}
  u.squall={value:squall}
  u.paneRain={value:0}
  lens.storm(storm,squall)
  const geo=new T.InstancedBufferGeometry()
  geo.instanceCount=0
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
  geo.setIndex([0,1,2,2,1,3])
  const seeds=new Float32Array(limit*4)
  let seed=298161
  for(let i=0;i<seeds.length;i++){
    seed=Math.imul(seed,1664525)+1013904223>>>0
    seeds[i]=seed/4294967296
  }
  geo.setAttribute('drop',new T.InstancedBufferAttribute(seeds,4))
  const motion=new T.Vector4()
  const mat=new T.ShaderMaterial({uniforms:{...u,motion:{value:motion},flakes:{value:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 drop;
      uniform vec4 motion;
      uniform vec2 resolution;
      uniform float submerged,flakes;
      varying float strength,v;
      varying vec2 snowUV;
      void main(){
        float t=motion.x;
        float z=1.2+32.*drop.w*drop.w;
        float f=drop.y+t*(.4+floor(40.*drop.x)*.05);
        float speed=motion.y;
        float deep=smoothstep(.22,.96,submerged);
        snowUV=vec2(0.);
        // Share one capped instance budget. Each flake has independent
        // depth, wind drift and parallax relative to the moving camera.
        if(float(gl_InstanceID)<flakes){
          float drift=drop.y+t*(.07+.15*drop.z+.085*speed);
          vec2 pos=vec2(fract(drop.x+floor(drift)*.729+.042*sin(.8*t+z))-.5,.5-fract(drift))*2.35;
          pos.x-=motion.z*.21*(1.-drop.w);
          pos+=pos*(.16+.31*speed)*fract(drift);
          vec2 uv=vec2(position.x,position.y*2.-1.);
          vec2 scale=vec2(1.,1.+.6*speed);
          float diameter=1.6+6.6*pow(1.-drop.w,3.);
          vec4 clip=projectionMatrix*vec4(0.,0.,-z,1.);
          gl_Position=vec4((pos+scale*uv*diameter/resolution)*clip.w,clip.zw);
          snowUV=uv;
          v=-1.;
          strength=(.21+.53*drop.z)*(1.-deep);
          return;
        }
        float fall=mix(-1.,1.,deep);
        vec2 p=vec2(2.4*fract(drop.x+floor(f)*.369987)-1.2,fall*(fract(f)-.5)*2.34);
        vec2 direction=vec2(.17-.54*motion.z,fall);
        vec2 axis=mix(direction,direction*.57+(p-vec2(0.,.08))*speed*2.9,speed);
        float extent=(.012+.043*drop.z)*(1.26-.6*drop.w)*motion.w;
        vec2 offset=vec2(position.x*1.28/resolution.x,0.)+position.y*extent*axis;
        vec4 clip=projectionMatrix*vec4(0.,0.,-z,1.);
        gl_Position=vec4((p+offset)*clip.w,clip.zw);
        v=position.y;
        strength=(.064+.36*drop.z)*(.53+.47*(1.-drop.w));
        strength*=.75+.25*speed;
      }`,
    fragmentShader:`
      varying float strength,v;
      varying vec2 snowUV;
      void main(){
        if(v<0.){
          float r=dot(snowUV,snowUV);
          gl_FragColor=vec4(.83,.86,1.,strength*(1.-smoothstep(.05,.96,r)));
        }else gl_FragColor=vec4(.55,.78,1.,strength*max(0.,1.-abs(v*2.-1.)));
      }`})
  const curtain=new T.Mesh(geo,mat)
  curtain.frustumCulled=curtain.visible=false
  curtain.renderOrder=90
  let allowed=true,owner=null,count=0,cap=0,geometryAttempted=false
  // Rain keeps its immutable seed and quad lanes through ordinary weather
  // changes. Upload once on an idle callback (or at the first real draw).
  // An unsuccessful optional upload stays optional: never retry in a loop.
  curtain.onAfterRender=()=>{geometryAttempted=true}
  const geometryWarmPending=()=>mobile&&allowed&&!geometryAttempted&&curtain.parent===null
  function warmGeometry(upload){
    if(!geometryWarmPending())return false
    geometryAttempted=true
    try{upload(geo)}catch{/* The next visible draw owns the normal upload. */}
    return true
  }
  function park(){
    owner=null
    count=0
    geo.instanceCount=0
    curtain.visible=false
    curtain.removeFromParent()
    u.paneRain.value=0
  }
  function apply(scene,game,eco,reduced,dt){
    const w=game?.weather
    if(w)storm.set(w.rain,w.wet,w.fog,w.dusk)
    else storm.set(0,0,0,0)
    const p=game?.player
    const inside=!!w&&(game.course?.tunnel?.(p.s)||game.city&&(
      p.ridge&&p.climb<110||Math.abs(p.x-640)<19&&p.z>=33&&p.z<=103&&p.altitude<25))
    // Reduced motion and disabled weather effects also suppress lightning.
    squall.set(w?.snow||0,allowed&&!reduced&&!inside?w?.flash||0:0,w?.direction||0,w?.thunder||0)
    const {x:width,y:height}=u.resolution.value
    cap=allowed&&!inside?mobile?mobileLimit(width*height,eco,reduced):reduced?93:eco?286:limit:0
    // Keep the wet road and falling rain on phones. Do not start a second
    // animated droplet pattern in the hero glass shader at the same time.
    u.paneRain.value=cap&&!reduced&&!mobile?storm.x:0
    const snow=Math.floor(cap*.53*squall.x)
    const wanted=snow+Math.floor(storm.x*(cap-snow))
    if(!wanted){
      if(curtain.parent||count)park()
      return
    }
    if(owner!==scene){owner=scene;count=0}
    // Ramp only presentation. Physics/weather, road wetness and timing
    // are not changed. A long suspended frame cannot flood the GPU.
    const delta=Number.isFinite(dt)?Math.max(0,Math.min(.035,dt)):0
    count=mobile?Math.min(wanted,Math.max(1,count+340*delta)):wanted
    const visible=Math.floor(count)
    mat.uniforms.flakes.value=Math.floor(visible*snow/wanted)
    geo.instanceCount=visible
    curtain.visible=true
    if(curtain.parent!==scene)scene.add(curtain)
    const speed=T.MathUtils.clamp(p.v/62,0,1)
    motion.set((u.clock.value%300)*(reduced?.2:1),reduced?0:speed,p.steer??0,reduced?.43:mobile?.72:1)
  }
  function releaseGPU(){park();geo.dispose();mat.dispose();geometryAttempted=false}
  return {apply,park,releaseGPU,warmGeometry,enable(on){allowed=on;if(!on)park()},shaderMeshes:[curtain],
    get allowed(){return allowed},get geometryWarmPending(){return geometryWarmPending()},
    report:()=>({curtain:geo.instanceCount,limit:cap,pane:u.paneRain.value,attached:curtain.parent!==null})}
}
