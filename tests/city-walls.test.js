import test from 'node:test'
import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {boomLength,walls} from '../src/city/walls.js'
import {obstacles} from '../src/city/blocks.js'

const block={x:0,z:0,w:18,d:40,y:0,top:25}
const energy=g=>g.player.mx**2+g.player.mz**2+g.player.dynamics.yawRate**2*g.setup.inertia/g.setup.mass
test('City body stays outside the wall, keeps its glide and can steer away',()=>{
  const game=new City(1,1,'sport'),p=game.player
  Object.assign(p,{x:10,z:0,altitude:.1,mx:-.7,mz:-28,azimuth:0})
  const before=energy(game)
  walls(game,.1,[block])
  assert.ok(p.x>=10.139&&p.mx>=0&&p.mz<-27.8&&energy(game)<before)
  assert.equal(p.azimuth,0)
  assert.equal(game.hits,0)
  assert.ok(p.scrape>0)
  const after=energy(game)
  walls(game,.1,[block])
  assert.equal(energy(game),after)
  Object.assign(p,{x:11,z:1,azimuth:-Math.PI/2,mx:-26,mz:0})
  p.dynamics.yawRate=0
  walls(game,.1,[block])
  assert.ok(p.x>=11.379&&p.mx>0&&p.mx<7&&Math.abs(p.dynamics.yawRate)<1e-8)
  assert.equal(game.hits,1)
  Object.assign(p,{x:11.2,mx:5})
  walls(game,.1,[block])
  assert.equal(p.mx,5)
  assert.equal(game.hits,1)
})

test('Angled body hits a thin corner without an energy gain or a heading snap',()=>{
  const game=new City(1,1,'sport'),p=game.player
  const post={...block,w:.34,d:.45}
  for(const a of [-1.22,-.78,-.31,.31,.78,1.22]){
    const s=Math.sin(a),c=Math.cos(a)
    Object.assign(p,{azimuth:a,x:-1.6*s-c,z:1.6*c-s,altitude:0,mx:16*s+7*c,mz:-16*c+7*s})
    p.dynamics.yawRate=.3
    const before=energy(game)
    walls(game,0,[post])
    assert.equal(p.azimuth,a)
    assert.ok(energy(game)<before&&Math.abs(p.dynamics.yawRate)>.1)
    assert.ok(Math.abs(p.x*c+p.z*s)>1.13)
  }
})

test('Chase boom clears a tower behind the bumper and stays extended along the facade',()=>{
  const tower=obstacles.find(b=>b.kind==='tower'&&b.d>28&&b.y<=0&&b.top>10)
  const p={x:tower.x-tower.w*.5-2.6,z:tower.z}
  const into=boomLength(p,-1,0,1.12,1.25,6.1)
  assert.ok(into>=1.8&&into<2.4)
  assert.equal(boomLength(p,0,1,1.12,1.25,6.1),6.1)
})
