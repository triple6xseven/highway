import fs from 'node:fs'
import assert from 'node:assert/strict'
import * as T from './original/node_modules/three/build/three.module.js'
import {makeCar} from './original/src/cars.js'
import {chassisPose} from './original/src/tumble-presentation.js'
import {SteeringPose} from './original/src/steering-pose.js'
import {cityTakeoffPose,cityBodyPitch} from './original/src/city/takeoff-pose.js'
import {City} from './original/src/city/drive.js'
import {setWeather} from './original/src/conditions.js'
import {boomLength} from './original/src/city/walls.js'
import {elevation,angle,smooth,clamp,wrap} from './original/src/city/atlas.js'
const view=fs.readFileSync(new URL('./original/src/city/view.js',import.meta.url),'utf8')
const begin=view.indexOf('    const trail=air?0:p.ridge?'),end=view.indexOf('    const cinema=chaseMount&&',begin)
assert(begin>=0&&end>begin)
const bearingLine=view.match(/const bearing=\(cinema\?chaseMount\.yaw:yaw\)[^\n]*/)?.[0]
const originalView=new Function('p','g','dt','reset','yaw','base','T','angle','smooth','clamp',`const air=false,showFlight=false,body=null,fp=false,bonnet=false,comfort=0,flightPose=null,cinema=false,chaseMount=null,turn=0;\n${view.slice(begin,end)}\n${bearingLine}\nreturn {direction,bearing,base};`)
const fovLine=view.match(/camera\.fov=\(fp\?64:portrait\?64:53\)[^\n]*/)?.[0],start=view.indexOf('      const wing=!test&&hero.userData.tallWing'),finish=view.indexOf('\n    }\n    const offset=mountainChase',start)
assert(start>=0&&finish>start&&fovLine)
const cameraBlock=new Function('p','g','hero','w','h','dt','reset','base','bearing','boom','camera','target','T','boomLength','elevation','wrap','smooth','stockRackLift','bike','heli',
 `const fp=false,bonnet=false,close=false,air=false,test=0,cinema=false,chaseMount=null,comfort=0,portrait=w/h<1,turn=0,tilt=0,drive=0,push=0,roadRush=0,hot=false,sn=Math.sin(bearing),cs=Math.cos(bearing);\n${fovLine}\n${view.slice(start,finish)}\nreturn {boom,squeezed,want,rise};`)
for(const name of ['NW','NE-slow']){
 const trace=JSON.parse(fs.readFileSync((process.argv[2]??'tape')+'/'+name+'.json')),g=new City(668,31,'sport');setWeather(g,'clear')
 const hero=makeCar(0xc2cbd8,'hero',31,{},true),spring=hero.children[0],mesh=spring.children[0],rims=hero.userData.wheels
 hero.updateMatrixWorld(true)
 const neutralBody=mesh.matrixWorld.clone().invert(),neutralWheel=rims.map(o=>o.matrix.clone().invert())
 assert.equal(g.setup.cgHeight,.445);assert.equal(g.setup.radius,.35);assert(!hero.userData.tallWing)
 const rack=new SteeringPose(),camera=new T.PerspectiveCamera(53,986/455,.23,915),target=new T.Vector3(),lamp=new T.Vector4(),spread=new T.Vector3()
 let yaw=0,base=0,boom=9,clock=0,air=0,land=0,was=false,errors={},firstBad=null,compared=0
 const eq=(actual,expected,key,tick,tol=1e-8)=>{
  const a=Array.isArray(actual)?actual:[actual],b=Array.isArray(expected)?expected:[expected];assert(a.length===b.length)
  for(let i=0;i<a.length;i++){const e=Math.abs(a[i]-b[i]);errors[key]=Math.max(errors[key]??0,e);compared++;
   if((!Number.isFinite(e)||e>tol)&&!firstBad)firstBad={tick,key,index:i,actual:a[i],expected:b[i],e}}
 }
 for(const f of trace.frames){
  const tick=f.tick,reset=tick===0,p=g.player
  if(!reset)g.step(1/120,trace.commands[tick-1]);clock+=f.dt
  if(p.airborne)air++;if(was&&!p.airborne)land++;was=p.airborne
  rack.update(p,f.dt,reset,true,g.time,g.setup.radius)
  spring.position.y=.347+p.strut
  hero.userData.drive(rack.angle,rack.frontSpin,p.brake,p.roll,p.pitch,rack.rearSpin)
  assert.equal(cityTakeoffPose(g),null)
  chassisPose(hero,p,p.x,p.altitude,p.z,cityBodyPitch(g,null),-p.azimuth,p.bank,p.airPitch-p.grade,p.airY,g.setup.cgHeight,p.tumbleRoll,p.tumblePitch,g.ground.gx,g.ground.gz)
  hero.updateMatrixWorld(true);hero.userData.lamps(lamp,spread)
  const root=hero.matrixWorld.clone(),body=mesh.matrixWorld.clone().multiply(neutralBody),wheels=rims.map((r,j)=>root.clone().multiply(r.matrix).multiply(neutralWheel[j]))
  const qv=originalView(p,g,f.dt,reset,yaw,base,T,angle,smooth,clamp);yaw=qv.bearing;base=qv.base
  const projected=cameraBlock(p,g,hero,986,455,f.dt,reset,base,yaw,boom,camera,target,T,boomLength,elevation,wrap,smooth,null,1,3)
  boom=projected.boom;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  // The actual source projection, neutral baked shell/axle identity and
  // original shader words derived from the accepted same-tick scene.
  eq(f.root,root.elements,'root',tick)
  eq(f.body,body.elements,'sprung',tick)
  for(let j=0;j<4;j++)eq(f[['fl','fr','rl','rr'][j]],wheels[j].elements,'wheel'+j,tick)
  eq(f.frontSpin,rack.frontSpin,'frontSpin',tick);eq(f.rearSpin,rack.rearSpin,'rearSpin',tick)
  eq(f.direction,qv.direction,'direction',tick);eq(f.bearing,yaw,'bearing',tick);eq(f.base,base,'base',tick)
  eq(f.eye,camera.position.toArray(),'eye',tick);eq(f.target,target.toArray(),'target',tick)
  eq(f.clip,clip.elements,'clip',tick);eq(f.boom,boom,'boom',tick);eq(f.fov,camera.fov,'fov',tick)
  eq(f.words.slice(24,28).map(Math.fround),lamp.toArray().map(Math.fround),'lampFloat32',tick,1e-6)
  eq(f.words.slice(28,32).map(Math.fround),[spread.x,spread.y,spread.z,0].map(Math.fround),'lampSpread',tick,0)
  eq(f.words.slice(56,60).map(Math.fround),[0,Math.fround(p.airY),0,38],'sourceLift',tick,1e-6)
  eq(f.words.slice(48,50).map(Math.fround),[Math.fround(clock),Math.fround(g.time*.31)],'sourceClocks',tick,0)
  eq(Math.fround(f.words[36]),Math.fround(p.brake),'brake',tick,1e-6)
 }
 console.log(name,trace.frames.length,'airborne',air,'landings',land,'fields',compared,JSON.stringify(errors),'firstBad',firstBad)
 assert.equal(firstBad,null);assert.equal(land,1);assert(air===32||air===30)
}
