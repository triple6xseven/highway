import test from 'node:test'
import assert from 'node:assert/strict'
import {createKeymap} from '../src/keyboard.js'

test('keyboard swaps are bijective, persist across language changes and preserve secondary keys',()=>{
  const keys=createKeymap()
  keys.swap('KeyW','KeyU')
  keys.swap('KeyH','KeyM')
  keys.swap('Space','KeyH')
  const saved=createKeymap(JSON.parse(JSON.stringify(keys.serialize())))
  assert.equal(saved.code('KeyW'),undefined)
  assert.equal(saved.code('KeyU'),'KeyW')
  assert.equal(saved.code('ArrowUp'),'ArrowUp')
  assert.equal(saved.code('KeyH'),'Space')
  assert.equal(saved.code('Space'),'KeyM')
  assert.equal(saved.code('KeyM'),'KeyH')
  saved.reset()
  assert.equal(saved.code('KeyW'),'KeyW')
  assert.equal(keys.label('KeyR'),'R')
  assert.equal(keys.label('KeyV'),'V')
  const legacy=createKeymap({KeyR:'KeyB',KeyB:'KeyR'})
  assert.equal(legacy.code('KeyB'),'KeyV')
  assert.equal(legacy.code('KeyR'),'KeyB')
  legacy.swap('KeyR','KeyU')
  assert.equal(createKeymap(legacy.serialize()).code('KeyU'),'KeyR')
  assert.equal(saved.code('KeyU'),undefined)
  assert.equal(saved.code('KeyE'),'KeyE')
})

test('old and invalid saves cannot shadow escape or assign two actions to one key',()=>{
  const keys=createKeymap({KeyF:'KeyA',KeyW:'KeyA',KeyC:'Escape',KeyN:'Tab'})
  const values=Object.values(keys.serialize())
  assert.equal(new Set(values).size,values.length)
  assert.equal(keys.code('KeyC'),'KeyC')
  assert.equal(keys.code('Tab'),undefined)
  assert.equal(keys.code('Escape'),undefined)
})

test('a pre-burnout keyboard binding keeps E with the driver that already used it',()=>{
  const keys=createKeymap({KeyW:'KeyE'})
  assert.equal(keys.code('KeyE'),'KeyW')
  assert.equal(keys.code('KeyW'),'KeyE')
  assert.equal(keys.code('ArrowUp'),'ArrowUp')
  const roundTrip=createKeymap(keys.serialize())
  assert.equal(roundTrip.code('KeyE'),'KeyW')
  assert.equal(roundTrip.code('KeyW'),'KeyE')
})
