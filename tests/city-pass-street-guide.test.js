import assert from 'node:assert/strict'
import test from 'node:test'
import {angle,clamp,elevation,eventById,street,wrap} from '../src/city/atlas.js'
import {climbs} from '../src/city/climbs.js'
import {ridgePoint} from '../src/city/ridge-road.js'
import {insideSolid} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {createPassStreetApproach,passStreetEntry} from '../src/city/pass-street-guide.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const orchard=climbs.find(g=>g.id==='ridge5')
const mix=(a,b,t)=>a.map((p,i)=>p+(b[i]-p)*t)
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const toward=(a,b,n)=>mix(a,b,n/gap(a,b))
const azimuth=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const streetPose=(x,z)=>({x,z,altitude:elevation(x,z)})

// Only the driven, unwrapped local controls need a rounded line: the game
// route itself retains a simple street turn plus the real public turnoff.
function following(points){
  const path=[]
  function straight(a,b){
    const length=gap(a,b),n=Math.ceil(length/1.5)
    for(let i=0;i<n;i++)path.push([...mix(a,b,i/n),Math.min(14,4.7+(length-i*length/n)*.26)])
  }
  let a=points[0]
  for(let i=1;i<points.length-1;i++){
    const b=points[i],before=toward(b,points[i-1],8),after=toward(b,points[i+1],8)
    straight(a,before)
    for(let j=0;j<=16;j++){
      const t=j/16
      path.push([...mix(mix(before,b,t),mix(b,after,t),t),4.8])
    }
    a=after
  }
  straight(a,points.at(-1))
  path.push([...points.at(-1),4.8])
  return path
}

function drive(game,path,stop,afterStep=()=>{}){
  const p=game.player,remaining=([x,z])=>Math.hypot(x-p.x,z-p.z)
  let i=0
  for(let n=0;n<115/dt&&!stop();n++){
    while(i<path.length-1&&remaining(path[i+1])<=remaining(path[i]))i++
    let forward=i
    while(forward<path.length-1&&remaining(path[forward])<2+p.v*.2)forward++
    const [x,z,v]=path[forward],steer=clamp(angle(Math.atan2(x-p.x,p.z-z)-p.azimuth)*1.6,-1,1)
    game.step(dt,{throttle:clamp((v-p.v)*.2,0,.7),brake:clamp((p.v-v-.2)*.4,0,1),steer})
    afterStep()
  }
  assert(stop(),'reached physical drive target at '+JSON.stringify([p.x,p.z,p.ridge]))
}

function proveEntry(gate,points){
  const game=new City(1,0,'sport'),p=game.player,[x,z]=points[0],mouth=[gate.x,gate.z+gate.dir*5]
  assert(game.travel('glass',0,{...streetPose(x,z),azimuth:azimuth(points[0],points[1])}))
  const warps=game.warps,guide=createPassStreetApproach(game,gate)
  assert.deepEqual(guide.leg.points,points)
  let arrived=false
  drive(game,following([...points,mouth]),()=>p.ridge===gate.pose,()=>{
    assert.deepEqual([game.hits,game.streets.total,game.warps],[0,0,warps])
    if(p.ridge){assert.equal(p.ridge,gate.pose);return}
    if(arrived)return
    const result=guide.update(game)
    if(result==='arrived'){
      const entry=passStreetEntry(gate)
      assert(Math.hypot(wrap(p.x-entry.x),wrap(p.z-entry.z))<6,'the turn cue is at the actual crossing')
      assert(Math.abs(p.altitude-elevation(p.x,p.z))<1.2&&street(p.x,p.z)<8.5&&!p.ridge)
      assert.match(guide.arrival,gate.dir<0?/Turn north/:/Turn south/)
      arrived=true
    }else assert.equal(result,'following')
  })
  assert(arrived,'the route finished on the street before the manual portal entry')
}

test('all 11 canonical turnoffs have clear street routes to the existing public entrance',()=>{
  assert.equal(passStreetEntry(null),null)
  assert.equal(passStreetEntry({id:orchard.id}),null)
  for(const gate of climbs){
    const entry=passStreetEntry(gate)
    assert.equal(entry,eventById[gate.id],'reuses the existing drive location, not a new destination')
    assert.equal(entry.x,gate.x)
    assert.equal(entry.z,gate.z-gate.dir*15)
    for(const [x,z] of [[360,0],[360,360],[-600,720],[-360,0],[720,-720]]){
      const guide=createPassStreetApproach({city:true,player:streetPose(x,z),warps:0},gate)
      const points=guide.leg.points
      assert.deepEqual(points.at(-1),[entry.x,entry.z])
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],[X,Z]=points[i],dx=wrap(X-x),dz=wrap(Z-z)
        const length=Math.ceil(Math.hypot(dx,dz))
        for(let j=0;j<=length;j++){
          const px=wrap(x+dx*j/length),pz=wrap(z+dz*j/length),y=elevation(px,pz),g=floorAt(px,pz,y+.34)
          assert(street(px,pz)<=8.51&&!g.ramp&&!g.structure&&!insideSolid(px,y+.67,pz,1.3),'clear lane to '+gate.name)
        }
      }
    }
  }
})

test('no compass fallback when trapped or elevated; queued guidance plots at most once after descent',()=>{
  const game={city:true,player:streetPose(535,0),warps:1}
  assert.equal(createPassStreetApproach(game,orchard),null,'trapped between Skyglass and Roof Runner')
  game.player={...streetPose(360,0),altitude:26}
  assert.equal(createPassStreetApproach(game,orchard),null,'cannot guide from a roof')
  game.player={ridge:orchard.pose}
  assert.equal(createPassStreetApproach(game,orchard),null,'already climbing this route')
  game.player={ridge:climbs[0].pose}
  const guide=createPassStreetApproach(game,orchard)
  assert.equal(guide.leg,null)
  assert.equal(guide.update(game),'queued')
  game.player={...streetPose(-660,600),airborne:true}
  assert.equal(guide.update(game),'queued')
  game.player=streetPose(-660,600)
  assert.equal(guide.update(game),'plotted')
  const leg=guide.leg
  assert.equal(guide.update(game),'following')
  assert.equal(guide.leg,leg)
  game.warps++
  assert.equal(guide.update(game),'cancelled')
})

test('Cloud Orchard guide goes around Skyglass where the old direct arrow hits the atrium',()=>{
  const start=[360,0],old=[eventById[orchard.id].targetX,eventById[orchard.id].targetZ]
  const game=new City(1,0,'sport')
  assert(game.travel('glass',0,{...streetPose(...start),azimuth:azimuth(start,old)}))
  drive(game,following([start,old]),()=>game.hits>0)
  assert(game.player.x>450&&game.player.x<462,'the straight compass contacted Skyglass')
  proveEntry(orchard,[[360,0],[360,120],[720,120],[720,0],[900,0]])
})

for(const gate of climbs)test('stock City car can follow the street and turn into '+gate.name+' from either side',()=>{
  const {x,z}=passStreetEntry(gate)
  for(const side of [-1,1])proveEntry(gate,[[x+side*35,z],[x,z]])
})

test('a guide queued on a ridge survives the actual descent through its off-street mouth apron',()=>{
  const game=new City(1,0,'sport'),p=game.player,origin=climbs[0],q=ridgePoint(origin,4)
  assert(game.travel(origin.id,0,{...q,azimuth:angle(q.azimuth+Math.PI)}))
  const guide=createPassStreetApproach(game,orchard),warps=game.warps
  let apron=false,plotted=false
  for(let n=0;n<15/dt&&!plotted;n++){
    const steer=clamp(angle(angle(q.azimuth+Math.PI)-p.azimuth),-.2,.2)
    game.step(dt,{throttle:p.v<5?.35:0,steer})
    const outcome=guide.update(game)
    if(!p.ridge&&street(p.x,p.z)>8.5){
      apron=true
      assert.equal(outcome,'queued','do not give up before reaching the public crossing')
    }
    if(outcome==='plotted'){
      plotted=true
      assert(!p.ridge&&street(p.x,p.z)<=8.5)
      assert.deepEqual(guide.leg.points.at(-1),[900,0])
    }
    assert.deepEqual([game.hits,game.streets.total,game.warps],[0,0,warps])
  }
  assert(apron&&plotted)
})

test('all pass turns are announced only within six metres and at the height of the public crossing',()=>{
  for(const gate of climbs)for(const side of [-1,1]){
    const {x,z}=passStreetEntry(gate)
    const game={city:true,player:streetPose(x+side*35,z),warps:1}
    const guide=createPassStreetApproach(game,gate)
    assert(guide)
    for(const d of [10.5,8,6]){
      game.player=streetPose(x+side*d,z)
      assert.equal(guide.update(game),'following',gate.name+' should not announce the turn '+d+' m early')
    }
    game.player={...streetPose(x,z),altitude:elevation(x,z)+3}
    assert.equal(guide.update(game),'following','upper deck is not the ground turnoff')
    game.player={...streetPose(x,z),airborne:true}
    assert.equal(guide.update(game),'following','no airborne pass turn')
    game.player=streetPose(x+side*5.9,z)
    assert.equal(guide.update(game),'arrived',gate.name+' reached the turnoff on the road')
  }
})
