import test from 'node:test'
import assert from 'node:assert/strict'
import {elevation,roofLane,street} from '../src/city/atlas.js'
import {chunks,chunkIndex,insideSolid} from '../src/city/blocks.js'
import {contactsAt} from '../src/city/street-plan.js'
import {streetscape} from '../src/city/monuments.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {glasslineNorthBypass} from '../src/city/glassline-roads.js'
import {paintSkyglassWayfinding,skyglassSigns} from '../src/city/skyglass-wayfinding.js'

const road=roofLane,turn=glasslineNorthBypass.bypassZ
test('Roof Runner warns southbound traffic of the solid rear before the last open cross street',()=>{
  const tile=chunks[chunkIndex(road+20,turn-40)],boxes=[]
  paintSkyglassWayfinding({box:(...args)=>boxes.push(args),quad:()=>{}},tile)
  assert.equal(boxes.length,3,'Expected one early warning board in the approach tile')
  const [x,y,z]=boxes[2]
  assert(road<x&&x<glasslineNorthBypass.eastX&&turn-z>=32)
  assert(insideSolid(road,elevation(road,-243)+1,-243),'The original rear wall is intact')
  const writer=new TileWriter()
  paintSkyglassWayfinding(writer,tile)
  const g=writer.finish(),p=g.attributes.position
  assert(g.index.count>150&&g.index.count<=600,'Static opaque tile; at most 200 added triangles')
  const arrow=[]
  for(let i=0;i<p.count;i++){
    const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
    assert(street(X,Z)>12,'The panel never overhangs a drive lane')
    assert(Math.abs(X-tile.x)<60&&Math.abs(Z-tile.z)<60,'Exactly one tile owns the whole board')
    if(X>x+2.9&&Math.abs(Z-z+.128)<.002&&Y-y>1.68&&Y-y<3.00)arrow.push([X,Y,Z])
  }
  assert(arrow.some(([X,Y])=>Math.abs(X-x-5.02)<.002&&Math.abs(Y-elevation(x,z)-4.63)<.002),
    'The actual arrow faces arriving drivers and points toward the open east avenue')
  // Artwork-only overpass supports have no entry in the physics solids.
  // Read their box faces from the same streetscape pass as the renderer.
  const scenery=[]
  for(const z of [-450,-390]){
    const c=chunks[chunkIndex(road+18,z)]
    streetscape({box:(...box)=>scenery.push(box),quad:()=>{},tri:()=>{},glow:()=>{},brush:()=>{}},c)
  }
  function visibleFrom(x0,z0,eye,points,allowProps=false){
    const y0=elevation(x0,z0)+eye
    for(const [a,b,c] of points)for(let i=1;i<=88;i++){
      const t=i/88,X=x0+(a-x0)*t,Z=z0+(c-z0)*t,Y=y0+(b-y0)*t
      assert(!insideSolid(X,Y,Z,.06),'No building hides the sign face on this approach')
      if(!allowProps){
        assert(!contactsAt(X,Z).some(o=>Y>o.y&&Y<o.y+o.h&&Math.abs(o.x-X)<o.w&&Math.abs(o.z-Z)<o.d),'No tall prop hides the face')
        assert(!scenery.some(([x,y,z,w,h,d])=>Y>y&&Y<y+h&&Math.abs(x-X)<w*.5&&Math.abs(z-Z)<d*.5),'No rendered overpass post hides the face')
      }
    }
  }
  // Check the whole arrow, not just the mounting point. A nearby building
  // used to obscure its head from the actual southbound chase camera.
  for(const cameraZ of [-451.14,-436.14])visibleFrom(road-3.15,cameraZ,3.58,arrow)
  for(const distance of [16,26,42,60])for(const lane of [-7,-3.3,0,3.3,7]){
    const x0=road+lane,z0=z-distance
    visibleFrom(x0,z0,2.32,[[x,y+2.1,z-.128]],true)
    for(const eye of [2.32,3.58])visibleFrom(x0,z0,eye,arrow,true)
  }
})

test('Ground-mounted posts stop below the lettering on the old north/south approaches, too',()=>{
  for(const s of skyglassSigns){
    const boxes=[]
    paintSkyglassWayfinding({box:(...a)=>boxes.push(a),quad:()=>{}},chunks[chunkIndex(s.x,s.z)])
    const [[,bottom,,,height]]=boxes
    assert(bottom+height<elevation(s.x,s.z)+2.45,'The thicker post should not pierce the printed face')
  }
})
