import assert from 'node:assert/strict'
import test from 'node:test'
import {angle,clamp,districtName,elevation,reefBoundary,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {curbHeight} from '../src/city/curbs.js'
import {City,floorAt} from '../src/city/drive.js'
import {paintSkyglassWayfinding} from '../src/city/skyglass-wayfinding.js'
import {southLoopSigns} from '../src/city/south-loop-signs.js'
import {SouthLoopGuide,canFollowSouthLoop,southLoopLength,southLoopPath,southLoopStart} from '../src/city/south-loop-guide.js'
import {contactsAt} from '../src/city/street-plan.js'

const origin=[-600,138]
const corners=[[-600,240],[-120,240],[-120,480],[-600,480]]
const points=[origin,...corners,origin]
const prop=(x,y,z,margin=0)=>contactsAt(x,z).some(p=>y>p.y-.1&&y<p.y+p.h&&
  Math.abs(p.x-x)<p.w+margin&&Math.abs(p.z-z)<p.d+margin)

test('each South Loop board faces its approach and the rendered arrow points along the next street',()=>{
  assert.equal(southLoopSigns.length,4)
  assert.deepEqual(southLoopSigns.map(s=>s.title+' '+s.note),['TAPE BEACH','TAPE BEACH','MOUNT LYRA','ASTERION TEMPLE'])
  const writer=new TileWriter(),tiles=new Set()
  for(const [i,s] of southLoopSigns.entries()){
    const [jx,jz]=corners[i],[ox,oz]=points[i],[tx,tz]=points[i+2]
    const fx=Math.sign(jx-ox),fz=Math.sign(jz-oz),rx=-fz,rz=fx
    assert.deepEqual(s.axis==='x'?[s.heading,0]:[0,s.heading],[fx,fz])
    assert.equal(s.crossing,s.axis==='x'?jx:jz)
    assert.equal(s.road,s.axis==='x'?jz:jx)
    const advance=(jx-s.x)*fx+(jz-s.z)*fz
    assert(advance>=28&&advance<=55,'Sign appears before the next junction')
    const y=elevation(s.x,s.z),tile=chunkIndex(s.x,s.z)
    assert(!tiles.has(tile),'Only one board per tile')
    tiles.add(tile)
    paintSkyglassWayfinding(writer,chunks[tile])
    const g=writer.finish(),p=g.attributes.position.array,c=g.attributes.tint.array
    assert(g.index.count>150&&g.index.count<=600,'Board fits the 200-triangle tile budget')
    const arrowX=s.x-fx*.128+rx*s.turn*5.02,arrowZ=s.z-fz*.128+rz*s.turn*5.02
    assert.equal(rx*s.turn+0,Math.sign(tx-jx))
    assert.equal(rz*s.turn+0,Math.sign(tz-jz))
    let arrow=false
    for(let j=0;j<p.length;j+=3){
      assert(street(p[j],p[j+2])>13,'Board and post are completely outside asphalt')
      assert([0,2,4].includes(c[j/3*4+3]),'Only existing materials; no new draw call')
      if(Math.abs(p[j]-arrowX)<.001&&Math.abs(p[j+1]-y-4.63)<.001&&Math.abs(p[j+2]-arrowZ)<.001)arrow=true
    }
    assert(arrow,'Find tip of the actual baked arrow, not just its annotation')
    // Sample the neutral/right traffic lanes on a low chase camera. The
    // post and full face stay clear of masonry, street props and terrain.
    assert(!insideSolid(s.x,y+1,s.z,.5)&&!prop(s.x,y+1,s.z,.5))
    const offset=(s.x-jx)*rx+(s.z-jz)*rz
    for(const lane of [0,3.3,5.5])for(const distance of [22,33,45,60,74]){
      const x0=s.x-fx*distance+rx*(lane-offset),z0=s.z-fz*distance+rz*(lane-offset)
      const y0=elevation(x0,z0)+2.4
      for(const u of [-5.7,0,5.7])for(const h of [2.4,4.4,5.7])for(let n=1;n<=40;n++){
        const w=n/40,x=x0+w*(s.x+rx*u-x0),z=z0+w*(s.z+rz*u-z0),Y=y0+w*(y+h-y0)
        assert(Y>elevation(x,z)+.05&&!insideSolid(x,Y,z,.16)&&!prop(x,Y,z,.16),
          'Roadside board has a clear line of sight ahead of the turn')
      }
    }
  }
})

test('normal lanes of the four signed streets are connected, dry, and do not require a jump',()=>{
  assert.deepEqual([districtName(-600,138),districtName(-120,405),districtName(-546,480)],
    ['Asterion','Tape Beach','Mount Lyra'])
  for(const [i,[x0,z0]] of points.slice(0,-1).entries()){
    const [x1,z1]=points[i+1],fx=Math.sign(x1-x0),fz=Math.sign(z1-z0)
    for(const lane of [0,-3.3,3.3,-4.6,4.6])for(let d=0;d<=Math.hypot(x1-x0,z1-z0);d++){
      const x=x0+fx*d-fz*lane,z=z0+fz*d+fx*lane,y=elevation(x,z),g=floorAt(x,z,y+.35)
      assert(street(x,z)<5&&curbHeight(x,z)<.03&&reefBoundary(x,z)>4,'Continuous dry road')
      assert(!g.ramp&&!g.structure&&!insideSolid(x,y+1,z,1.3)&&!prop(x,y+1,z,1.25),'No compulsory stunt or blockage')
    }
  }
})

test('drive one continuous South Loop lap using shipping City physics and ordinary steering/brake/throttle',()=>{
  const game=new City(47427,0,'sport'),p=game.player
  assert.deepEqual([southLoopStart.x,southLoopStart.z],origin)
  assert(southLoopLength===1440&&canFollowSouthLoop(game))
  assert.deepEqual(southLoopPath,[origin,...corners,corners[0]])
  assert(game.travel('dawn',0,southLoopStart))
  const warps=game.warps,guide=new SouthLoopGuide(game)
  const messages=[guide.message]
  let done=0
  // Center-line controller lives only in this test. Slow for the turns;
  // the signs in the game neither steer nor score the player's route.
  const path=[]
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  const near=(a,b,m)=>mix(a,b,m/Math.hypot(a[0]-b[0],a[1]-b[1]))
  function straight(a,b,limit){
    const meters=Math.hypot(a[0]-b[0],a[1]-b[1]),steps=Math.ceil(meters/2)
    for(let n=0;n<steps;n++){
      const t=n/steps
      path.push([...mix(a,b,t),Math.min(limit,6+meters*(1-t)*.29)])
    }
  }
  let previous=origin
  for(const [i,corner] of corners.entries()){
    const a=near(corner,points[i],8),b=near(corner,points[i+2],8)
    straight(previous,a,i===3?12:19)
    for(let n=0;n<12;n++){
      const t=n/12
      path.push([...mix(mix(a,corner,t),mix(corner,b,t),t),6])
    }
    previous=b
  }
  straight(previous,origin,18)
  path.push([...origin,6])
  let index=0,peak=0
  const distance=([x,z])=>Math.hypot(x-p.x,z-p.z)
  for(let n=0;n<120*220&&index<path.length-1;n++){
    while(index<path.length-1&&distance(path[index+1])<distance(path[index]))index++
    let ahead=index
    while(ahead<path.length-1&&distance(path[ahead])<3+p.v*.33)ahead++
    const [x,z]=path[ahead],v=path[index][2],aim=angle(Math.atan2(x-p.x,p.z-z)-p.azimuth)
    game.step(1/120,{throttle:clamp((v-p.v)*.17,0,.7),brake:clamp((p.v-v-.3)*.33,0,.8),steer:clamp(aim*1.3,-1,1)})
    peak=Math.max(peak,p.v)
    if(!done&&n%9===0){
      const before=guide.index,outcome=guide.update(game)
      assert.notEqual(outcome,'cancelled')
      if(outcome==='done')done++
      if(guide.index!==before)messages.push(guide.message)
    }
    assert(street(p.x,p.z)<5&&game.hits===0&&game.streets.total===0&&game.warps===warps,
      'Follow the signed roads continuously without an impact, obstruction, or warp')
  }
  assert.equal(index,path.length-1)
  assert(distance(origin)<1)
  assert(peak>17&&p.s>1400,'Reach a normal cruising speed and complete the full loop')
  assert.equal(done,1,'guide finishes after four turns and the return')
  assert.deepEqual(messages,['Turn left · Tape Beach','Turn right · Tape Beach','Turn right · Mount Lyra',
    'Turn right · Asterion Temple','Return to the first junction'])
})


test('turn guide rejects straight-through, reverse, flight and unrelated travel',()=>{
  const player={x:-600,z:228,mx:0,mz:8},game={city:true,warps:1,player}
  const guide=new SouthLoopGuide(game)
  assert.equal(guide.update(game),'following')
  player.z=253
  assert.equal(guide.update(game),'following')
  assert.equal(guide.index,0)
  assert.match(guide.message,/Return/)
  Object.assign(player,{x:-594,z:240,mx:-6,mz:0})
  guide.update(game)
  assert.equal(guide.index,0)
  Object.assign(player,{mx:6,airborne:true})
  guide.update(game)
  assert.equal(guide.index,0)
  player.airborne=false
  guide.update(game)
  assert.equal(guide.index,1)
  assert.equal(new SouthLoopGuide(game).update(game),'following','an unarmed entry cannot skip the first turn')
  game.warps++
  assert.equal(guide.update(game),'cancelled')
})

test('the optional South Loop route cannot override a live race, mountain pass or shared City session',()=>{
  const player={x:-600,z:138},game={city:true,player}
  assert(canFollowSouthLoop(game))
  for(const other of [{daily:{status:'running'}},{daily:{status:'ready'}},{arena:{active:true}},
    {match:{}},{openLAN:{}},{localRiders:[{}]},{player:{ridge:1}},{player:{prototype:2}}]){
    assert(!canFollowSouthLoop({...game,...other}))
  }
})
