import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {carTitle,models,streetBench} from '../src/garage.js'
import {ramanchikId} from '../src/collection.js'
import {getSetup} from '../src/physics/profiles.js'
import {measureCar,measureSetup} from '../src/physics/bench.js'

const digest=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')

test('RAMANCHIK appends a separately named taxi without changing the existing garage slots',()=>{
  assert.equal(ramanchikId,32)
  // Restore the archived fleet, including Skyfin and the original ZXC,
  // rather than expecting the modern showroom to quote historic launches.
  assert.deepEqual(models[28].slice(0,2),['Bingo','Ladder-wing street tuner · RWD'])
  const legacy=models.slice(0,ramanchikId).map((entry,i)=>i===28?
    ['Skyfin','Split-wing street tuner · RWD',...entry.slice(2)]:entry)
  assert.equal(digest(legacy), 'a693d94e2180adb1114a1b2bc4d5f55f07b90830c0ce870770ed1df5f98dc5cf')
  assert.deepEqual(streetBench[31],measureCar(31))
  const archive=models.slice(0,ramanchikId).map((_,id)=>measureSetup(getSetup(id,null,true,true,false,true)))
  assert.equal(digest(archive), '669beff2db854c089b9f45d1157a3bde72f586eef6c410fc0f8cbbb3f1636bff')
  const [name,description,paint,rim]=models[ramanchikId]
  assert.equal(name,'RAMANCHIK')
  assert.equal(carTitle(ramanchikId),'TAXI RAMANCHIK')
  for(let id=0;id<ramanchikId;id++)assert.equal(carTitle(id),models[id][0])
  assert.equal(models.filter(model=>model[0]===name).length,1)
  assert.match(description,/taxi.*RWD/i)
  assert.deepEqual([paint,rim],[1,1])
  assert.deepEqual(streetBench[ramanchikId],measureCar(ramanchikId))
})
