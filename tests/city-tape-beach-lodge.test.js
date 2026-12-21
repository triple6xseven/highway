import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {obstacles} from '../src/city/blocks.js'
import {paintTapeLodge} from '../src/city/tape-beach-lodge.js'
import {TileWriter} from '../src/city/blocks-view.js'

test('Sunset Flight looks onto one lodge facade; its original solid bounds stay intact',()=>{
  const mesh=new TileWriter(),matched=obstacles.filter(b=>paintTapeLodge(mesh,b))
  assert.equal(matched.length,1)
  const [b]=matched
  const g=mesh.finish()
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  assert.ok(Math.abs(min.x-b.x+b.w/2)<.0001&&Math.abs(max.x-b.x-b.w/2)<.0001)
  assert.ok(Math.abs(min.z-b.z+b.d/2)<.0001&&Math.abs(max.z-b.z-b.d/2)<.0001)
  assert.ok(Math.abs(min.y-b.y)<.0001&&Math.abs(max.y-b.top)<.0001)
  const tints=g.attributes.tint,verts=g.attributes.position
  for(let i=0;i<g.index.count;i++)assert.equal(tints.getW(g.index.getX(i)),0)
  assert(g.index.count<=150*3,'single low-detail opaque tile part')
  assert(g.index.array.byteLength+verts.array.byteLength+tints.array.byteLength<5600)

  // Look east from under the middle shade. Beyond the roof edge the
  // centre of this west frontage is the nearest solid on this sightline.
  const sight=new T.Ray(new T.Vector3(30,4,573.5),
    new T.Vector3(min.x-30,10-4,b.z-573.5).normalize())
  const box=new T.Box3(),hit=new T.Vector3()
  let nearest=null,distance=Infinity
  for(const s of obstacles){
    box.min.set(s.x-s.w/2,s.y,s.z-s.d/2)
    box.max.set(s.x+s.w/2,s.top,s.z+s.d/2)
    if(sight.intersectBox(box,hit)&&hit.distanceTo(sight.origin)<distance){
      distance=hit.distanceTo(sight.origin);nearest=s
    }
  }
  assert.equal(nearest,b)
  // Recesses start well above car height. At bonnet level the rendered
  // face agrees with the collision plane (no invented entrance).
  const art=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
  const ground=b.y+6
  function fromBeach(y){
    return new T.Raycaster(new T.Vector3(min.x-4,y,b.z),new T.Vector3(1,0,0))
      .intersectObject(art)[0].point.x
  }
  assert.ok(Math.abs(fromBeach(ground+.9)-min.x)<.001)
  assert.ok(Math.abs(fromBeach(ground+7.5)-min.x-.52)<.001,'glazing sits behind its actual masonry reveal')
  art.material.dispose();g.dispose()
})
