import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,clamp,elevation} from '../src/city/atlas.js'
import {chunkIndex,chunks} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {City} from '../src/city/drive.js'
import {basilicaGalleryBypass,basilicaGalleryGap} from '../src/city/basilica-roads.js'
import {paintSkyglassWayfinding,skyglassSigns,skyglassCrossingSigns,glasslineNorthSigns} from '../src/city/skyglass-wayfinding.js'

const {westX,eastX,blockedZ,bypassZ,points}=basilicaGalleryBypass

test('the two Basilica bypass boards and supports are absent without removing separate signs or the map route',()=>{
  assert.deepEqual(points,[[360,360],[360,480],[600,480],[600,360]])
  assert.deepEqual(basilicaGalleryGap,{axis:'x',road:360,start:372,end:588})
  for(const x of [westX-18,eastX+18]){
    const tile=chunks[chunkIndex(x,blockedZ+18)],ops=[]
    paintSkyglassWayfinding({box(...a){ops.push(a)},quad(...a){ops.push(a)}},tile)
    assert.equal(ops.length,0,'No painted board, lettering, arrow or post')
  }
  const survivors=[...skyglassSigns,...skyglassCrossingSigns,...glasslineNorthSigns]
  const tiles=survivors.map(s=>chunkIndex(s.x,s.z))
  assert.equal(new Set(tiles).size,tiles.length)
  for(const i of tiles){
    const m=new TileWriter()
    paintSkyglassWayfinding(m,chunks[i])
    assert(m.finish().index.count>150,'Unrelated wayfinding stays legible')
  }
})

test('the mapped crossing fits both directions and requires no collision changes',()=>{
  for(const lane of [-6.6,-4.6,0,4.6,6.6])for(const dir of [-1,1]){
    const x=dir===1?westX-10:eastX+10,z=bypassZ+lane,heading=dir*Math.PI/2
    const game=new City(47427,0,'sport')
    assert(game.travel('keep',0,{x,z,azimuth:heading,altitude:elevation(x,z)}))
    for(let step=0;step<1800&&(game.player.x-x)*dir<260;step++){
      const p=game.player
      const steer=clamp(angle(heading-p.azimuth)*.8+(z-p.z)*dir*.025,-.18,.18)
      game.step(1/120,{throttle:1,steer})
      assert.equal(game.hits,0)
      assert.equal(game.streets.total,0)
    }
    assert((game.player.x-x)*dir>=260)
  }
})
