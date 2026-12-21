import assert from 'node:assert/strict'
import test from 'node:test'
import {angle,clamp,elevation,hairpin,street,wrap} from '../src/city/atlas.js'
import {basilicaGalleryBypass} from '../src/city/basilica-roads.js'
import {insideSolid} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {glasslineBypass,glasslineNorthBypass} from '../src/city/glassline-roads.js'
import {cityPockets,pocketEntry} from '../src/city/pockets.js'
import {ScenicStreetGuide,planScenicStreetRoute,scenicRouteSvg,scenicStreetSegmentClear} from '../src/city/scenic-route.js'

const plan=(a,b)=>planScenicStreetRoute({x:a[0],z:a[1]},{x:b[0],z:b[1]})
const exact=(route,ends)=>assert.deepEqual(plan(ends[0],ends.at(-1)),route)

test('scenic directions use all three signed city bypasses, not a compass through the walls',()=>{
  for(const bypass of [glasslineBypass,glasslineNorthBypass,basilicaGalleryBypass]){
    const p=bypass.points,a=p[0],b=p.at(-1)
    assert(!scenicStreetSegmentClear(a,b),'the old straight direction crosses a blocked road')
    exact(p,p)
    exact([...p].reverse(),[b,a])
  }
})

test('every Vista seat keeps its canonical Go now position, reached only by clear connected streets',()=>{
  for(const pocket of cityPockets)for(let seat=0;seat<4;seat++)for(const [x,z] of [[480,225],[360,0],[360,360],[-600,138]]){
    const entry=pocketEntry(pocket,seat),route=planScenicStreetRoute({x,z},entry)
    assert.ok(route?.length>1,pocket.id+' has a clear path from '+[x,z])
    assert.deepEqual(route[0],[x,z])
    assert.deepEqual(route.at(-1),[entry.x,entry.z])
    for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],dx=wrap(b[0]-a[0]),dz=wrap(b[1]-a[1])
      assert.ok(!dx||!dz,'the plan never cuts diagonally across a block')
      const n=Math.ceil(Math.hypot(dx,dz))
      for(let j=0;j<=n;j++){
        const X=wrap(a[0]+j*dx/n),Z=wrap(a[1]+j*dz/n),y=elevation(X,Z)
        assert.ok(street(X,Z)<=8.51,'route stays on actual street geometry at '+[X,Z])
        const g=floorAt(X,Z,y+.34)
        assert(!g.ramp&&!g.structure&&!insideSolid(X,y+.67,Z,1.3),'clear ground lane at '+[X,Z])
      }
    }
  }
})

test('off-street or elevated poses do not get fake compass routes; seam paths stay at the chart edges',()=>{
  const entry=pocketEntry(cityPockets[0])
  for(const from of [{x:405,z:405},{x:360,z:0,altitude:29},{x:360,z:0,ridge:1},{x:360,z:0,prototype:1}]){
    assert.equal(planScenicStreetRoute(from,entry),null)
  }
  assert.deepEqual(plan([840,840],[-960,840]),[[840,840],[-960,840]])
  assert.equal(scenicRouteSvg([[960,720],[-960,720]]),'M2040 1800L2160 1800M0 1800L120 1800')
})

test('Lyra guides follow the real switchback to a crossing instead of inventing a straight street',()=>{
  const view=cityPockets[2],entry=pocketEntry(view),lyra=z=>-480+hairpin(z)
  assert(!scenicStreetSegmentClear([-480,360],[-480,480]),'a fictitious straight lane is not an edge')
  for(const z of [334,367,410,445,493,505,555,620,660])for(const offset of [-4,0,4]){
    const x=lyra(z)+offset,from={x,z,altitude:elevation(x,z)},route=planScenicStreetRoute(from,entry)
    assert.deepEqual(route[0],[x,z])
    assert.deepEqual(route.at(-1),[entry.x,entry.z])
    const i=route.findIndex(([X,Z])=>Z%120===0&&Math.abs(X-lyra(Z))<1e-5)
    assert(i>0,'the curve exits only to a public cross street')
    const join=route[i]
    assert.equal(route[i+1][1],join[1])
    for(let n=1;n<=i;n++){
      const a=route[n-1],b=route[n]
      for(let j=0;j<=32;j++){
        const X=a[0]+(b[0]-a[0])*j/32,Z=a[1]+(b[1]-a[1])*j/32,y=elevation(X,Z)
        assert(Math.abs(X-lyra(Z))<=8.5,'even the chord through the switchback stays on the road')
        const g=floorAt(X,Z,y+.34)
        assert(!g.ramp&&!g.structure&&!insideSolid(X,y+.67,Z,1.3),'clear ground lane at '+[X,Z])
      }
    }
  }
  const from={x:lyra(410),z:410},route=planScenicStreetRoute(from,entry),guide=new ScenicStreetGuide(view,route,0)
  assert.equal(guide.instruction,'Follow the switchback','none of the small curve samples reads as a junction')
  for(const [x,z] of route.slice(0,route.findIndex(p=>p[1]===480)-1)){
    assert.equal(guide.update({x,z},0),'following')
    assert.equal(guide.instruction,'Follow the switchback')
  }
  const turn=route.findIndex(p=>p[1]===480),[x,z]=route[turn-1]
  assert.equal(guide.update({x,z},0),'following')
  assert.match(guide.instruction,/Turn (left|right) at junction/)
  for(const from of [{x:-480,z:445},{x:lyra(445),z:445,airborne:true},{x:lyra(445),z:445,altitude:50}]){
    assert.equal(planScenicStreetRoute(from,entry),null,'no attachment from a false straight lane or elevated pose')
  }
  for(const x of [-480,lyra(480)]){
    const clean=planScenicStreetRoute({x,z:480,altitude:elevation(x,480)},entry)
    assert.deepEqual(clean[0],[x,480])
    assert.equal(clean[1][1],480,'joins the open perpendicular road before continuing')
    assert.deepEqual(clean.at(-1),[entry.x,entry.z])
  }
})

test('a clear point trapped between Skyglass and Roof Runner receives no wall-crossing fallback',()=>{
  const x=535,z=0,p={x,z,altitude:elevation(x,z)}
  assert.equal(street(x,z),0)
  assert(!insideSolid(x,p.altitude+.67,z,1.3),'the car can physically park in the intermediate space')
  assert(!scenicStreetSegmentClear([x,z],[480,z])&&!scenicStreetSegmentClear([x,z],[600,z]))
  assert.equal(planScenicStreetRoute(p,pocketEntry(cityPockets[1])),null)
})

test('a short starting snap is not labeled as an intersection turn',()=>{
  const view=cityPockets[1],guide=new ScenicStreetGuide(view,[[368.25,20],[360,20],[360,120],[840,120]],1)
  assert.equal(guide.instruction,'Join the marked lane')
  assert.equal(guide.update({x:360,z:20},1),'following')
  assert.equal(guide.instruction,'Turn left at junction')
})

test('an ordinary City car can follow the Moonchalk route from Basilica via its open court crossing',()=>{
  const game=new City(31528,0,'sport'),p=game.player,[x,z]=[360,360]
  assert(game.travel('keep',0,{x,z,altitude:elevation(x,z),azimuth:Math.PI}))
  const warps=game.warps,
    view=cityPockets.find(v=>v.id==='moonchalk'),entry=pocketEntry(view),route=planScenicStreetRoute(p,entry)
  assert.deepEqual(route,[[360,360],[360,480],[720,480],[720,743],[717,743]])
  const guide=new ScenicStreetGuide(view,route,warps)
  assert.equal(guide.instruction,'Turn left at junction')
  const path=[]
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  const toward=(a,b,len)=>mix(a,b,len/Math.hypot(b[0]-a[0],b[1]-a[1]))
  const straight=(a,b)=>{
    const d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(d/2)
    for(let i=0;i<n;i++)path.push([...mix(a,b,i/n),Math.min(14,5+Math.max(0,d-i*2)*.24)])
  }
  let at=route[0]
  for(let i=1;i<3;i++){
    const a=route[i-1],bend=route[i],b=route[i+1],take=toward(bend,a,8),exit=toward(bend,b,8)
    straight(at,take)
    for(let j=0;j<12;j++)path.push([...mix(mix(take,bend,j/12),mix(bend,exit,j/12),j/12),5])
    at=exit
  }
  straight(at,route[3])
  path.push([...route[3],5])
  let outcome='following',i=0
  const remaining=([x,z])=>Math.hypot(x-p.x,z-p.z)
  for(let n=0;n<120*90&&outcome==='following'&&i<path.length-1;n++){
    while(i<path.length-1&&remaining(path[i+1])<remaining(path[i]))i++
    let forward=i
    while(forward<path.length-1&&remaining(path[forward])<3+p.v*.33)forward++
    const [x,z,v]=path[forward],aim=angle(Math.atan2(x-p.x,p.z-z)-p.azimuth)
    game.step(1/120,{throttle:clamp((v-p.v)*.17,0,.7),brake:clamp((p.v-v-.3)*.33,0,.8),steer:clamp(aim*1.3,-1,1)})
    if(n%9===0)outcome=guide.update(p,game.warps)
    assert(!game.hits&&!game.streets.total&&game.warps===warps)
  }
  assert.equal(outcome,'arrived')
  assert.equal(new ScenicStreetGuide(view,route,warps).update({x:390,z:360},warps),'off-route')
  assert.equal(new ScenicStreetGuide(view,route,warps).update(p,warps+1),'cancelled')
})

test('a City car follows the switchback cue and turns onto the crossing avenue',()=>{
  const game=new City(31528,0,'sport'),p=game.player,z=367,at=z=>[-480+hairpin(z),z]
  const a=at(z),b=at(z+1),azimuth=Math.atan2(b[0]-a[0],a[1]-b[1])
  assert(game.travel('keep',0,{x:a[0],z,altitude:elevation(a[0],z),azimuth}))
  const view=cityPockets[2],route=planScenicStreetRoute(p,pocketEntry(view)),guide=new ScenicStreetGuide(view,route,game.warps)
  assert.equal(guide.instruction,'Follow the switchback')
  const turn=route.findIndex(p=>p[1]===480)
  assert(turn>3)
  const corner=route[turn],dir=Math.sign(wrap(route[turn+1][0]-corner[0])),exit=[corner[0]+dir*8,corner[1]]
  const path=[]
  for(let Z=z;Z<=474;Z++)path.push([...at(Z),Z<463?8:5])
  const take=at(474)
  for(let j=1;j<=16;j++){
    const t=j/16,s=1-t
    path.push([s*s*take[0]+2*s*t*corner[0]+t*t*exit[0],s*s*take[1]+2*s*t*corner[1]+t*t*exit[1],5])
  }
  for(let d=9;d<=38;d++)path.push([corner[0]+dir*d,corner[1],7])
  const warps=game.warps,instructions=new Set(),remaining=([x,z])=>Math.hypot(wrap(x-p.x),wrap(z-p.z))
  let i=0
  for(let n=0;n<120*38&&remaining(path.at(-1))>4;n++){
    while(i<path.length-1&&remaining(path[i+1])<remaining(path[i]))i++
    let forward=i
    while(forward<path.length-1&&remaining(path[forward])<2.1+p.v*.21)forward++
    const [x,z,v]=path[forward],aim=angle(Math.atan2(wrap(x-p.x),wrap(p.z-z))-p.azimuth)
    game.step(1/120,{throttle:clamp((v-p.v)*.17,0,.7),brake:clamp((p.v-v-.3)*.33,0,.8),steer:clamp(aim*1.7,-1,1)})
    if(n%9===0){
      assert.equal(guide.update(p,game.warps),'following')
      instructions.add(guide.instruction)
    }
    assert(!game.hits&&!game.streets.total&&game.warps===warps)
  }
  assert(remaining(path.at(-1))<4,'drove the curve and continued west/east along the physical cross street')
  assert(street(p.x,p.z)<8.5)
  assert(instructions.has('Follow the switchback'))
  assert(instructions.has(dir<0?'Turn right at junction':'Turn left at junction'))
})
