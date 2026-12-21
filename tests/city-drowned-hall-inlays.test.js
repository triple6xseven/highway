import assert from 'node:assert/strict'
import test from 'node:test'
import {elevation,street} from '../src/city/atlas.js'
import {insideSolid,obstacles} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {paintDrownedPierInlays} from '../src/city/drowned-hall-inlays.js'
import {floorAt} from '../src/city/drive.js'
import {drownedHall} from '../src/city/monuments.js'

const piers=obstacles.filter(b=>b.kind==='pier')
const packed=g=>g.index.array.byteLength+g.attributes.position.array.byteLength+g.attributes.tint.array.byteLength

test('drowned halls replace six heavy repeated trims in the existing tile batch',()=>{
  assert.equal(piers.length,6)
  const stages=[]
  for(const pier of piers){
    const writer=new TileWriter();drownedHall(writer,pier)
    const g=writer.finish(),t=g.attributes.tint
    // Prior pier body + repeated trims used 192 triangles/5184 bytes each.
    assert(g.index.count/3<=138&&packed(g)<5184)
    stages.push(g.index.count/3)
    const plate=new TileWriter();paintDrownedPierInlays(plate,pier)
    const h=plate.finish(),p=h.attributes.position,used=new Set(h.index.array)
    h.computeBoundingBox()
    const eps=.047,halfW=pier.w*.5,halfD=pier.d*.5
    const facing=Math.sign(Math.sign(pier.x)*120-pier.x)
    const caps=new Set()
    for(const i of used){
      const x=p.getX(i)-pier.x,y=p.getY(i),z=p.getZ(i)-pier.z
      const xEdge=x*facing-halfW,zEdge=Math.abs(z)-halfD
      assert(y>pier.y&&y<pier.top)
      assert(xEdge>0&&xEdge<eps&&Math.abs(z)<halfD||zEdge>0&&zEdge<eps&&Math.abs(x)<halfW,
        'the art is flush to an existing solid, not a new sign or obstacle')
      if(zEdge>0)caps.add(Math.sign(z))
    }
    assert.equal(caps.size,2,'legible from both travel directions')
    for(const i of g.index.array)assert.ok([2,4].includes(t.getW(i)),'no extra material or animated sign mode')
    assert.ok(h.index.count>240&&h.boundingBox.max.y-h.boundingBox.min.y>7,'broad colored detail survives chase framing')
  }
  assert.deepEqual(stages,[128,128,136,136,136,136],'the halls have distinct repeatable wall patterns')
})

test('both sides of all three underwater halls keep clear approach and underpass lanes',()=>{
  for(const z of [-900,-780,1020]){
    const x=z===-900?-120:120
    for(const side of [-1,1]){
      const z0=z+side*54,y0=elevation(x,z0)+2.5
      for(const pier of piers.filter(b=>b.z===z)){
        const ty=pier.y+8+(pier.top-pier.y-8)*.49,tz=z+side*(pier.d*.5+.036)
        for(let i=1;i<40;i++){
          const f=i/40,X=x+(pier.x-x)*f,Z=z0+(tz-z0)*f,Y=y0+(ty-y0)*f
          assert.ok(Y>elevation(X,Z)&&!insideSolid(X,Y,Z),'unobstructed driver-level ray to the face')
        }
      }
    }
    for(const dx of [-5,0,5])for(let dz=-37;dz<=37;dz++){
      const X=x+dx,Z=z+dz,y=elevation(X,Z),g=floorAt(X,Z,y+.37)
      assert(street(X,Z)<=5&&!g.ramp&&!g.structure&&!insideSolid(X,y+.67,Z,1.3),'clear lane and unchanged ground')
    }
  }
})
