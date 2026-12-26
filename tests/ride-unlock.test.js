import test from 'node:test'
import assert from 'node:assert/strict'
import {extendedLog} from '../src/ride-trace.js'

function helpHarness(t,storage){
  let nodes,handlers,signals
  function mount(){
    nodes=new Map()
    handlers=new Map()
    signals=[]
    return extendedLog(()=>({
      transport:{sent:0,skipped:0},extra:{area:()=>'Highway',slide:()=>false}
    }),signal=>signals.push(signal),()=>({}),class {bins=new Uint32Array(1)})
  }
  function node(id){
    if(!nodes.has(id))nodes.set(id,{
      hidden:id==='serverDiscard',
      disabled:false,
      attributes:{},
      addEventListener(type,fn){handlers.set(id+':'+type,fn)},
      setAttribute(name,value){this.attributes[name]=value}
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
    pagehide(){handlers.get('pagehide')()},
    keydown(event){handlers.get('serverRecord:keydown')(event)},
    get signals(){return signals}
  }
}

test('One extended action is available without storage; a reload or page restore stays idle',t=>{
  let storageCalls=0
  const blocked=()=>{storageCalls++;throw new Error('Storage disabled')}
  const h=helpHarness(t,{getItem:blocked,setItem:blocked})
  const first=h.mount()
  const action=h.node('serverRecord')
  assert.equal(h.node('serverRide').hidden,false)
  assert.equal(action.attributes['data-stage'],'idle')
  assert.equal(h.node('serverRecordLabel').textContent,'Record extended log')
  assert.equal(action.disabled,false)
  assert.equal(first.current,null)
  assert.deepEqual(h.signals,[])
  assert.equal(storageCalls,0)

  action.onclick()
  assert.equal(action.attributes['data-stage'],'recording')
  assert.equal(h.node('serverRecordLabel').textContent,'Stop recording')
  assert.equal(first.current.probeGpu,false,'ordinary extended recording must not touch the GPU driver')
  assert.equal(h.node('serverGpuProbes').disabled,true)
  let prevented=0
  for(const key of ['Enter',' ','a']){
    h.keydown({key,repeat:true,preventDefault(){prevented++}})
    h.keydown({key,repeat:false,preventDefault(){prevented++}})
  }
  assert.equal(prevented,2,'a single held activation cannot advance the newly focused action')
  h.pagehide()
  assert.equal(first.current,null)
  assert.equal(h.signals.at(-1),null)
  assert.equal(action.attributes['data-stage'],'idle')
  assert.equal(h.node('serverDiscard').hidden,true)
  assert.equal(h.node('serverGpuProbes').disabled,false)
  h.node('serverGpuProbes').checked=true
  action.onclick()
  assert.equal(first.current.probeGpu,true,'a separate one-shot opt-in enables the deep probes')
  h.pagehide()
  assert.equal(h.node('serverGpuProbes').checked,false,'a page restore cannot repeat the deep probe')
  const reopened=h.mount()
  assert.equal(h.node('serverRecord').attributes['data-stage'],'idle')
  assert.equal(reopened.current,null)
  assert.deepEqual(h.signals,[])
  assert.equal(storageCalls,0)
})
