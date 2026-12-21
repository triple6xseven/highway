import assert from 'node:assert/strict'
import test from 'node:test'
import {City} from '../src/city/drive.js'
import {canFollowStarter,createStarterDrive,starterLandmark} from '../src/city/starter-drive.js'
import {scenicStreetSegmentClear} from '../src/city/scenic-route.js'

test('the first drive follows the public Glassline avenue and waits for a slow arrival',()=>{
  const game=new City(173,0,'sport')
  assert(game.travel('glass'))
  const player=game.player,warps=game.warps
  const route=createStarterDrive(game)
  assert.deepEqual(route.guide.points,[[480,225],[starterLandmark.x,starterLandmark.z]])
  assert(scenicStreetSegmentClear(route.guide.points[0],route.guide.points[1]))
  assert.deepEqual([player.x,player.z,game.warps],[480,225,warps])
  let done=false
  for(let i=0;i<2000;i++){
    game.step(1/120,player.z>187?{throttle:1}:{brake:1})
    const update=route.update(game,true)
    assert.notEqual(update,'off-route')
    assert.notEqual(update,'cancelled')
    if(update==='arrived'){done=true;break}
    assert.equal(route.phase,'following')
  }
  assert.ok(done&&Math.abs(player.v)<5.5&&Math.abs(player.z-starterLandmark.z)<11)
  assert.deepEqual([game.hits,game.streets.total,game.warps],[0,0,warps])
  assert.equal(route.update(game,true),'ready')
  game.travel('roofs')
  assert.equal(route.update(game,true),'cancelled')
})

test('the sampler is an opt-in free-drive aid, never guidance over live or raced sessions',()=>{
  const g={city:true,player:{x:480,z:225,v:0,alive:true},warps:1,events:{enabled:true,goal:'glass'}}
  assert(createStarterDrive(g),'passive default challenge intent is not a scored attempt')
  for(const running of [{match:{}},{openLAN:{}},{localRiders:[{}]},{arena:{active:true}},
    {daily:{status:'running'}},{daily:{status:'ready'}},{events:{enabled:true,pulse:2}},
    {events:{enabled:true,trail:'route'}},{events:{enabled:true,glass:true}},
    {events:{enabled:true,flightOK:true}},{events:{enabled:true,slalom:1}}]){
    assert.equal(canFollowStarter({...g,...running}),false)
    assert.equal(createStarterDrive({...g,...running}),null)
    assert.equal(createStarterDrive(g).update({...g,...running},true),'cancelled')
  }
  for(const player of [{ridge:1},{airborne:true},{x:509},{z:starterLandmark.z}]){
    assert.equal(createStarterDrive({...g,player:{...g.player,...player}}),null)
  }
  const route=createStarterDrive(g)
  const here={...g,player:{...g.player,z:158,v:3}}
  assert.equal(route.update(here,false),'following','map inspection cannot complete the drive')
  assert.equal(route.update({...here,player:{...here.player,v:14}},true),'following','passing fast does not complete it')
  assert.equal(route.update(here,true),'arrived')
})
