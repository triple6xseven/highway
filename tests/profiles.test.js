import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PROFILE_VERSION, TUNING_VERSION, profiles, getSetup, tuningRanges, tuningPresets,
  validateTuning, selectPreset, tuneCustom
} from '../src/physics/profiles.js'

const preset = name => ({version:TUNING_VERSION, preset:name})
const roundTrip = data => JSON.parse(JSON.stringify(data))

test('registry order, units and immutable mechanical data agree across the complete fleet', () => {
  assert.ok(Number.isInteger(PROFILE_VERSION) && PROFILE_VERSION > 0)
  assert.deepEqual(profiles.map(car=>car.name), ["Veloce","Kaido","Riot","Orbit","Vesper","Aurelia","Ione","Solstice","Mistral","Nocturne","Xiphos","Sable","Koi","Caldera","Alcyon","Cassette","Seraph","Vela","Kestrel","Carmine","Parallax","Mist","Tsubaki","Dune","Nacre","Prism","Requiem","Sundial","Skyfin","Nightclaw","Emberjack","ZXC mobile","RAMANCHIK"])
  for (const [i,car] of profiles.entries()) {
    assert.equal(getSetup(i),car)
    assert.equal(car.drive, [3,6,8,11,14,18,21,24].includes(i) ? 'AWD' : 'RWD')
    assert.ok(car.drive==='AWD' ? car.driveFront>0 && car.driveFront<1 : car.driveFront===0)
    assert.ok(car.mass>1000 && car.frontWeight>.4 && car.frontWeight<.6)
    assert.ok(car.wheelbase>2 && car.wheelbase<3 && car.cgHeight<car.track/2)
    assert.ok(car.gears.length===6 && car.gears.every((g,j)=>g>0 && (!j || g<car.gears[j-1])))
    assert.equal(car.curve[0][0],car.idle)
    assert.equal(car.curve.at(-1)[0],car.redline)
    assert.equal(Math.max(...car.curve.map(([,t])=>t)),1)
    assert.ok(car.curve.every(([r,t],j)=>t>0 && (!j || r>car.curve[j-1][0])))
    for (const data of [profiles,car,car.gears,car.curve,...car.curve]) assert.ok(Object.isFrozen(data))
  }
  const [veloce,kaido,riot,orbit,vesper]=profiles
  assert.ok(veloce.frontWeight<vesper.frontWeight)
  assert.ok(kaido.lock>veloce.lock && kaido.inertia<riot.inertia)
  assert.ok(orbit.mass>veloce.mass && orbit.driveFront>0)
  const blown=profiles.find(car=>car.name==='Nightclaw')
  assert.equal(riot.torque,Math.max(...profiles.slice(0,27).map(car=>car.torque)))
  assert.equal(blown.torque,Math.max(...profiles.map(car=>car.torque)))
  assert.ok(blown.torque>riot.torque && blown.mass>riot.mass && blown.inertia>riot.inertia)
  assert.equal(vesper.grip,Math.max(...profiles.map(car=>car.grip)))
})

test('quoted peak hp matches an independent one-RPM sweep of each engine curve', () => {
  for (const car of profiles) {
    let hp=0
    for (let i=1;i<car.curve.length;i++) {
      const [a,u]=car.curve[i-1], [b,v]=car.curve[i]
      for (let rpm=a;rpm<=b;rpm++) {
        const torque=car.torque*(u+(v-u)*(rpm-a)/(b-a))
        hp=Math.max(hp,torque*rpm/7120.91)
      }
    }
    assert.equal(car.hp,Math.round(hp))
  }
})

test('presets apply relative offsets to the chosen car without changing its engine', () => {
  for (const [i,stock] of profiles.entries()) {
    assert.equal(getSetup(i,preset('street')),stock)
    const drift=getSetup(i,preset('drift')), grip=getSetup(i,preset('grip')), highway=getSetup(i,preset('highway'))
    assert.ok(drift.lock>stock.lock && drift.diff>stock.diff && drift.balance>stock.balance)
    assert.ok(grip.stiffness>stock.stiffness && grip.diff<stock.diff)
    assert.ok(highway.finalDrive<stock.finalDrive && highway.balance<stock.balance)
    for (const applied of [drift,grip,highway]) {
      assert.equal(applied.mass,stock.mass)
      assert.equal(applied.curve,stock.curve)
      assert.equal(applied.torque,stock.torque)
      assert.equal(applied.hp,stock.hp)
      assert.ok(Object.isFrozen(applied))
    }
  }
})

test('custom changes persist independently through preset switches and saved JSON', () => {
  const saved = [tuneCustom(preset('street'),{brakeBias:-4}),preset('highway')]
  const original = roundTrip(saved)
  const drift = selectPreset(saved[0],'drift')
  saved[0]=selectPreset(roundTrip(drift),'custom')
  assert.deepEqual(saved,original)
  assert.equal(getSetup(0,saved[0]).brakeBias,profiles[0].brakeBias-.04)
  assert.deepEqual(getSetup(1,selectPreset(saved[1],'custom')),getSetup(1,saved[1]))
  const seeded=tuneCustom(saved[1],{lock:4})
  assert.equal(seeded.custom.finalDrive,tuningPresets.highway.finalDrive)
  assert.equal(seeded.custom.lock,4)
  assert.equal(saved[1].custom,undefined)
  const loaded=roundTrip(saved[0]), checked=validateTuning(loaded)
  loaded.custom.diff=20
  assert.equal(checked.custom.diff,0)
  assert.ok(Object.isFrozen(checked.custom))
})

test('the full tuning envelope stays physically valid on every car', () => {
  for (const sign of [-1,1]) {
    const changes=Object.fromEntries(Object.entries(tuningRanges).map(([k,v])=>[k,v*sign]))
    const tuning=tuneCustom(null,changes)
    assert.ok(tuning)
    for (const [i,base] of profiles.entries()) {
      const applied=getSetup(i,tuning)
      for (const key of Object.keys(changes)) assert.equal(Math.sign(applied[key]-base[key]),sign)
      assert.ok(applied.lock>0 && applied.lock<Math.PI/3 && applied.stiffness>0 && applied.finalDrive>0)
      for(const field of ['diff','brakeBias','damping'])assert.ok(applied[field]>0 && applied[field]<1)
    }
  }
})

test('unknown versions, forged profiles, malformed offsets and unknown keys never override config', () => {
  const valid=selectPreset(null,'custom')
  for (const candidate of [
    null,undefined,'drift',{},[],{...valid,version:TUNING_VERSION+1},
    {preset:'street'},preset('custom'),preset('constructor'),preset('__proto__'),
    {...valid,preset:'drift',custom:null}, {...valid,custom:[]}, {...valid,custom:{lock:4}},
    {...valid,torque:5000}, {...valid,custom:{...valid.custom,grip:800}},
    JSON.parse('{"version":1,"preset":"street","__proto__":{}}')
  ]) {
    assert.equal(validateTuning(candidate),null)
    assert.equal(getSetup(3,candidate),profiles[3])
  }
  for(const [key,limit] of Object.entries(tuningRanges)){
    for(const bad of [limit+1,-limit-1,NaN,Infinity,'0',.5,null,[]]) {
      assert.equal(tuneCustom(valid,{[key]:bad}),null)
    }
  }
  for(const variant of [-1,1.5,'1',NaN,profiles.length,'toString']) assert.equal(getSetup(variant),profiles[0])
})
