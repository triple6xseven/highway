import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {createRidePreparation} from '../src/ride-preparation.js'

import {cityParkMatchesLayout} from '../src/mountain-contract.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
function setup(){
  const frames=[],trace=[],handlers=new Map(),caption={textContent:'Chertogi Goroda'}
  const buttons={city:{disabled:false,querySelector:()=>caption},startNitroPractice:{},lightSolo:{}}
  const ui={cityParkMatchesLayout,phase:'menu',lost:false,document:{hidden:false},orbitLaunch:null,saved:{quickMode:'solo',cityPark:{spot:'glass'}},
    prepared:true,splitPrepared:true,soloNitroBoost:Symbol('nitro'),pair:null,el:id=>buttons[id],
    race:{player:{ridge:0},arena:{enter:(...args)=>trace.push(['arena',...args.slice(1)])}},
    cityAssetsAvailable:()=>!ui.visualFailed,beginCity:(...args)=>trace.push(['city',...args]),quickDrive:mode=>trace.push(['quick',mode]),
    goSpot:spot=>trace.push(['spot',spot]),radio:{unlock:()=>trace.push('unlock')},
    click:(id,fn)=>handlers.set(id,fn),localRidePreparation:createRidePreparation(cb=>{frames.push(cb)}),
    world:{warmCity(...args){trace.push(['warm',...args]);return ui.prepared}}
  }
  runInNewContext(main.slice(main.indexOf('function warmCityFrom('), main.indexOf('\nfunction begin({'))+'\n'+
    main.slice(main.indexOf("click('lightSolo',"), main.indexOf("click('drift',")),ui)
  return {ui,trace,frames,buttons,caption,click:id=>handlers.get(id)()}
}

test('ready City invokes the original quick drive in the input task',()=>{
  const f=setup()
  f.ui.orbitLaunch={source:'menu'}
  f.click('city')
  assert.equal(f.ui.orbitLaunch,null,'Choosing City revokes a pending standalone Orbit')
  assert.deepEqual(f.trace,['unlock',['warm',8,f.ui.saved.cityPark],['quick',-5]])
  assert.equal(f.buttons.city.disabled,false)
  assert.equal(f.frames.length,0)
})
test('warmup yields only between slices, preserves the split budget, and settles once',()=>{
  const f=setup()
  f.ui.prepared=f.ui.splitPrepared=false
  f.ui.pair={warm(ms){f.trace.push(['split',ms]);return f.ui.splitPrepared}}
  f.click('city')
  assert(f.buttons.city.disabled)
  assert.equal(f.caption.textContent,'Preparing streets…')
  f.ui.prepared=true
  f.frames.shift()()
  assert.deepEqual(f.trace,['unlock',['warm',8,f.ui.saved.cityPark],['warm',8,f.ui.saved.cityPark],['split',7]])
  f.ui.splitPrepared=true
  const completion=f.frames.shift()
  completion()
  completion()
  assert.deepEqual(f.trace.slice(-3),[['warm',8,f.ui.saved.cityPark],['split',7],['quick',-5]])
  assert.equal(f.caption.textContent,'Chertogi Goroda')
  assert.equal(f.buttons.city.disabled,false)
  assert.equal(f.frames.length,0)
})
test('stale network, phase, visibility and context loss restore the UI without launching',()=>{
  for(const cancel of [
    ui=>{ui.saved.quickMode='lan'},ui=>{ui.phase='garage'},ui=>{ui.document.hidden=true},ui=>{ui.lost=true},ui=>{ui.visualFailed=true}
  ]){
    const f=setup()
    f.ui.prepared=false
    f.click('city')
    cancel(f.ui)
    f.frames.shift()()
    assert.deepEqual(f.trace,['unlock',['warm',8,f.ui.saved.cityPark]])
    assert.equal(f.buttons.city.disabled,false)
    assert.equal(f.caption.textContent,'Chertogi Goroda')
    assert.equal(f.frames.length,0)
  }
})
test('Nitro practice and Last Light retain their own phase guards, payloads and ordering',()=>{
  for(const [button,phase] of [['startNitroPractice','settings'],['lightSolo','events']]){
    const f=setup()
    f.click(button)
    assert.deepEqual(f.trace,[])
    f.ui.phase=phase
    f.ui.prepared=false
    f.click(button)
    assert.equal(f.buttons[button].disabled,true)
    f.ui.phase='menu'
    f.frames.shift()()
    assert.deepEqual(f.trace,['unlock',['warm',8]])
    assert.equal(f.buttons[button].disabled,false)
    f.ui.phase=phase
    f.ui.prepared=true
    f.ui.race.player.ridge=1
    f.ui.saved.lightBots=false
    f.click(button)
    const expected=phase==='settings'?[['city',null,null,null,f.ui.soloNitroBoost]]:
      [['city'],['spot','orbital'],['arena',true,false]]
    assert.deepEqual(f.trace.slice(2),['unlock',['warm',8],...expected])
    assert.equal(f.buttons[button].disabled,false)
    assert.equal(f.frames.length,0)
  }
})

test('cancel restores the old button synchronously and a queued slice cannot launch or settle it again',()=>{
  const f=setup()
  f.ui.prepared=false
  f.click('city')
  const abandoned=f.frames.shift()
  f.ui.localRidePreparation.cancel()
  assert.equal(f.buttons.city.disabled,false)
  assert.equal(f.caption.textContent,'Chertogi Goroda')

  f.click('city')
  assert.equal(f.buttons.city.disabled,true)
  f.ui.prepared=true
  abandoned()
  assert.equal(f.buttons.city.disabled,true)
  assert.equal(f.caption.textContent,'Preparing streets…')
  assert.equal(f.trace.filter(x=>x[0]==='quick').length,0)
  f.frames.shift()()
  assert.equal(f.buttons.city.disabled,false)
  assert.deepEqual(f.trace.filter(x=>x[0]==='quick'),[['quick',-5]])
})

test('replacing a local mode drops its scheduled frame without touching the new owner',()=>{
  const frames=new Map(),cleared=[],runs=[]
  let id=0
  const queue=createRidePreparation(cb=>{frames.set(++id,cb);return id},value=>{cleared.push(value);frames.delete(value)})
  const attempt=label=>({valid:()=>true,warm:()=>false,settled:()=>runs.push(label),launch:()=>assert.fail('stale launch')})
  queue.start(attempt('first'))
  const old=frames.get(1)
  queue.start(attempt('second'))
  assert.deepEqual(cleared,[1])
  old()
  assert.deepEqual([...frames.keys()],[2])
  assert.deepEqual(runs,['first'])
  queue.cancel()
  assert.deepEqual(cleared,[1,2])
  assert.deepEqual(runs,['first','second'])
})
