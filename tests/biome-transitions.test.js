import test from 'node:test'
import assert from 'node:assert/strict'
import {TileWriter} from '../src/city/blocks-view.js'
import {chunks,chunkIndex} from '../src/city/blocks.js'
import {paintBiomeTransitions} from '../src/city/biome-transitions.js'
import {cityPockets,pocketWeight} from '../src/city/pockets.js'
import {elevation,quarter,street} from '../src/city/atlas.js'
import {sites} from '../src/city/street-plan.js'

const authored=new Map([
  [chunkIndex(780,-1020),'windglass'],[chunkIndex(900,300),'copper'],[chunkIndex(660,540),'moonchalk']
])
const overlaps=(l,r,n,s,x,z,w,d)=>x+w>=l&&x-w<=r&&z+d>=n&&z-d<=s

test('Only three compact gradual fringe sites use the existing matte batch, inside the true ellipse',()=>{
  let faces=0,bytes=0
  for(let i=0;i<chunks.length;i++){
    const c=chunks[i],id=authored.get(i),m=id?new TileWriter():{}
    m.glow=()=>assert.fail('fringe needs no points')
    m.brush=()=>assert.fail('fringe needs no map stamp')
    const painted=paintBiomeTransitions(m,c)
    assert.equal(painted,!!id)
    if(!painted)continue
    const biome=cityPockets.find(b=>b.id===id)
    const {index,attributes:{position:p,tint}}=m.finish()
    faces+=index.count/3
    bytes+=index.array.byteLength+p.array.byteLength+tint.array.byteLength
    for(let j=0;j<index.count;j+=3){
      const ids=[0,1,2].map(k=>index.getX(j+k))
      const [xs,ys,zs]=['X','Y','Z'].map(k=>ids.map(n=>p['get'+k](n)))
      const [l,r,n,s]=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
      const closeSites=sites.filter(({x,z})=>Math.abs(x-c.x)<69&&Math.abs(z-c.z)<69)
      for(const {x,z,w,d} of c.nearby)
        assert.ok(!overlaps(l,r,n,s,x,z,w*.5,d*.5),'no existing solid projects through any decoration')
      for(const {x,z,w,d,radius=Math.hypot(w,d)} of closeSites)
        assert.ok(!overlaps(l,r,n,s,x,z,radius,radius),'no existing street prop projects through any decoration')
      for(let k=0;k<3;k++){
        const X=xs[k],Y=ys[k],Z=zs[k],w=pocketWeight(X,Z,biome)
        assert.ok(w>.04&&w<.49,'neither box-shaped borders nor high-strength biome interiors')
        assert.ok(street(X,Z)>16.7&&quarter(X,Z)===-1)
        assert.ok(Math.abs(X-c.x)<60&&Math.abs(Z-c.z)<60)
        const height=Y-elevation(X,Z)
        assert.ok(height>=-.04&&height<=1.2)
        assert.equal(tint.getW(ids[k]),0)
      }
    }
  }
  assert.ok(faces>0&&faces<=156)
  assert.ok(bytes<6100)
})

test('All three sites shrink and lose saturation toward the outside of their own mask',()=>{
  for(const [i,id] of authored){
    const layers=[]
    paintBiomeTransitions({quad(...data){layers.push(data)}},chunks[i])
    const [inner,outer]=[layers.slice(0,4),layers.slice(-4)]
    const vertexHeight=quads=>Math.max(...quads.flatMap(q=>q.slice(0,4).map(([x,y,z])=>y-elevation(x,z))))
    const range=quads=>Math.max(...quads.flatMap(q=>q.slice(0,4).map(([x,,z])=>pocketWeight(x,z,cityPockets.find(b=>b.id===id)))))
    const rgbDist=(a,b)=>[16,8,0].reduce((d,s)=>d+Math.abs(((a>>s)&255)-((b>>s)&255)),0)
    assert.ok(vertexHeight(inner)>2*vertexHeight(outer))
    assert.ok(range(inner)>2*range(outer))
    const [a,b]=inner.map(q=>q[4]),[c,d]=outer.map(q=>q[4])
    assert.ok(rgbDist(a,b)>2*rgbDist(c,d),'faces approach the muted shared edge color')
  }
})
