import assert from "node:assert/strict"
import fs from 'node:fs';
import {City} from './original-js/src/city/drive.js'
import {setWeather} from './original-js/src/conditions.js'
const root=process.argv[2]??'patched-tape',selected=process.argv.slice(3)
for(const name of selected.length?selected:['NE','NW','SE']){
 const rows=JSON.parse(fs.readFileSync(root+'/'+name+'.json','utf8')),g=new City(668,31,'sport')
 setWeather(g,'clear')
 const p=g.player,d=p.dynamics
 let maxPos=0,maxY=0,maxVel=0,maxYaw=0,maxDist=0,pool=0,firstPool=0,firstAir=0,firstRidge=0,firstDifferentGround=0,firstHit=0,wrongHits=0,wrongReverse=0,firstDrift=0,firstBigDrift=0
 let sample=[]
 for(let i=0;i<rows.length;i++){
  const r=rows[i];g.step(1/120,r.command)
  const expected=r.state,structure=g.ground.structure
  const kind=structure?Number.isInteger(structure.serial)?(structure.mouthRail?'rail:':'solid:')+structure.serial:'pool:'+(structure.x<0?0:1):'terrain'
  const pos=Math.hypot(p.x-expected.x,p.z-expected.z),vel=Math.hypot(p.mx-expected.mx,p.mz-expected.mz),yy=Math.abs(p.altitude-expected.y),yaw=Math.abs(d.yawRate-expected.yaw),dist=Math.abs(p.s-expected.s)
  maxPos=Math.max(maxPos,pos);maxY=Math.max(maxY,yy);maxVel=Math.max(maxVel,vel);maxYaw=Math.max(maxYaw,yaw);maxDist=Math.max(maxDist,dist)
  const tick=i+1
  if(pos>1e-8&&!firstDrift)firstDrift=tick
  if(pos>=.05&&!firstBigDrift)firstBigDrift=tick
  if(kind.startsWith('pool:')){pool++;if(!firstPool)firstPool=tick}
  if(g.hits&&!firstHit)firstHit=tick
  if(g.hits!==expected.hits)wrongHits++
  if(expected.reverse!==undefined && Boolean(p.reverse)!==expected.reverse)wrongReverse++
  if(p.airborne&&!firstAir)firstAir=tick
  if(p.ridge&&!firstRidge)firstRidge=tick
  if(kind!==expected.ground&&!firstDifferentGround)firstDifferentGround=tick
  if([403,404,411,623,624,625,650,700,rows.length].includes(tick))sample.push({tick,pos,yy,vel,yaw,dist,kind,nativeGround:expected.ground,hits:g.hits,nativeHits:expected.hits,x:p.x,z:p.z,nativeX:expected.x,nativeZ:expected.z,airborne:p.airborne,ridge:p.ridge})
 }
 assert(rows.length>100)
 assert(maxPos<1e-7 && maxY<1e-7 && maxVel<1e-7 && maxYaw<1e-7 && maxDist<1e-7 && !firstDifferentGround && !wrongHits && !wrongReverse && !firstAir && !firstRidge, name+' actual original gameplay mismatch')
 console.log(JSON.stringify({name,ticks:rows.length,maxPos,maxY,maxVel,maxYaw,maxDist,firstDrift,firstBigDrift,pool,firstPool,firstAir,firstRidge,firstDifferentGround,firstHit,wrongHits,wrongReverse,sample}))
}
