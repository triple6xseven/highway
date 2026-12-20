import assert from 'node:assert/strict'
import test from 'node:test'
import {profiles} from '../src/physics/profiles.js'
import {makePowertrain,voiceFor} from '../src/powertrain-sound.js'

function capture(){
  const tones=[],hisses=[]
  const param=()=>({values:[],setValueAtTime(){},exponentialRampToValueAtTime(){}})
  const source=list=>{
    const row={pitch:param(),volume:param(),detune:param(),node:{setPeriodicWave(w){this.wave=w}}}
    list.push(row)
    return row
  }
  const clock={createPeriodicWave:(real,imag)=>[...real,...imag]}
  const powertrain=makePowertrain(clock,{},{
    tone:()=>source(tones),hiss:()=>source(hisses),filter:()=>({frequency:param()}),
    follow:(p,level)=>p.values.push(level),envelope:(p,_,level)=>p.values.push(level)
  })
  return {powertrain,tones,hisses}
}

function drive(graph,variant){
  const {idle,redline}=profiles[variant]
  const car={variant,gear:2,boost:0,v:0,brake:0,rpm:idle,dynamics:{turbo:1}}
  graph.powertrain.play(car,.05)
  for(let i=1;i<=9;i++){
    car.boost=.94
    car.rpm=idle+(redline-idle)*(.2+i*.075)
    car.v=16+i
    graph.powertrain.play(car,i*.1+.05)
  }
  car.boost=.04
  graph.powertrain.play(car,1.15)
}

test('RAMANCHIK uses an independent naturally aspirated fleet voice with no extra nodes',()=>{
  const taxi=profiles.findIndex(p=>p.name==='RAMANCHIK'),kaido=profiles.findIndex(p=>p.name==='Kaido')
  assert.equal(taxi,32)
  assert.equal(profiles[taxi].turbo,0)
  assert.equal(voiceFor(taxi),'Fleet straight-six')
  assert.deepEqual([0,1,2].map(n=>voiceFor(profiles.length+n)),['Bike four','Turboshaft','Aerobatic six'])
  const fleet=capture(),turbo=capture()
  drive(fleet,taxi)
  drive(turbo,kaido)
  assert.equal(fleet.tones.length,turbo.tones.length)
  assert.equal(fleet.hisses.length,turbo.hisses.length)
  assert.notDeepEqual(fleet.powertrain.engine.node.wave,turbo.powertrain.engine.node.wave)
  assert.notDeepEqual(fleet.powertrain.inlet.node.wave,turbo.powertrain.inlet.node.wave)
  // The graph uses the third tone for whine and the second noise source
  // for the wastegate. A substantial fake ECU boost must not wake either.
  assert.ok(fleet.tones[2].volume.values.every(v=>v===0))
  assert.equal(fleet.hisses[1].volume.values.length,0)
  assert.ok(turbo.tones[2].volume.values.some(v=>v>0))
  assert.ok(turbo.hisses[1].volume.values.some(v=>v>0))
  const exhaust=fleet.powertrain.engine.volume.values
  assert.ok(Math.max(...exhaust)>2*exhaust[0],'collector opens audibly from idle to acceleration')
  const lift=fleet.hisses[3].volume.values
  assert.ok(lift.length&&lift.every(v=>v>0&&v<.09),'lift keeps a restrained collector transient')
})
