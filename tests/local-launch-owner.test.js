import test from 'node:test'
import assert from 'node:assert/strict'
import {createHandoffOwner} from '../src/handoff-owner.js'
import {createRidePreparation} from '../src/ride-preparation.js'

test('completing a replacement synchronously does not revive its predecessor',()=>{
  const launches=[],queue=createRidePreparation()
  const ride=label=>({valid:()=>true,warm:()=>true,launch:()=>launches.push(label)})
  queue.start({...ride('old'),settled:()=>queue.start(ride('new'))})
  assert.deepEqual(launches,['new'])
})

test('an immediate cancel during settling still vetoes launch',()=>{
  const queue=createRidePreparation()
  queue.start({valid:()=>true,warm:()=>true,settled:()=>queue.cancel(),launch:()=>assert.fail('cancelled launch')})
})

test('cleanup of a displaced owner can reenter, but cannot settle the newer owner twice',()=>{
  const owner=createHandoffOwner(),released=[]
  let latest
  const older=owner.begin('split',()=>{
    released.push('split')
    latest=owner.begin('drive',()=>released.push('drive'))
  })
  const replaced=owner.begin('prepare',()=>released.push('prepare'))
  assert.equal(replaced,null)
  assert.equal(owner.finish(older),false)
  assert.deepEqual(released,['split','prepare'])
  assert(owner.owns(latest))
  assert.equal(owner.cancel('prepare'),false)
  owner.cancel()
  assert.deepEqual(released,['split','prepare','drive'])
})

test('spare menu work must wait until the transition finishes or cancels',()=>{
  const owner=createHandoffOwner()
  assert(!owner.busy)
  const ticket=owner.begin('prepare',()=>assert(owner.busy,'settling still owns the transition'))
  assert(owner.busy)
  owner.finish(ticket,()=>assert(!owner.busy))
  assert(!owner.busy)
  owner.begin('split')
  assert(owner.busy)
  owner.cancel()
  assert(!owner.busy)
})
