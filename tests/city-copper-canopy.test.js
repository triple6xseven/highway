import test from 'node:test'
import assert from 'node:assert/strict'
import {block,elevation,gates,street,wrap} from '../src/city/atlas.js'
import {paintCopperCanopy} from '../src/city/biome-copper.js'
import {chunks,chunkIndex,obstacles} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {sites} from '../src/city/street-plan.js'

const expected=[[780,180],[900,180],[780,300],[900,300]]
const oldBounds=[
  [797.1586,811.2509,173.8023,189.5530],
  [869.2021,883.7931,171.7711,186.4912],
  [795.7554,810.1470,294.1421,307.8289],
  [869.7491,883.8630,292.8470,307.4017]
]
function paint(c){
  const mesh=new TileWriter()
  mesh.glow=mesh.brush=()=>assert.fail('the canopy is an opaque tile detail, not another light/texture pass')
  paintCopperCanopy(mesh,c)
  return mesh.finish()
}

test('Copper Canopy deepens the crowns and fills one open apron within the four opaque tile batches',()=>{
  const tiles=[],total={triangles:0,bytes:0}
  for(const c of chunks){
    let faces=0
    paintCopperCanopy({quad(){faces++}},c)
    if(!faces)continue
    tiles.push([c.x,c.z])
    const g=paint(c),{position,tint}=g.attributes,triangles=g.index.count/3
    assert(triangles>=134&&triangles<=216)
    assert(tint.array.every((value,i)=>i%4!==3||value===0||value===4),'no emissive/unbatched material modes')
    total.triangles+=triangles
    total.bytes+=position.array.byteLength+tint.array.byteLength+g.index.array.byteLength
  }
  assert.deepEqual(tiles,expected)
  assert.equal(total.triangles,424+210)
  assert(total.bytes<19_000)
})

test('All four original tree footprints stay identical, with the smaller fifth tree confined to the east apron',()=>{
  for(const [i,[cx,cz]] of expected.entries()){
    const {index,attributes:{position:p}}=paint(chunks[chunkIndex(cx,cz)])
    const vertices=[...new Set(index.array)].map(i=>[p.getX(i),p.getY(i),p.getZ(i)])
    const tree=vertices.filter(v=>cx!==900||cz!==300||v[2]>280),apron=vertices.filter(v=>!tree.includes(v))
    const limits=[Math.min(...tree.map(v=>v[0])),Math.max(...tree.map(v=>v[0])),
      Math.min(...tree.map(v=>v[2])),Math.max(...tree.map(v=>v[2]))]
    assert(limits.every((v,j)=>Math.abs(v-oldBounds[i][j])<.00012))
    assert(tree.some(([x,y,z])=>y<elevation(x,z)-.3),'original trunk remains rooted')
    const height=rows=>Math.max(...rows.map(([x,y,z])=>y-elevation(x,z)))
    assert(height(tree)>15&&height(tree)<17)
    if(cx===900&&cz===300){
      assert(apron.every(([x,,z])=>Math.abs(x-874)<3.7&&Math.abs(z-272.5)<3.1))
      assert(apron.some(([x,y,z])=>Math.abs(y-elevation(x,z)-.032)<.00001))
      assert(height(apron)>5.8&&height(apron)<6.2)
    }else assert.equal(apron.length,0)
  }
})

test('A 25 cm sweep over every triangle leaves sidewalks, props, towers and event gates clear',()=>{
  for(const [cx,cz] of expected){
    const c=chunks[chunkIndex(cx,cz)],{index,attributes:{position:p}}=paint(c)
    const v=n=>[p.getX(n),p.getY(n),p.getZ(n)]
    const solids=obstacles.filter(o=>!o.copperStem&&Math.abs(wrap(o.x-cx))<100+o.w/2&&Math.abs(wrap(o.z-cz))<100+o.d/2)
    const props=sites.filter(o=>Math.abs(wrap(o.x-cx))<80&&Math.abs(wrap(o.z-cz))<80)
    for(let i=0;i<index.count;i+=3){
      const [a,b,d]=[v(index.getX(i)),v(index.getX(i+1)),v(index.getX(i+2))]
      const edge=(q,r)=>Math.hypot(...q.map((v,k)=>v-r[k]))
      const n=Math.max(1,Math.ceil(Math.max(edge(a,b),edge(a,d),edge(b,d))/.25))
      for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
        const x=a[0]+((b[0]-a[0])*j+(d[0]-a[0])*k)/n
        const z=a[2]+((b[2]-a[2])*j+(d[2]-a[2])*k)/n
        assert(Math.abs(x-cx)<block/2&&Math.abs(z-cz)<block/2)
        assert(street(x,z)>28)
        assert(solids.every(o=>Math.hypot(Math.max(0,Math.abs(wrap(x-o.x))-o.w/2),Math.max(0,Math.abs(wrap(z-o.z))-o.d/2))>11))
        assert(props.every(o=>Math.hypot(wrap(x-o.x),wrap(z-o.z))-(o.radius??o.w)>5))
        assert(gates.every(g=>Math.hypot(wrap(x-g.x),wrap(z-g.z))>g.width*.5+3))
      }
    }
  }
})
