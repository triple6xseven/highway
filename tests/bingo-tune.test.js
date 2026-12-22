import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {bingoId} from '../src/collection.js'
import {getSetup,selectPreset} from '../src/physics/profiles.js'
import {measureCar,measureSetup} from '../src/physics/bench.js'
import {carAt,recordCarTitle,validCar} from '../src/city/record-identity.js'
import {City} from '../src/city/drive.js'
import {stepSeconds as dt} from '../src/physics/version.js'

test('Bingo retains its saved slot, pre-rename HWG1 key and exact legacy mechanics on request',()=>{
  assert.equal(bingoId,28)
  assert.equal(getSetup(bingoId).name,'Bingo')
  assert.equal(carAt(bingoId),'Skyfin')
  assert(validCar(carAt(bingoId)))
  assert.equal(recordCarTitle(carAt(bingoId)),'Bingo')
  const legacy=getSetup(bingoId,null,true)
  const digest=createHash('sha256').update(JSON.stringify(legacy)).digest('hex')
  assert.equal(digest,'f2ba4b3bcb4d91631cdae8f08184a9a4e07e2876121ceaf2bf002d9c9a0e020c')
  assert.deepEqual(getSetup(12,null,true),getSetup(12))
  assert.equal(getSetup(bingoId,selectPreset(null,'drift'),true).torque,520)
})

test('Street has broad boost while the Highway final drive can still pull sixth',()=>{
  const stock=measureCar(bingoId)
  assert.deepEqual(measureSetup(getSetup(bingoId,null,false,false,false,true)),{name:'Bingo',secondsTo100:4.12,peakKmh:298,stopMetres:36.3})
  assert.deepEqual(stock,{name:'Bingo',secondsTo100:3.83,peakKmh:298,stopMetres:36.3})
  const highway=measureCar(bingoId,selectPreset(null,'highway'))
  assert(highway.peakKmh>stock.peakKmh)
  const drift=measureCar(bingoId,selectPreset(null,'drift'))
  assert(drift.peakKmh>270 && drift.secondsTo100<4.5)
})

// A real City schoolyard entry with digital turn-in, a brief brake flick,
// power through the angle, a measured catch, then no steering correction.
// Start under the car's own power, not by manufacturing sideways velocity.
test('Bingo holds and catches a mirrored dry City slide in Sport and Pro without a spin',()=>{
  for(const handling of ['sport','pro'])for(const sign of [-1,1]){
    const game=new City(8274,bingoId,handling),p=game.player
    assert(game.travel('drift',0,{x:-480,z:220,azimuth:0}))
    let ticks=0,peak=0,useful=0
    while(p.v<19 && ticks++<400)game.step(dt,{throttle:1})
    assert(ticks<335 && p.v>=19)
    for(let i=0;i<420;i++){
      const t=i*dt
      const turn=handling==='sport'?.4:.68, catchAt=handling==='sport'?1:1.6
      const steer=sign*(t<turn?1:t<catchAt?.45:t<2.25?-.26:0)
      game.step(dt,{steer,throttle:t<turn?.62:t<catchAt?.72:t<2.25?.37:.42,
        handbrake:Number(t>.18 && t<(handling==='sport'?.33:.42))})
      const deg=Math.abs(p.slip)*180/Math.PI
      peak=Math.max(peak,deg)
      if(t<2.25 && deg>=9 && deg<=43)useful++
    }
    assert(peak>32 && peak<48)
    assert(useful*dt>.95)
    assert.equal(game.hits,0)
    assert(Math.abs(p.slip)<.025 && p.v*3.6>78)
  }
})
