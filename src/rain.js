import * as T from 'three'

// Each streak travels through a camera-relative volume. The shader expands
// its length with speed and uses a real depth, so the car can cover it.
const limit=1120
export function rainCurtain(u,lens){
  const storm=new T.Vector4()
  u.storm={value:storm}
  lens.storm(storm)
  const geo=new T.InstancedBufferGeometry()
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
  const mat=new T.ShaderMaterial({uniforms:{...u,motion:{value:motion}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 drop;
      uniform vec4 motion;
      uniform vec2 resolution;
      uniform float submerged;
      varying float strength,v;
      void main(){
        float t=motion.x;
        float z=1.2+32.*drop.w*drop.w;
        float f=drop.y+t*(.4+floor(40.*drop.x)*.05);
        float speed=motion.y;
        float deep=smoothstep(.22,.96,submerged);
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
      void main(){
        gl_FragColor=vec4(.55,.78,1.,strength*max(0.,1.-abs(v*2.-1.)));
      }`})
  const curtain=new T.Mesh(geo,mat)
  curtain.frustumCulled=false
  curtain.renderOrder=90
  let allowed=true
  function apply(scene,game,eco,reduced){
    const w=game?.weather
    if(w)storm.set(w.rain,w.wet,w.fog,w.dusk)
    else storm.set(0,0,0,0)
    const p=game?.player
    const inside=storm.x>0&&(game.course?.tunnel?.(p.s)||
      game.city&&Math.abs(p.x-640)<19&&p.z>=33&&p.z<=103&&p.altitude<25)
    const rain=allowed&&!inside?storm.x:0
    geo.instanceCount=Math.floor(rain*(reduced?93:eco?286:limit))
    curtain.visible=geo.instanceCount>0
    if(curtain.visible){
      if(curtain.parent!==scene)scene.add(curtain)
      const speed=T.MathUtils.clamp(p.v/62,0,1)
      motion.set((u.clock.value%300)*(reduced?.2:1),reduced?0:speed,p.steer??0,reduced?.43:1)
    }
  }
  return {apply,enable(on){allowed=on}}
}
