import test from 'node:test'
import assert from 'node:assert/strict'
import {extendedLog} from '../src/ride-trace.js'

const key='highway.afterglow.ride-tools.v1'

function helpHarness(t,storage){
  let nodes,handlers,signals,tally
  function mount(){
    nodes=new Map()
    handlers=new Map()
    signals=[]
    tally=0
    return extendedLog(()=>({
      transport:{sent:0,skipped:0},extra:{area:()=>'Highway',slide:()=>false}
    }),signal=>signals.push(signal),()=>({}),class {bins=new Uint32Array(1)})
  }
  function node(id){
    if(!nodes.has(id))nodes.set(id,{
      hidden:id==='serverRide'||id==='serverDiscard',
      disabled:id==='serverSend',
      attributes:{'aria-pressed':'false'},
      addEventListener(type,fn){handlers.set(id+':'+type,fn)},
      setAttribute(name,value){this.attributes[name]=value},
      scrollIntoView(){tally++}
    })
    return nodes.get(id)
  }
  function stub(global,value){
    const original=Object.getOwnPropertyDescriptor(globalThis,global)
    Object.defineProperty(globalThis,global,{configurable:true,value})
    t.after(()=>{
      if(original)Object.defineProperty(globalThis,global,original)
      else Reflect.deleteProperty(globalThis,global)
    })
  }
  stub('document',{getElementById:node})
  stub('localStorage',storage)
  stub('addEventListener',(type,fn)=>handlers.set(type,fn))
  stub('matchMedia',()=>({matches:false}))
  stub('innerWidth',800)
  stub('innerHeight',400)
  stub('devicePixelRatio',2)
  return {
    mount,node,
    tap(times=1){for(let i=0;i<times;i++)handlers.get('helpTab:click')()},
    pagehide(){handlers.get('pagehide')()},
    get signals(){return signals},
    get scrolls(){return tally}
  }
}

test('Help remembers only its manual unlock; reload and page restoration are stopped',t=>{
  const values=new Map([[key,'invalid']])
  const h=helpHarness(t,{getItem:id=>values.get(id),setItem:(id,value)=>values.set(id,value)})
  const first=h.mount()
  h.tap(9)
  assert.equal(h.node('serverRide').hidden,true)
  assert.equal(values.get(key),'invalid')
  h.tap()
  assert.equal(h.node('serverRide').hidden,false)
  assert.equal(h.scrolls,1)
  assert.deepEqual([...values],[[key,'1']])
  assert.equal(first.current,null)
  assert.deepEqual(h.signals,[])
  assert.equal(h.node('serverSend').disabled,true)

  h.node('serverRecord').onclick()
  assert.ok(first.current)
  h.pagehide()
  assert.equal(first.current,null)
  assert.equal(h.signals.at(-1),null)
  assert.equal(h.node('serverRide').hidden,false)
  assert.equal(h.node('serverSend').disabled,true)
  assert.equal(h.node('serverRecord').attributes['aria-pressed'],'false')
  assert.deepEqual([...values],[[key,'1']])

  const reopened=h.mount()
  assert.equal(h.scrolls,0)
  assert.equal(h.node('serverRide').hidden,false)
  assert.equal(reopened.current,null)
  assert.deepEqual(h.signals,[])
  h.tap(12)
  assert.equal(h.scrolls,0)
})

test('blocked storage keeps the manual unlock available only in the current document',t=>{
  const blocked=()=>{throw new Error('Storage disabled')}
  const h=helpHarness(t,{getItem:blocked,setItem:blocked})
  h.mount()
  h.tap(9)
  assert.equal(h.node('serverRide').hidden,true)
  h.tap()
  assert.equal(h.node('serverRide').hidden,false)
  h.pagehide()
  assert.equal(h.node('serverRide').hidden,false)
  const reopened=h.mount()
  assert.equal(h.node('serverRide').hidden,true)
  assert.equal(reopened.current,null)
})
