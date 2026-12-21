import * as T from 'three'
import {uploadPrefix} from '../buffer-prefix.js'
import {elevation} from './atlas.js'
import {tapeWaterContact} from './waterfall-plan.js'

const capacity=24
const vertex=`
  attribute vec4 birth,launch;
  uniform float seconds;
  varying vec2 uvDrop;
  varying vec3 effect;
  void main(){
    float age=seconds-birth.w;
    bool ripple=launch.w<0.;
    uvDrop=position.xy;
    vec3 p=birth.xyz;
    vec4 center;
    if(ripple){
      vec2 spread=position.xy*(.27+age*1.77);
      p+=vec3(spread.x,dot(spread,launch.xy),spread.y);
      center=modelViewMatrix*vec4(p,1.);
    }else{
      p+=launch.xyz*age+vec3(0.,-5.8*age*age,0.);
      center=modelViewMatrix*vec4(p,1.);
      float reach=min(launch.w,max(0.,-center.z)*.027);
      center.xy+=reach*position.xy*vec2(.55,1.43);
    }
    effect=vec3(age,ripple?1.:smoothstep(.22,1.18,-center.z),ripple?1.:0.);
    gl_Position=projectionMatrix*center;
  }
`
const fragment=`
  uniform float strength;
  varying vec2 uvDrop;
  varying vec3 effect;
  void main(){
    float r=length(uvDrop);
    float ring=effect.z;
    float aa=clamp(fwidth(r),.014,.21);
    float shape=ring>.5 ? 1.-smoothstep(.043,.043+aa,abs(r-.76)):
      1.-smoothstep(.19,.89,r);
    float fade=ring>.5 ? (1.-smoothstep(.04,.53,effect.x))*.67:
      (1.-smoothstep(.09,.40,effect.x))*.86;
    gl_FragColor=vec4(mix(vec3(.64,.91,1.),vec3(.87,.98,1.),1.-ring),shape*fade*strength*effect.y);
  }
`

// A single bounded, cold-on-demand batch. No collision, sound, surface
// friction, or multiplayer state is affected by this local embellishment.
export function makeWaterfallContact(scene,signal){
  let mesh,birth,launch,seconds=0,cursor=0,active=0,changed=false,next=0,priorValid=false,serial=0
  const puffs=Array.from({length:capacity},()=>({start:-Infinity,end:-Infinity}))
  const contact={},range={},prior={}
  function clear(){
    if(mesh)mesh.visible=false
    for(const p of puffs)p.end=-Infinity
    seconds=cursor=active=next=serial=0
    priorValid=changed=false
  }
  function allocate(){
    const g=new T.InstancedBufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    g.setIndex([0,1,2,0,2,3])
    birth=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    launch=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    g.setAttribute('birth',birth)
    g.setAttribute('launch',launch)
    const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
      uniforms:{seconds:{value:0},strength:{value:1}},transparent:true,depthWrite:false,
      side:T.DoubleSide,forceSinglePass:true})
    mesh=new T.Mesh(g,material)
    mesh.name='city-waterfall-contact'
    mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=mesh.visible=false
    mesh.renderOrder=5
    scene.add(mesh)
    signal?.addEventListener('abort',()=>{
      mesh.removeFromParent()
      g.dispose()
      material.dispose()
    },{once:true})
  }
  function emit(x,y,z,vx,vy,vz,size,life){
    const p=puffs[cursor++%capacity]
    Object.assign(p,{x,y,z,vx,vy,vz,size,start:seconds,end:seconds+life})
    changed=true
  }
  function splash(p,eco,reduced){
    if(!mesh)allocate()
    const {x,y,z,tx,tz}=contact
    const base=elevation(x,z)
    const dx=elevation(x+.4,z)-elevation(x-.4,z),dz=elevation(x,z+.4)-elevation(x,z-.4)
    if(y-base<1.6)emit(x,base+.061,z,dx/.8,dz/.8,.54,-1,.54)
    const count=reduced?2:eco?5:8
    for(let i=0;i<count;i++){
      const n=(serial++%31)*2.399963,span=Math.sin(n),side=i%2?1:-1
      const drift=side*(.70+.88*span*span)
      // Let the nose part the stream on both sides; do not throw a large
      // white plane through the cockpit or anywhere away from the curtain.
      emit(x+.096*side*tz+.20*span*tx,y-.12+.11*Math.cos(n),z-.096*side*tx+.20*span*tz,
        tz*drift+span*.71*tx+.09*p.mx,2.15+1.12*(1+Math.cos(n)),-tx*drift+span*.71*tz+.09*p.mz,
        .068+.044*span*span,.42)
    }
  }
  function update(p,dt,newRide,enabled,eco,reduced){
    if(newRide||!enabled){
      if(active||priorValid||seconds)clear()
      if(!enabled)return
    }
    if(dt<=0)return
    seconds+=dt
    if(seconds>=next&&tapeWaterContact(p,priorValid?prior:null,contact,range)){
      splash(p,eco,reduced)
      next=seconds+(reduced?.31:eco?.21:.16)
    }
    prior.x=p.x;prior.z=p.z;prior.altitude=p.altitude
    priorValid=true
    if(!mesh||!active&&!changed)return
    let visible=0
    for(const p of puffs)if(p.end>seconds)visible++
    if(visible!==active||changed){
      let row=0
      for(const p of puffs)if(p.end>seconds){
        birth.setXYZW(row,p.x,p.y,p.z,p.start)
        launch.setXYZW(row++,p.vx,p.vy,p.vz,p.size)
      }
      active=visible
      mesh.geometry.instanceCount=active
      mesh.visible=active>0
      if(active){uploadPrefix(birth,active);uploadPrefix(launch,active)}
    }
    changed=false
    mesh.material.uniforms.seconds.value=seconds
    mesh.material.uniforms.strength.value=reduced?.52:1
  }
  return {update,clear}
}
