import test from 'node:test'
import assert from 'node:assert/strict'
import {driver,moveCityDriver,readPose,snapshot} from '../src/city/session.js'
import {angle,clamp,distance,half,wrap} from '../src/city/atlas.js'
import {climbs,mapPoint,sameRoad} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'

// Table-driven reference so a future wire field cannot be silently ignored
// by the fixed-field hot path. Exclude only the route/vehicle metadata.
const meta=new Set(['adrenaline','ridge','climb','prototype','bank'])
const fields=Object.keys(readPose(snapshot({}))).filter(k=>!meta.has(k))
// The divided road intentionally constrains interpolation to its corridor;
// native-eclipse-city.test.js exercises that separate policy.
const legacyClimbs=climbs.filter(g=>!g.branch)
function reference(entry,player,dt,now,mix=1-Math.exp(-Math.min(.1,dt)*21)){
  const a=entry.remote,b=entry.previous.car,age=.001*(now-entry.lastReceived)
  const t=clamp(age+(entry.lead||0),0,.145),step=age<.13?Math.min(dt,.065):0
  for(const key of fields){
    if(key==='x'||key==='z'){
      const v=key==='x'?'mx':'mz',guess=a[key]+step*a[v]
      a[key]=wrap(guess+mix*wrap(b[key]+t*b[v]-guess))
    }else if(key==='azimuth'||key==='slip'||key==='tumbleRoll'||key==='tumblePitch')a[key]=angle(a[key]+mix*angle(b[key]-a[key]))
    else a[key]+=mix*(b[key]-a[key])
  }
  a.prototype=b.prototype
  if(b.prototype){
    a.bank=angle(a.bank+mix*angle(b.bank-a.bank))
    if(b.prototype>1)a.altitude+=mix*clamp(t*b.airV,-4,4)
  }else if(b.banked)a.bank=angle((a.bank||0)+mix*angle(b.bank-(a.bank||0)))
  else a.bank=0
  a.adrenaline=b.adrenaline;a.ridge=b.ridge;a.climb=b.climb
  a.v=Math.hypot(a.mx,a.mz);a.yaw=a.azimuth;a.s+=a.v*dt
  entry.remoteDistance=a.s
  if(sameRoad(a,player))entry.gap=distance(a.x,a.z,player.x,player.z)
  else{
    const x=mapPoint(a),y=mapPoint(player)
    entry.gap=distance(x.x,x.z,y.x,y.z)+(player.climb||0)+(a.climb||0)
  }
}
function target(n){
  const k=n*.17,s=Math.sin(k),c=Math.cos(k)
  const p={x:wrap(half-3+n*.71),z:wrap(-half+2-n*.93),altitude:4+2*s,azimuth:n%2?3.14:-3.14,mx:31*c,mz:-27*s,
    slip:n%2?-3.12:3.12,steer:s,pitch:s*.1,roll:c*.12,airPitch:s*.05,airY:Math.max(0,c),strut:c*.02,
    airV:30*s,brake:n%4/3,nitro:n%7/6,impact:n%11/10,afterglow:n%3/2,adrenaline:n%7===0,tumbleRoll:n%4===0?-3.11:n%3===0?3.12:0,tumblePitch:n%7===0?3.12:n%3===0?-3.11:0}
  const mode=Math.floor(n/15)%4
  if(mode===1)Object.assign(p,ridgePoint(legacyClimbs[n%legacyClimbs.length],80+7*n))
  if(mode>=2)Object.assign(p,{prototype:mode===2?1:3,bank:s*1.1})
  const pose=readPose(snapshot(p))
  assert.ok(pose)
  return Object.freeze(pose)
}
test('fixed-tick City remote pose matches each wire field on seams, ridges, vehicles and stale reads',()=>{
  const a=driver({},1),b=driver({},1)
  Object.assign(a.remote,target(0));Object.assign(b.remote,a.remote)
  const dts=[0,.001,1/120,1/60,.064,.065,.09,.16]
  const ages=[-1,0,45,129,130,131,144,145,250,1699,4000]
  for(let f=0;f<1200;f++){
    if(f%4===0){
      const car=target(f/4)
      a.previous=b.previous={car}
      a.lastReceived=b.lastReceived=f*12
      a.lead=b.lead=[0,.03,.085][(f/4)%3]
    }
    const p=f%2?{x:-half+.25,z:half-.5,ridge:0,climb:0}:{...a.previous.car,ridge:1,climb:240}
    const dt=dts[f%dts.length],now=a.lastReceived+ages[f%ages.length]
    const mix=f%3===0?undefined:1-Math.exp(-Math.min(.1,dt)*21)
    moveCityDriver(a,p,dt,now,mix);reference(b,p,dt,now,mix)
    assert.deepEqual(a.remote,b.remote)
    assert.equal(a.remoteDistance,b.remoteDistance);assert.equal(a.gap,b.gap)
  }
})
