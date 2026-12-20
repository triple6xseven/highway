import assert from 'node:assert/strict'
import test from 'node:test'
import { engineVoiceCatalog } from '../src/engine-voice-catalog.js'
import { profiles } from '../src/physics/profiles.js'

test('every current garage car has its own bounded sound character',()=>{
  assert.deepEqual(Object.keys(engineVoiceCatalog).sort(),profiles.map(p=>p.name).sort())
  const rows=Object.values(engineVoiceCatalog)
  for(const row of rows){
    assert.equal(row.length,6)
    assert(row.every(value=>Number.isFinite(value)&&value>=.65&&value<=1.30))
  }
  assert.equal(new Set(rows.map(row=>row.join('/'))).size,profiles.length)
})
