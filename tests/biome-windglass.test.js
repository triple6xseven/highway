import test from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter} from '../src/city/blocks-view.js'
import {chunks,chunkIndex} from '../src/city/blocks.js'
import {elevation,hash,quarter,street} from '../src/city/atlas.js'
import {paintWindglass} from '../src/city/biome-windglass.js'
import {City} from '../src/city/drive.js'
import {sites} from '../src/city/street-plan.js'

const authored=new Set([[-900,780],[-900,900],[-1020,780],[-1020,900]].map(([z,x])=>chunkIndex(x,z)))

test('Windglass trades three aerial accents for four localized roadside pieces, with no light or draw batch',()=>{
  let faces=0,original=0
  for(let i=0;i<chunks.length;i++){
    const c=chunks[i],m=authored.has(i)?new TileWriter():{}
    m.glow=()=>assert.fail('uses only baked matte faces')
    m.brush=()=>assert.fail('does not stamp the shared ground atlas')
    const painted=paintWindglass(m,c)
    assert.equal(painted,authored.has(i))
    if(!painted)continue
    // Signal East uses three pairs of generic skyline boxes in those tiles.
    if(hash(c.seed*83+11)>=.39)original+=72
    const g=m.finish(),p=g.attributes.position
    faces+=g.index.count/3
    for(let j=0;j<g.index.count;j++){
      const n=g.index.getX(j),x=p.getX(n),z=p.getZ(n)
      assert.ok(Math.abs(x-c.x)<60&&Math.abs(z-c.z)<60)
      assert.equal(quarter(x,z),-1)
      assert.ok(street(x,z)>16,'neither roof fins nor ground meshes overhang a through road')
      assert.equal(g.attributes.tint.getW(n),0)
    }
  }
  assert.equal(original,216)
  assert.ok(faces>0&&faces<=original)
})

test('Windglass inlay follows the bank, avoids street props and roof-mounted fins stay on their occupied roofs',()=>{
  for(const i of authored){
    const c=chunks[i],m=new TileWriter()
    paintWindglass(m,c)
    const b=c.solids.find(b=>b.kind==='tower'&&(b.x-c.x)*(c.x===780?1:-1)>16&&b.z-c.z>16)
    const {index,attributes:{position:p}}=m.finish()
    let floor=0,roof=0
    for(let j=0;j<index.count;j+=3){
      const ids=[0,1,2].map(k=>index.getX(j+k))
      const [xs,ys,zs]=['X','Y','Z'].map(k=>ids.map(n=>p['get'+k](n)))
      if(Math.max(...ys)<.05){
        const mid=v=>v.reduce((sum,n)=>sum+n/3,0)
        assert.ok(Math.abs(mid(ys)-elevation(mid(xs),mid(zs))-.031)<.0001)
        const lx=Math.min(...xs),rx=Math.max(...xs),lz=Math.min(...zs),rz=Math.max(...zs)
        for(const {x,z,w,d,radius=Math.hypot(w,d)} of sites)
          assert.ok(x+radius<lx||x-radius>rx||z+radius<lz||z-radius>rz,'inlay stays clear of existing fixtures')
        floor++
      }else if(c.x===900&&Math.max(...ys)>b.top){
        for(let k=0;k<3;k++){
          assert.ok(Math.abs(xs[k]-b.x)<b.w*.49&&Math.abs(zs[k]-b.z)<b.d*.49)
          assert.ok(ys[k]>b.top-.04)
        }
        roof++
      }
    }
    assert.ok(c.x===780?floor>0:roof>0)
  }
})

test('A driver can park and continue through Windglass via the existing x840 avenue',()=>{
  const game=new City(1,28,'sport')
  assert.ok(game.travel('solstice',0,{x:843,z:-946,azimuth:0}))
  for(let i=0;i<900&&game.player.z>-1008;i++)game.step(1/120,{throttle:.80})
  assert.ok(game.player.z<=-1008)
  assert.ok(Math.abs(game.player.x-843)<.04)
  assert.equal(game.hits,0)
})
