import test from 'node:test'
import assert from 'node:assert/strict'
import {angle,clamp,elevation,street} from '../src/city/atlas.js'
import {chunkIndex,chunks,insideSolid} from '../src/city/blocks.js'
import {TileWriter} from '../src/city/blocks-view.js'
import {City} from '../src/city/drive.js'
import {contactsAt} from '../src/city/street-plan.js'
import {basilicaGalleryBypass,basilicaGalleryGap} from '../src/city/basilica-roads.js'
import {paintSkyglassWayfinding,skyglassSigns,skyglassCrossingSigns,glasslineNorthSigns} from '../src/city/skyglass-wayfinding.js'

const {westX,eastX,blockedZ,bypassZ,points,signs}=basilicaGalleryBypass

test('the gallery signs point from both approaches to the nearer open Court crossing',()=>{
  assert.deepEqual(points,[[360,360],[360,480],[600,480],[600,360]])
  assert.deepEqual(basilicaGalleryGap,{axis:'x',road:360,start:372,end:588})
  const tiles=[...skyglassSigns,...skyglassCrossingSigns,...glasslineNorthSigns,...signs].map(s=>chunkIndex(s.x,s.z))
  assert.equal(new Set(tiles).size,tiles.length,'Each current wayfinding sign fits a separate tile')
  for(const [i,s] of signs.entries()){
    const junction=i===0?westX:eastX
    assert.equal(s.heading*s.turn,1,'From each approach point south')
    assert((junction-s.x)*s.heading>=18&&street(s.x,s.z)>15)
    assert.equal(s.note,'SOUTH 120M')
    const y=elevation(s.x,s.z)
    for(const distance of [25,40,58])for(const lane of [0,s.heading*3.3,s.heading*5.5]){
      const x0=s.x-s.heading*distance,z0=blockedZ+lane,y0=elevation(x0,z0)+2.32
      for(let q=1;q<25;q++){
        const w=q/25,x=x0+(s.x-s.heading*.128-x0)*w,z=z0+(s.z-z0)*w,Y=y0+(y+4.4-y0)*w
        assert(!insideSolid(x,Y,z),'Masonry should not obscure the approach')
        assert(!contactsAt(x,z).some(p=>Y>p.y&&Y<p.y+p.h&&Math.abs(p.x-x)<p.w&&Math.abs(p.z-z)<p.d),
          'A street lamp or prop should not obscure the approach')
      }
    }
    const m=new TileWriter(),tile=chunks[chunkIndex(s.x,s.z)]
    paintSkyglassWayfinding(m,tile)
    const g=m.finish(),p=g.attributes.position.array
    assert(g.index.count>150&&g.index.count<=600,'200-triangle baked sign budget')
    let arrow=false
    for(let i=0;i<p.length;i+=3){
      assert(street(p[i],p[i+2])>12,'Sign stays off the road')
      if(Math.abs(p[i]-(s.x-s.heading*.128))<.001&&Math.abs(p[i+2]-(s.z+5.02))<.001&&Math.abs(p[i+1]-y-4.63)<.001)arrow=true
    }
    assert(arrow,'The visible arrow points to the south regardless of approach')
  }
})

test('the advertised crossing fits both directions and requires no collision changes',()=>{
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
