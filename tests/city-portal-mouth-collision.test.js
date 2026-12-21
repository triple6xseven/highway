import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation} from '../src/city/atlas.js'
import {insideSolid,solidsAt} from '../src/city/blocks.js'
import {climbs,sideAt,mouthGuardWidth} from '../src/city/climbs.js'
import {City,floorAt} from '../src/city/drive.js'
import {mouthRailContains,mouthRailTopAt} from '../src/city/mouth-rails.js'
import {deck} from '../src/city/ridge-art.js'
import {sites} from '../src/city/street-plan.js'

const dt=1/120
function start(g,x,z,azimuth){
  const game=new City(1,0,'sport')
  assert(game.travel(g.id,0,{x,z,azimuth,altitude:elevation(x,z)}))
  return game
}

test('the real flared openings admit an ordinary car from both sides of each City portal',()=>{
  for(const g of climbs)for(const side of [-1,1]){
    // A drive can join the apron horizontally beyond d=0. At this
    // offset the old straight box hit at d=3.12 despite visible clearance.
    const game=start(g,g.x+side*5.75,g.z+g.dir*2,g.dir>0?Math.PI:0),p=game.player
    for(let i=0;i<480&&(p.z-g.z)*g.dir<10;i++){
      game.step(dt,{throttle:1})
      assert.equal(game.hits,0,g.id+' '+side+' premature rail contact')
    }
    assert((p.z-g.z)*g.dir>=10&&p.ridge===g.pose&&p.v>7)
  }
})

test('crossing from the side still meets the drawn rail instead of passing through it',()=>{
  for(const g of climbs)for(const side of [-1,1]){
    const game=start(g,g.x+side*13,g.z+g.dir*5,-side*Math.PI/2),p=game.player
    for(let i=0;i<480&&!game.hits;i++)game.step(dt,{throttle:1})
    assert.equal(game.hits,1,g.id+' '+side+' has a physical outside face')
    assert((p.x-g.x)*side>sideAt(5)+mouthGuardWidth&&p.impactSpeed>2.6&&!p.ridge)
  }
})

test('mouth floor, point and vehicle queries use the same rendered rail band on both mirrored axes',()=>{
  for(const g of climbs){
    const faces=[]
    deck({quad(a,b,c,d,ink,mode){
      if(ink===0x927c99&&mode===4)faces.push([a.slice(),b.slice(),c.slice(),d.slice()])
    },box(){}},g,0,18)
    assert.equal(faces.length,18)
    for(const [a,b,c,d] of faces){
      const midpoint=(p,q,i)=>(p[i]+q[i])*.5
      const inner=midpoint(a,b,0),outer=midpoint(c,d,0)
      const z=midpoint(a,b,2),x=(inner+outer)*.5
      const rail=solidsAt(x,z).find(s=>s.mouthRail&&mouthRailContains(s,x,z))
      assert(rail,'A point drawn on the railing must have a collider')
      const top=mouthRailTopAt(rail,x,z)
      assert(Math.abs(top-(a[1]+b[1]+c[1]+d[1])*.25)<.08,'Road and rail share their height profile')
      assert.equal(insideSolid(x,top-.12,z),true)
      assert.equal(floorAt(x,z,top+.035).structure,rail)
      const sign=Math.sign(outer-inner)
      assert(!solidsAt(x,z).some(s=>s.mouthRail&&mouthRailContains(s,inner-sign*.035,z)),
        'No approach wall can cover the visible inside gap')
    }
  }
})

test('five old apron-side pots keep their stable replay/LAN IDs outside the new rails',()=>{
  for(const [id,x,z] of [[1142,769.419,-613.702],[1291,-430.151,-493.211],[3297,910.361,13.410],
    [3425,-549.242,226.422],[4358,-49.480,493.353]]){
    const p=sites[id]
    assert.equal(p.kind,'pot')
    assert(Math.abs(p.x-x)<.001&&Math.abs(p.z-z)<.001)
  }
})
