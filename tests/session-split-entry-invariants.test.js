import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {SoloPhonePressure} from '../src/solo-phone-pressure.js'
import {createHandoffOwner} from '../src/handoff-owner.js'
import {createRidePreparation} from '../src/ride-preparation.js'
import {passRestartInput} from '../src/pass-restart-input.js'
import {clearRecoveryWings} from '../src/recovery-wings.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
function section(from,to){
  const first=main.indexOf(from),last=main.indexOf(to,first+from.length)
  assert(first>=0&&last>first,'Shipping split entry anchor changed: '+from)
  return main.slice(first,last)
}
const entry=section("click('splitStart',",'async function start(){')
const splitImport="import('./split-screen.js')"
assert(entry.includes(splitImport),'Expected the actual split module boundary')

// Run the shipping screen transition and Split Screen click. Only the
// dynamic module's delivery and UI/render dependencies are substituted.
const create=runInNewContext(`
(loadSplit)=>{
  const frames=[],launches=[]
  const schedule=cb=>{frames.push(cb);return frames.length}
  const unschedule=()=>{} // already-dispatched callbacks can still arrive
  const createRidePreparation=(a=schedule,b=unschedule,owner)=>installRidePreparation(a,b,owner)
  ${section('const localLaunch=','const buildStatus=')}
  const idle=()=>{}, inert=new Proxy({}, {get:()=>idle})
  const nodes=new Map(), listeners=new Map(),caption={textContent:'City'}
  const el=id=>{
    if(!nodes.has(id))nodes.set(id,{disabled:false,focus:idle,querySelector:()=>caption})
    return nodes.get(id)
  }
  const click=(id,fn)=>listeners.set(id,fn)
  const warnings=[],notifications=[],teamChanges=[],presenceChanges=[]
  const console={warn:(...args)=>warnings.push(args)}
  const notify=(message)=>notifications.push(message)
  let warmed=false
  const saved={variant:0,quickMode:'solo'},device={},world={warmCity:()=>warmed},splitKeys={}
  const race={player:{}},document={hidden:false},models=[['Test car']]
  let remoteLab=null
  let phase='menu',split=null,pair={pilot:{nick:'Local driver'},phase:idle,warm:()=>true}
  let lost=false,rewindKey=false,rewindTap=false,
    rewindConsumed=false,rearTapEligible=true,padMirror=false,last=0,idleTime=0,dirtyFrame=false
  const rearTouches=new Map([[123,{type:"touch"}]])
  const phonePressure=new SoloPhonePressure()
  let gpuResets=0
  const localFlightPose=inert,touchLayout=inert,
    phoneFeel=inert,radio=inert,rev=inert,replay={active:false,show:idle},standings=inert,reflex=inert,cityMap=inert,mirrorKeys=inert,
    lobbyProfile=inert,meet=inert,academy=inert,mountain=inert,input=inert,buildStatus=inert,fps=inert,
    stats={reset:idle,gpu:{reset:()=>gpuResets++}},streams=inert,workshop=inert
  const restartInput=passRestartInput(input)
  const rewind={active:false},garageFromRoom=false,flow=0
  const presence={update:next=>presenceChanges.push(next)}
  let stoodDown=0
  const room={paired:false,standDown:()=>stoodDown++,show:idle,driveVisible:idle}
  const playing=()=>phase==='drive',save=idle,clearHorn=idle,clearRewind=idle,finishRewind=idle,
    setRear=idle,offerSave=idle,showNavigation=idle,text=idle,freePause=()=>false,sync=idle
  const setTeam=next=>{teamChanges.push(next);pair=next}
  const pause=idle,rememberCity=idle
  const graphicsPage={closed:false,show:idle}
  const cityAssetsAvailable=()=>true,cityParkMatchesLayout=()=>false
  const quickDrive=mode=>launches.push(mode)
  ${section('function screenChange(','function savedRun(){')}
  ${section('function hide(leaving=false){',"window.addEventListener('pagehide'")}
  ${section('function showPage(',"window.addEventListener('pageshow'")}
  ${section('function warmCityFrom(','function begin({')}
  ${entry.replace(splitImport,'loadSplit()')}
  return {
    click:()=>listeners.get('splitStart')(),city:()=>listeners.get('city')(),change:screenChange,
    heat(){warmed=true},frames,
    setHidden(hidden){document.hidden=hidden;if(hidden)hide();else showPage()},
    state:()=>({phase,split,pair,stoodDown,gpuResets,disabled:el('splitStart').disabled,
      warnings,notifications,teamChanges,presenceChanges,launches,cityDisabled:el('city').disabled,caption:caption.textContent,mirrorContacts:rearTouches.size,rearTapEligible})
  }
}
`,{createHandoffOwner,installRidePreparation:createRidePreparation,SoloPhonePressure,passRestartInput,clearRecoveryWings})
function setup(){
  const imports=[],opened=[]
  const app=create(()=>new Promise((resolve,reject)=>imports.push({resolve,reject})))
  const finish=index=>imports[index].resolve({openSplit(options){
    const session={options,stop:()=>options.exit()}
    opened.push(session)
    return session
  }})
  return {...app,imports,opened,finish}
}

test('changing screens retires a captured mirror contact and pending tap',()=>{
  const game=setup()
  assert.equal(game.state().mirrorContacts,1)
  assert.equal(game.state().rearTapEligible,true)
  game.change('settings')
  assert.equal(game.state().mirrorContacts,0)
  assert.equal(game.state().rearTapEligible,false)
})

test('returning to the same menu does not resurrect an earlier split request',async()=>{
  const game=setup(),pilot=game.state().pair
  const stale=game.click()
  assert.equal(game.imports.length,1)
  game.change('settings')
  game.change('menu')
  game.finish(0)
  await stale
  assert.equal(game.opened.length,0)
  assert.equal(game.state().stoodDown,0)
  assert.strictEqual(game.state().pair,pilot,'A stale import must not disarm the local team')
  assert.equal(game.state().disabled,false)
})

test('repeated split clicks while the same import is pending only launch once',async()=>{
  const game=setup()
  const first=game.click(),second=game.click()
  assert.equal(game.imports.length,1)
  game.finish(0)
  await Promise.all([first,second])
  assert.equal(game.opened.length,1)
  assert.equal(game.state().stoodDown,1)
  assert.equal(game.state().disabled,false)
})

for(const settle of ['resolve','reject']){
  test('a canceled split import can '+settle+' without releasing or warning over the new request',async()=>{
    const game=setup(),pilot=game.state().pair
    const old=game.click()
    game.change('settings')
    game.change('menu')
    assert.equal(game.state().disabled,false)
    const current=game.click()
    assert.equal(game.imports.length,2)
    assert.equal(game.state().disabled,true)
    if(settle==='resolve')game.finish(0)
    else game.imports[0].reject(new Error('Old module unavailable'))
    await old
    assert.equal(game.state().disabled,true,'An old finally must not release the active button')
    assert.equal(game.state().notifications.length,0)
    assert.equal(game.opened.length,0)
    assert.equal(game.state().stoodDown,0)
    assert.strictEqual(game.state().pair,pilot)
    game.finish(1)
    await current
    assert.equal(game.opened.length,1)
    assert.strictEqual(game.opened[0].options.armed,pilot.pilot)
    assert.equal(game.state().stoodDown,1)
    assert.equal(game.state().disabled,false)
  })
}

test('a hide and foreground cycle discards a pending split launch without changing the menu',async()=>{
  const game=setup()
  const pending=game.click()
  game.setHidden(true)
  assert.equal(game.state().gpuResets,1,'Hidden menu releases an outstanding diagnostic query')
  assert.equal(game.state().disabled,false)
  await game.click()
  assert.equal(game.imports.length,1,'Hidden menu must not start another split download')
  game.setHidden(false)
  game.finish(0)
  await pending
  assert.equal(game.opened.length,0)
  assert.equal(game.state().stoodDown,0)
  assert.equal(game.state().phase,'menu')
})

test('a late exit from the previous Split leaves the current dialog and menu state alone',async()=>{
  const game=setup()
  const first=game.click()
  game.finish(0)
  await first
  const old=game.opened[0]
  assert.strictEqual(game.state().split,old)
  game.change('settings') // real screenChange stops the former dialog
  game.change('menu')
  const second=game.click()
  game.finish(1)
  await second
  const active=game.opened[1],presence=game.state().presenceChanges.length
  old.options.exit('Old secondary view failed')
  assert.strictEqual(game.state().split,active)
  assert.equal(game.state().presenceChanges.length,presence)
  assert.equal(game.state().notifications.length,0)
})


test('a newer cold City launch owns the menu even before its first warm frame',async()=>{
  const game=setup(),pilot=game.state().pair
  const abandoned=game.click()
  game.city()
  assert.equal(game.state().disabled,false)
  assert.equal(game.state().cityDisabled,true)
  game.finish(0)
  await abandoned
  assert.equal(game.opened.length,0)
  assert.equal(game.state().stoodDown,0)
  assert.equal(game.state().pair,pilot)
  game.heat()
  game.frames.shift()()
  assert.deepEqual([...game.state().launches],[-5])
  assert.equal(game.state().cityDisabled,false)
})

test('a newer Split launch retires a City warm frame before loading its module',async()=>{
  const game=setup()
  game.city()
  assert.equal(game.state().cityDisabled,true)
  const current=game.click()
  assert.equal(game.state().cityDisabled,false)
  assert.equal(game.state().caption,'City')
  game.heat()
  game.frames.shift()()
  assert.deepEqual([...game.state().launches],[])
  game.finish(0)
  await current
  assert.equal(game.opened.length,1)
})
