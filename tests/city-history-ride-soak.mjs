import assert from 'node:assert/strict'
import {City} from '../src/city/drive.js'
import {ReplayTape} from '../src/replay/tape.js'
import {DriveRewind} from '../src/drive-rewind.js'
import {stepSeconds as dt} from '../src/physics/version.js'
import {setWeather} from '../src/conditions.js'

// Same City + tape + rewind owners throughout. Real fixed-step code, no
// browser, GL, network, device heat or claim about the complete game loop.
// node --expose-gc tests/city-history-ride-soak.mjs
const skies=['clear','rain','cycle','mist']
const locations=['glass','orchids','solar-court','ridge1','promenade','cinder','roofs','orbital']
const city=new City(912,1,'sport'),replay=new ReplayTape(),rewind=new DriveRewind()
const input={throttle:.85,brake:0,steer:0,nitro:false}
const cycleTicks=locations.length*30/dt,cycles=8
let ring=null,totalMetres=0,moving=0
const reports=[]
for(let cycle=0;cycle<cycles;cycle++){
  const started=performance.now()
  for(let i=0;i<cycleTicks;i++){
    const slot=Math.floor(i*dt/30)
    if(i%(30/dt)===0){
      assert.ok(city.travel(locations[slot]))
      if(slot===7)assert.ok(city.testRide(2))
      setWeather(city,skies[slot%skies.length])
    }
    input.steer=.2*Math.sin(i*dt*.61)
    input.nitro=i%1080<160
    city.step(dt,input);replay.tick(city,input);rewind.record(city)
    totalMetres+=Math.abs(city.player.v)*dt
    if(Math.abs(city.player.v)>2)moving++
  }
  assert.equal(replay.owner,city)
  assert.equal(replay.duration,30)
  assert.ok(replay.bytes>0&&replay.bytes<1024*1024)
  if(ring===null)ring=rewind.data
  assert.ok(ring&&rewind.data===ring,'same ride should keep the existing rewind ring')
  assert.ok(Number.isFinite(city.player.x)&&Number.isFinite(city.player.z))
  const elapsedMs=performance.now()-started
  global.gc?.()
  const {heapUsed,arrayBuffers}=process.memoryUsage()
  const report={simMinutes:Math.round(city.time/60),timeMs:Math.round(elapsedMs),heapUsed,arrayBuffers,
    replayBytes:replay.bytes,rewindBytes:rewind.data.byteLength,retainedHighlights:replay.highlights.length,
    damaged:city.streets.active.size,breaks:city.streets.total,travelledKm:+(totalMetres/1000).toFixed(2)}
  reports.push(report);console.log(JSON.stringify(report))
}
assert.equal(reports.at(-1).simMinutes,32)
assert.ok(moving>cycleTicks*cycles*.15,'not representative: insufficient ticks at speed')
for(const report of reports){
  assert.equal(report.rewindBytes,reports[0].rewindBytes)
  assert.equal(report.replayBytes,reports[0].replayBytes)
}
replay.clear();rewind.release()
assert.equal(replay.bytes,0)
assert.equal(rewind.data,null)
console.log(JSON.stringify({ticks:cycleTicks*cycles,movingPercent:Math.round(100*moving/(cycleTicks*cycles)),cleared:true}))
