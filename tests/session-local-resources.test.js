import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const source=readFileSync(new URL('../src/pass-boards.js',import.meta.url),'utf8')
function fixture(){
  const from=source.indexOf('  // Both packs have a common reference car.')
  const to=source.indexOf('  // A slow leaderboard',from)
  assert(from>=0&&to>from)
  const loads=[],idle=[],built=[]
  // Use the real Passes warm-up body. The pack read and the browser's idle
  // queue are deliberately held; there is no clock, network or WebGL.
  const window={requestIdleCallback:fn=>idle.push(fn)}
  const ui={window,requestIdleCallback:window.requestIdleCallback,
    document:{hidden:false},saved:{},enabled:key=>key==='time',
    chooserPracticeCars:(city,current)=>{const wait=Promise.withResolvers();loads.push({...wait,city,current});return wait.promise},
    warmGhost:(variant,key)=>built.push([variant,key])}
  const warm=runInNewContext(source.slice(from,to)+'\nwarm',ui)
  let open=false
  return {loads,idle,built,open(){open=true;return warm(true,()=>open)},close(){open=false}}
}

test('leaving Passes prevents an idle prewarm from building a ghost on another screen',async()=>{
  const f=fixture(),first=f.open()
  f.loads[0].resolve({time:2})
  await first
  assert.equal(f.idle.length,1)
  f.close()
  f.idle[0]()
  assert.deepEqual(f.built,[])
})

test('old Passes idle callback must not revive when the same City map tab reopens',async()=>{
  const f=fixture(),first=f.open()
  f.loads[0].resolve({time:2})
  await first
  f.close()
  const second=f.open()
  f.loads[1].resolve({time:2})
  await second
  assert.equal(f.idle.length,2)
  f.idle[0]()
  assert.deepEqual(f.built,[],'the previous visit lost its right to warm models')
  f.idle[1]()
  assert.deepEqual(f.built,[[2,'time']])
})

test('a late read schedules no idle work under the replacement Passes visit',async()=>{
  const f=fixture(),first=f.open()
  f.close()
  const second=f.open()
  assert.equal(f.loads[0].current(),false)
  assert.equal(f.loads[1].current(),true)
  f.loads[0].resolve({time:2})
  await first
  assert.equal(f.idle.length,0)
  f.loads[1].resolve({time:2})
  await second
  assert.equal(f.idle.length,1)
  f.idle[0]()
  assert.deepEqual(f.built,[[2,'time']])
})
