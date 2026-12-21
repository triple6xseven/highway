import assert from 'node:assert/strict'
import test from 'node:test'
import {angle,clamp,elevation,street,wrap} from '../src/city/atlas.js'
import {insideSolid} from '../src/city/blocks.js'
import {City,floorAt} from '../src/city/drive.js'
import {Exploration} from '../src/city/exploration.js'
import {fieldSites} from '../src/city/offroad-discovery.js'
import {fieldNoteStreetEntry,planScenicStreetRoute,ScenicStreetGuide} from '../src/city/scenic-route.js'
import {stepSeconds as dt} from '../src/physics/version.js'

const samples=[
  {id:'dawn-dial',spot:'drift',start:[-480,30],lane:[-480,79.6],park:[-483.25,79.6]},
  {id:'tape-bandstand',spot:'long',start:[21,720],lane:[67.5,720],park:[67.5,723.25]},
  {id:'relay-commons',spot:'relay-yard',start:[510,-600],lane:[548,-600],park:[548,-603.25]}
]
const distance=(a,b)=>Math.hypot(wrap(a.x-b.x),wrap(a.z-b.z))
const mix=(a,b,t)=>a.map((p,i)=>p+(b[i]-p)*t)

test('all three field-note guides end on public asphalt, outside the actual discovery area',()=>{
  assert.equal(fieldNoteStreetEntry({id:'copper',fieldNote:true}),null)
  assert.equal(fieldNoteStreetEntry({id:'__proto__',fieldNote:true}),null)
  assert.equal(fieldNoteStreetEntry({id:'dawn-dial'}),null)
  assert.equal(fieldNoteStreetEntry(),null)
  for(const sample of samples){
    const site=fieldSites.find(s=>s.id===sample.id),entry=fieldNoteStreetEntry(site),{x,z}=entry
    assert.deepEqual([x,z],sample.park)
    assert(Object.isFrozen(entry))
    assert(street(x,z)<=3.25)
    assert(distance(entry,site)>10,'even the five-metre guide arrival cannot overlap the 4.5 m note area')
    const behind={x:x-Math.sin(entry.azimuth)*6,z:z+Math.cos(entry.azimuth)*6}
    for(const from of [sample.start,[-360,0],[360,360],[-600,720],[720,-720]]){
      const route=planScenicStreetRoute({x:from[0],z:from[1]},entry)
      assert.deepEqual(route[0],from)
      assert.deepEqual(route.at(-1),sample.park)
      for(let i=1;i<route.length;i++){
        const [x,z]=route[i-1],[X,Z]=route[i],dx=wrap(X-x),dz=wrap(Z-z)
        const meters=Math.ceil(Math.hypot(dx,dz))
        for(let j=0;j<=meters;j++){
          const px=wrap(x+dx*j/meters),pz=wrap(z+dz*j/meters),y=elevation(px,pz),g=floorAt(px,pz,y+.34)
          assert(street(px,pz)<=8.51&&!g.ramp&&!g.structure&&!insideSolid(px,y+.67,pz,1.3),'only actual clear paved lanes')
        }
      }
    }
    const guide=new ScenicStreetGuide(site,[sample.park],0)
    assert.equal(guide.instruction,'Roadside approach')
    assert.equal(guide.update(behind,0),'following','does not finish at a Vista’s wider eleven-metre threshold')
    assert.equal(guide.update({...entry,altitude:elevation(x,z)+3},0),'following','not an arrival over the road')
    assert.equal(guide.update(entry,0),'following','unknown ground altitude does not imply arrival')
    assert.equal(guide.update({...entry,airborne:true},0),'following')
    assert.equal(guide.update({...entry,altitude:elevation(x,z)},1),'cancelled')
    assert.equal(guide.update({...entry,altitude:elevation(x,z)},0),'arrived')
  }
})

for(const sample of samples)test('a stock City car follows the road guide and manually finds '+sample.id+', with no hit, warp or auto-credit',()=>{
  const game=new City(1,0,'sport'),p=game.player,site=fieldSites.find(s=>s.id===sample.id)
  const book=new Exploration().load({getItem(){return null},setItem(){}},[])
  const [x,z]=sample.start,[X,Z]=sample.lane
  assert(game.travel(sample.spot,0,{x,z,altitude:elevation(x,z),azimuth:Math.atan2(X-x,z-Z)}))
  game.exploration=book.follow(game)
  const warps=game.warps,entry=fieldNoteStreetEntry(site),route=planScenicStreetRoute(p,entry)
  assert.deepEqual(route,[sample.start,sample.lane,sample.park])
  const guide=new ScenicStreetGuide(site,route,warps)
  assert.equal(guide.instruction,'Roadside approach','the off-street driveway is not called a City junction')
  const path=[]
  const remaining=([x,z])=>Math.hypot(x-p.x,z-p.z)
  const d=Math.hypot(X-x,Z-z),pre=mix(sample.start,sample.lane,1-7/d)
  for(let i=0;i<Math.floor(d-7);i++)path.push([...mix(sample.start,pre,i/(d-7)),i<d-19?7:4.7])
  // Drive a normal rounded corner, continuing off road only after the guide
  // has handed back control. The map line never depicts this manual part.
  const dir=[Math.sin(entry.azimuth),-Math.cos(entry.azimuth)]
  const turnOut=sample.lane.map((at,i)=>at+dir[i]*7)
  for(let i=0;i<=16;i++){
    const t=i/16
    path.push([...mix(mix(pre,sample.lane,t),mix(sample.lane,turnOut,t),t),4.3])
  }
  const depth=distance(site,{x:X,z:Z})
  for(let d=8;d<depth;d++)path.push([X+dir[0]*d,Z+dir[1]*d,d<depth-4?3.5:2])
  path.push([X+dir[0]*depth,Z+dir[1]*depth,0])
  let i=0,arrivedAt=null
  for(let n=0;n<Math.ceil(38/dt)&&!book.notes.found.has(site.id);n++){
    while(i<path.length-1&&remaining(path[i+1])<remaining(path[i]))i++
    let forward=i
    while(forward<path.length-1&&remaining(path[forward])<1.85+p.v*.2)forward++
    const [x,z,v]=path[forward],steer=clamp(angle(Math.atan2(x-p.x,p.z-z)-p.azimuth)*1.8,-1,1)
    game.step(dt,{throttle:clamp((v-p.v)*.25,0,.7),brake:clamp((p.v-v-.2)*.44,0,1),steer})
    assert.deepEqual([game.hits,game.streets.total,game.warps],[0,0,warps])
    if(!arrivedAt){
      const outcome=guide.update(p,warps)
      assert(['following','arrived'].includes(outcome))
      assert.equal(book.notes.found.has(site.id),false)
      if(outcome==='arrived'){
        assert(street(p.x,p.z)<=8.5&&distance(p,site)>4.5)
        arrivedAt=game.time
      }
    }
  }
  assert(arrivedAt&&game.time-arrivedAt>.75,'road guidance finished before the separate slow pull-in')
  assert.equal(game.exploration.field.take(),site)
  assert(distance(p,site)<4.5&&p.v<5.5)
})
