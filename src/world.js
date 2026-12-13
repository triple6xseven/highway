import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { surface } from './surface.js'
import { coastline } from './coast.js'
import { makeCar } from './cars.js'
import { createCockpit } from './cockpit.js'

const clamp=T.MathUtils.clamp
const tint=[0x4cd5fa,0xffbb33,0xc17afa,0xddddff,0x4973a6,0xc6749a,0x348e92]
const damp=T.MathUtils.damp

export async function makeWorld(canvas,dash){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  const [skyMap, islands, {instance}]=await Promise.all([
    new T.TextureLoader().loadAsync('./sea.webp'),
    new GLTFLoader().loadAsync('./islands.glb'),
    fetch('./road.wasm').then(r=>r.arrayBuffer()).then(b=>WebAssembly.instantiate(b))
  ])
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(54,1,.1,520)
  scene.fog=new T.Fog(0xf478a3,45,338)
  const road=surface(scene,instance.exports,skyMap)
  const coast=coastline(scene,islands.scene,road)
  const {u,at}=road
  const hero=makeCar(0xff3721,'hero')
  const bots=tint.slice(0,3).map(color=>makeCar(color,'rival'))
  const traffic=Array.from({length:24},(_,i)=>makeCar(tint[3+i%4],'traffic',i))
  scene.add(hero,...bots,...traffic)
  const cockpit=createCockpit(dash)
  const tmp=new T.Vector3()
  let chaseX=-1.9, yaw=0, tilt=0, elasticity=0
  let w=1,h=1,aspect=1,quality='auto',scale=1.36
  let pending=0,sampleTime=0,samples=0,good=0,cooldown=0
  // No render targets and no scene reconstruction when changing quality.
  // Coalesce rapid presets so the driver sees one buffer resize at rest.
  function size(){
    const cap=quality==='eco' ? 850000 : quality==='high' ? 2500000 : 1850000
    const ratio=Math.min(Math.max(1,devicePixelRatio),scale,Math.sqrt(cap/(w*h)))
    const width=Math.round(w*ratio),height=Math.round(h*ratio)
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
    u.resolution.value.set(width,height)
    pending=0
    sampleTime=samples=good=0
    cooldown=1.6
  }
  function resize(){
    if(w===innerWidth && h===innerHeight)return
    w=Math.max(1,innerWidth)
    h=Math.max(1,innerHeight)
    aspect=w/h; u.aspect.value=aspect
    camera.aspect=aspect
    if(!dash.hidden)cockpit.resize(w,h,devicePixelRatio)
    size()
  }
  function setQuality(q,immediate=false){
    quality=q
    scale=q==='auto' ? 1.42 : q==='eco' ? 1 : 2
    if(immediate)size()
    else pending=.24
  }
  function adapt(dt,driving){
    if(pending){
      pending-=dt
      if(pending<=0)size()
    }
    if(!driving||quality!=='auto')return
    if(cooldown>0){cooldown-=dt;return}
    samples++
    sampleTime+=dt
    if(sampleTime<1.6)return
    const fps=samples/sampleTime
    const ceiling=Math.min(1.55,Math.max(1,devicePixelRatio),Math.sqrt(1850000/(w*h)))
    const next=fps<52 ? Math.max(.78,Math.min(scale,ceiling)-.16) :
      fps>58.6 && ++good>=4 ? Math.min(ceiling,scale+.08) : scale
    if(fps<=58.6)good=0
    samples=sampleTime=0
    if(Math.abs(next-scale)>.02){scale=next;size()}
  }
  resize()
  window.addEventListener('resize',resize)
  function pose(model,car,s){
    const d=car.s-s
    model.visible=d>=-15 && d<300 && car.alive!==false
    if(!model.visible)return
    at(d,car.x,model.position)
    at(d+1,car.x,tmp).sub(model.position)
    model.rotation.set(Math.atan(tmp.y),-Math.atan(tmp.x)-(car.yaw||0),0,'YXZ')
    model.userData.drive(car.steer,car.s/.345,car.brake,car.roll,car.pitch)
  }
  let lastView='',lastRace
  const startPos=new T.Vector3()
  let startAngle=0,startFov=0,startX=.5,startHorizon=0,startSun=0,launch=false
  function draw(race,menu,view,dt,flow,reduced){
    const p=race.player,s=p.s
    const fp=!menu&&view==='cockpit'
    const changed=lastView!==(menu?'menu':view)
    if(!menu && lastRace!==race){
      launch=lastView==='menu'&&!fp&&!reduced
      chaseX=p.x
      yaw=tilt=elasticity=0
    }
    if(fp||reduced)launch=false
    lastRace=race
    lastView=menu?'menu':view
    const seed=menu?54:race.seed
    const portrait=aspect<.94
    u.clock.value+=dt
    u.flow.value=flow
    u.dusk.value=.5-.5*Math.cos(s*.00264)
    u.tail.value.set(p.x,p.yaw,p.brake)
    road.update(s,seed)
    coast(s,seed,menu,quality==='eco')
    hero.visible=!fp
    hero.position.set(p.x,0,0)
    hero.rotation.y=-p.yaw
    hero.userData.drive(p.steer,s/.345,p.brake,p.roll,p.pitch)
    for(let i=0;i<3;i++){
      if(menu)bots[i].visible=false
      else pose(bots[i],race.bots[i],s)
    }
    for(const model of traffic)model.visible=false
    if(!menu)for(const car of race.traffic)pose(traffic[car.id%traffic.length],car,s)
    let targetX=.5, horizon=.406
    const comfort=reduced?0:1
    if(menu){
      const pan=Math.sin(u.clock.value*.23)*.025*comfort
      const angle=portrait?.156+pan:.338+pan
      const depth=portrait ? 7.8:7.03
      const span=portrait ? Math.max(5.65,4.27/aspect):Math.max(4.02,6.45/aspect)
      camera.fov=2*Math.atan(span/(2*depth))*180/Math.PI
      camera.position.set(p.x-depth*Math.sin(angle),portrait?1.64:1.26,depth*Math.cos(angle))
      camera.rotation.set(0,-angle,0,'YXZ')
      targetX=portrait?.433:innerWidth<740?.626:.59
      horizon=portrait?.474:.455
      u.sun.value=portrait?.50:.535
      startPos.copy(camera.position)
      startAngle=angle
      startFov=camera.fov
      startX=targetX
      startHorizon=horizon
      startSun=u.sun.value
    }else{
      const boost=clamp((p.v-22)/42,0,1)
      if(changed){chaseX=p.x;yaw=tilt=0;elasticity=boost}
      elasticity=damp(elasticity,boost,3,dt)
      chaseX=damp(chaseX,p.x,9,dt)
      yaw=damp(yaw,p.yaw*(fp?.47:.19),6,dt)
      tilt=damp(tilt,p.roll,5.5,dt)
      const span=portrait?Math.max(1.18,.715/aspect):1
      const zoom=1+elasticity*.095*comfort
      camera.fov=2*Math.atan(span*(fp?.571:.493)*zoom)*180/Math.PI
      const heave=comfort*(.011*Math.sin(s*.42)+.006*Math.sin(s*.68))
      if(fp){
        camera.position.set(p.x-.28,1.116+heave*.43,-.38)
        horizon=.432+p.pitch*.51*comfort
      }else{
        const depth=portrait?9.35:8.45
        camera.position.set(chaseX,Math.min(3.95,2.58*span)+heave,depth)
        horizon=portrait?.418:.384
      }
      camera.rotation.set(0,-yaw,tilt*(fp?.41:.29)*comfort,'YXZ')
      u.sun.value=.5+(.082*Math.sin(s*.0047)+.043*Math.sin(s*.0012)-yaw*.83)/Math.max(1,aspect)
    }
    // Ease out of the title shot without delaying input or the physics clock.
    if(!menu && launch && race.time<1.12){
      const blend=(1-race.time/1.12)**3
      camera.position.lerp(startPos,blend)
      camera.rotation.y=T.MathUtils.lerp(camera.rotation.y,-startAngle,blend)
      camera.fov=T.MathUtils.lerp(camera.fov,startFov,blend)
      targetX=T.MathUtils.lerp(targetX,startX,blend)
      horizon=T.MathUtils.lerp(horizon,startHorizon,blend)
      u.sun.value=T.MathUtils.lerp(u.sun.value,startSun,blend)
    }
    u.scale.value=Math.max(portrait ? 1.12:1.31,aspect*(1+Math.abs(.5-u.sun.value)*2.1))
    u.horizon.value=1-horizon
    camera.setViewOffset(w,h,(.5-targetX)*w,(.5-horizon)*h,w,h)
    renderer.render(scene,camera)
    if(fp){
      if(dash.hidden)cockpit.resize(w,h,devicePixelRatio)
      cockpit.draw(p.steer,p.v*3.6,p.rpm,p.gear,p.roll*comfort,p.pitch*comfort)
    }
    dash.hidden=!fp
  }
  function markers(labels){
    for(let i=0;i<3;i++){
      const model=bots[i],label=labels[i]
      tmp.copy(model.position)
      tmp.y+=1.55
      tmp.project(camera)
      const show=model.visible && model.position.z<-.75 && model.position.z>-55 &&
        Math.abs(tmp.x)<.92 && tmp.y<.56 && tmp.z<1
      label.hidden=!show
      if(show)label.style.transform='translate('+((tmp.x+1)*w*.5)+'px,'+((1-tmp.y)*h*.5)+'px) translate(-50%,-100%)'
    }
  }
  return {renderer,draw,markers,adapt,setQuality,report(){
    const {memory,render,programs}=renderer.info
    return {...memory,shaders:programs.length,draws:render.calls,triangles:render.triangles,
      resolution:[canvas.width,canvas.height],quality}
  }}
}
