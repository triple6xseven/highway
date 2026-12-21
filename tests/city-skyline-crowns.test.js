import test from 'node:test'
import assert from 'node:assert/strict'
import {chunks} from '../src/city/blocks.js'
import {region} from '../src/city/atlas.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {streetscape} from '../src/city/monuments.js'
import {paintSkylineCrown} from '../src/city/skyline-crowns.js'

const packed=g=>g.index.array.byteLength+g.attributes.position.array.byteLength+g.attributes.tint.array.byteLength
const points=g=>{
  const p=g.attributes.position
  return Array.from({length:p.count},(_,i)=>[p.getX(i),p.getY(i),p.getZ(i)])
}

test('six eastern streetscape accents become roof-bound radio dishes or paired glass sails',()=>{
  let dishes=0,lanterns=0
  for(const c of chunks){
    const zone=region(c.x,c.z),mesh=new TileWriter()
    if(!paintSkylineCrown(mesh,c,zone))continue
    const g=mesh.finish(),vertices=points(g)
    const b=c.solids.find(b=>b.kind==='tower'&&vertices.every(([x,y,z])=>
      Math.abs(x-b.x)<b.w*.5&&Math.abs(z-b.z)<b.d*.5&&y>=b.top-.0001))
    assert.ok(b,'every indexed vertex sits above one ordinary roof, never over a stunt or a street')
    assert.ok(vertices.some(([,y])=>Math.abs(y-b.top)<.0001),'physically anchored to the roof')
    const top=Math.max(...vertices.map(v=>v[1]))
    assert.ok(top-b.top>=14,'silhouette is legible above the existing parapet')

    let amber=0,glass=0,bars=0
    const probe={
      box:(x,y,z,w,h,d,col)=>{if(col===0xffc478)amber++;if(x===c.x&&z===c.z&&w===3&&h===.54)bars++},
      quad:(a,b,c,d,col)=>{if(col===0x83dedc)glass++},glow:()=>{},brush:()=>{}
    }
    streetscape(probe,c)
    assert.equal(bars,0,'replacement, not layered over the old horizon bars')
    if(zone===2){dishes++;assert.equal(amber,1)}
    else{assert.equal(zone,5);lanterns++;assert.equal(glass,2)}
    for(let i=0;i<g.index.count;i+=3){
      const [a,b,c]=[0,1,2].map(j=>vertices[g.index.getX(i+j)])
      const u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k])
      assert.ok(Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>.0001,'non-degenerate triangles')
    }
    // Previous accent emitted six opaque boxes at each of these addresses.
    assert.ok(g.index.count<=6*6*6)
    assert.ok(packed(g)<=1200,'previously 48 RGBA/XYZ vertices and 216 uint16 indices')
    assert.equal(paintSkylineCrown({}, {...c,solids:[]},zone),false)
    assert.equal(paintSkylineCrown({}, c,zone===2?5:2),false)
  }
  assert.equal(dishes,3)
  assert.equal(lanterns,3)
})
