import test from 'node:test'
import assert from 'node:assert/strict'
import {shareCityBake} from '../src/city/immutable-bake.js'

test('cancelled or incomplete City work is never published; simultaneous completions share the immutable output',()=>{
  let starts=0
  const get=shareCityBake(function* (){
    const rows=[++starts]
    yield
    rows.push(4)
    return rows
  })
  const a=get(),b=get(),c=get()
  for(const stage of [a,b,c])assert.equal(stage.next().done,false)
  a.return()
  const full=b.next().value
  assert.deepEqual(full,[2,4])
  assert.equal(c.next().value,full)
  assert.equal(get().next().value,full)
  assert.equal(starts,3)
})
