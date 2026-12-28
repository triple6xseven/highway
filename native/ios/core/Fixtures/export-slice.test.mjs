import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {withOracle,generate,serialize,sourceRevision,provenanceText} from './export-slice.mjs'

const asset=await readFile(new URL('Slice.json',import.meta.url),'utf8')
const provenance=await readFile(new URL('provenance.json',import.meta.url),'utf8')
const slice=JSON.parse(asset),meta=JSON.parse(provenance)
const hash=v=>createHash('sha256').update(v).digest('hex')
const near=(a,b,tol,label)=>assert(Math.abs(a-b)<=tol,`${label}: ${a} vs ${b}`)
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v))

test('semantics, committed bytes and two independently generated fixture runs agree',async()=>{
  assert.equal(serialize(slice),asset)
  assert.equal(hash(asset),meta.sha256)
  assert.equal(Buffer.byteLength(asset),meta.bytes)
  await withOracle(o=>{
    for(let n=0;n<2;n++){
      const produced=generate(o)
      assert.equal(hash(produced.bytes),meta.sha256)
      assert.equal(provenanceText(produced.provenance),provenance)
    }
  })
})

test('all route knots and the full independent road match source; interpolation error stays bounded',async t=>{
  await withOracle(o=>{
    const route=slice.route,course=o.tougeCourse(1,0),sampler=o.mountainSampler(0)
    assert.equal(slice.sourceRevision,sourceRevision)
    assert.equal(slice.schemaVersion,1)
    assert.deepEqual([route.id,route.name,route.index,route.layout,route.direction,route.length,route.halfWidth],
      ['canyon','Midnight Touge',0,1,1,course.length,course.halfWidth])
    assert.equal(route.samples.length,1201)
    assert.equal(route.samples.at(-1).s,2400)
    let worst=0
    for(const [i,row] of route.samples.entries()){
      assert.equal(row.s,i*2)
      const actual=sampler.point(row.s,0,{})
      for(const field of ['x','y','z'])near(row[field],actual[field],.000000501,'route '+field)
      near(row.heading,sampler.heading(row.s),.000000501,'route heading')
      near(row.bank,sampler.bank(row.s),.000000501,'route bank')
      if(i===route.samples.length-1)continue
      const next=route.samples[i+1]
      // Compare centre and both road edges, not just exported endpoint rows.
      for(const alpha of [.25,.5,.75])for(const offset of [-route.halfWidth,0,route.halfWidth]){
        const station=row.s+2*alpha
        const truth=sampler.point(station,offset,{})
        const at=(edge,axis)=>edge[axis]+offset*({x:Math.cos(edge.heading),y:Math.tan(edge.bank),z:Math.sin(edge.heading)})[axis]
        const d=['x','y','z'].map(axis=>(1-alpha)*at(row,axis)+alpha*at(next,axis)-truth[axis])
        worst=Math.max(worst,Math.hypot(...d))
      }
    }
    t.diagnostic('Max centre/edge interpolation error across 10,800 intermediate probes: '+worst.toFixed(7)+' m')
    assert(worst<.04,'Unexpected road interpolation error: '+worst)
    const car=o.profiles[1]
    assert.deepEqual(slice.vehicle,{id:1,name:car.name,wheelbase:car.wheelbase,track:car.track,mass:car.mass})
    assert.equal(car.name,'Kaido')
  })
})

test('unmodified original reference driver produces the recorded placement and yaw every fourth tick',async t=>{
  await withOracle(async o=>{
    const done=Symbol('selected drive sampled'),original=o.Drift.prototype.step,course=o.tougeCourse(1,0)
    let tick=0,poses=0
    function verify(p,i){
      const f=slice.frames[i],pt=course.point(p.s,p.x,{})
      assert(f,'missing pose')
      near(f.t,i/30,5.01e-7,'sample time')
      near(f.s,p.s,5.01e-7,'station')
      near(f.x,pt.x,5.01e-7,'world x')
      near(f.y,pt.y+p.airY,5.01e-7,'world y')
      near(f.z,pt.z,5.01e-7,'world z')
      near(angle(f.yaw-course.heading(p.s)-p.yaw),0,5.01e-7,'world heading')
      near(f.speed,Math.hypot(p.v,p.vx),5.01e-7,'speed')
      poses++
    }
    o.Drift.prototype.step=function(dt,input){
      if(this.course.index!==0||this.course.direction!==1)return original.call(this,dt,input)
      if(!tick)verify(this.player,0)
      assert.equal(dt,1/120)
      const value=original.call(this,dt,input)
      tick++
      if(!(tick%4))verify(this.player,tick/4)
      if(tick===5400){assert.equal(this.hits,0);throw done}
      return value
    }
    try{
      // The untouched source script starts two uphill drives before this
      // downhill one. It runs in its own immutable temp tree. Stop before
      // its end-of-fleet command can write any generated practice packs.
      await assert.rejects(o.runReference(),e=>e===done)
    }finally{o.Drift.prototype.step=original}
    assert.equal(poses,slice.frames.length)
    assert.equal(poses,1351)
    for(let i=1;i<poses;i++){
      assert(slice.frames[i].t>slice.frames[i-1].t)
      assert(slice.frames[i].s>=slice.frames[i-1].s)
    }
    assert.equal(slice.frames.at(-1).t,45)
    assert(slice.frames.at(-1).s<course.length,'Slice claimed finish')
    t.diagnostic('Original standalone reference: '+tick+' simulation ticks / '+poses+' matching native payload poses.')
  })
})

test('a different vehicle, mirrored route or modified fixture is not mistaken for the shipped slice',async()=>{
  await withOracle(o=>{
    assert.notEqual(o.profiles[0].mass,slice.vehicle.mass)
    assert.notEqual(o.mountainSampler(1).point(1140,0,{}).x,slice.route.samples[570].x)
    const mid=slice.frames[675]
    assert(Math.abs(mid.yaw)>.2)
    assert(Math.abs(angle(mid.yaw-(-mid.yaw)))>.2,'Yaw sign must matter to this fixture')
    const corrupted=structuredClone(slice)
    corrupted.frames[675].yaw=-mid.yaw
    assert.notEqual(hash(serialize(corrupted)),meta.sha256)
  })
})
