import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {roadPair} from '../src/road-pair.js'
import {createGame} from '../src/split-game.js'
import {pairFinish} from '../src/plate.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const start=main.indexOf('function setTeam('),end=main.indexOf("click('splitLeave',",start)
assert(start>=0&&end>start,'Expected the production split owner')
const owner=runInNewContext(`({saved,el,room,workshop,notify,pairFinish,idle})=>{
  let pair=null
  const pause=idle,restartPass=idle,canRetry=idle,driveAction=idle,setRear=idle,save=idle,
    input={look:{}},standings={secondSeat:idle},lobbyProfile={badge:idle},text=(node,value)=>node.textContent=value
  ${main.slice(start,end)}
  return {setTeam,get pair(){return pair}}
}`)

const idle=()=>{}
function harness(t){
  const events=new Map(),restorations=[],notifications=[],classes=new Set(),caption={}
  const canvas={before:idle},dash={hidden:false},pause={lastElementChild:{}},sides=[{prepend:idle},{}]
  const window=new EventTarget()
  const document={
    documentElement:{classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)}},
    createComment:()=>({replaceWith:(...items)=>restorations.push(items)}),
    createElement:()=>({
      dataset:{},isConnected:false,setAttribute:idle,append:idle,classList:{add:idle},
      querySelector:()=>pause,querySelectorAll:()=>sides,remove(){this.isConnected=false}
    }),
    getElementById:id=>({canvas,dash,hud:{}})[id],
    body:{insertBefore(dialog){dialog.isConnected=true}}
  }
  for(const [key,value] of Object.entries({window,document})){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }

  const saved={handling:'sport',weather:'clear',variant:0,nick:'Host',analog:{},levels:{},graphics:{},
    split:{drivers:[],pads:[-1,-1],usePads:false}}
  const controls={setAttribute:idle,querySelector:()=>caption,focus:idle}
  const license={nick:'Passenger',variant:1,paint:-1}
  const race=createGame('highway',517,0,saved,0)
  const match={host:true,seat:0,localSafeUntil:0,drivers:[{remote:{}}]}
  const openLAN={host:true,id:303}
  Object.assign(race,{match,openLAN,time:4.25})
  race.player.v=8
  const primary={viewport(node){events.set('primaryViewport',node)},dispose(){assert.fail('Primary context must stay alive')}}
  const host=owner({saved,el:()=>controls,workshop:{refresh:idle,change:idle},notify:message=>notifications.push(message),
    room:{rename(){assert.fail('Must not rename room host')},standDown(){assert.fail('Must not leave the room')}},
    pairFinish,idle})

  function team(){
    let closed=0,disposed=0,callback
    const rightCanvas=new EventTarget()
    const right={renderer:{domElement:rightCanvas},viewport:idle,setRange:idle,setQuality:idle,weatherEffects:idle,
      cityCameraShake:idle,dispose(){disposed++}}
    const voice={setMix:idle,set:idle}
    const passenger={driver:()=>license,profileOf:()=>license,look:{clear:idle},bind:idle,audio:idle}
    const pair=roadPair({dialog:{children:[]},worlds:[primary,right],
      seats:[{profileOf:()=>({nick:'Host',variant:0,paint:-1})},passenger],keys:{},saved,
      effects:{voices:[{},voice],resume:idle,close(){closed++}},station:idle,save:idle})
    const init=pair.init
    pair.init=callbacks=>{callback=callbacks.secondaryLost;init(callbacks)}
    return {pair,rightCanvas,get disposed(){return disposed},get closed(){return closed},
      notifyAsRetired(){callback?.()}}
  }
  return {host,team,race,match,openLAN,events,restorations,notifications,classes,canvas,dash}
}

test('losing the passenger canvas detaches only the second seat from a running online host ride',t=>{
  const h=harness(t),a=h.team(),{race}=h,player=race.player
  h.host.setTeam(a.pair)
  a.pair.prepare(-2)
  a.pair.phase('drive',race)
  assert.equal(a.pair.active,true)
  assert(race.companion)
  assert(h.classes.has('twoDrivers'))

  a.rightCanvas.dispatchEvent(new Event('webglcontextlost'))
  assert.equal(h.host.pair,null)
  assert.equal(a.pair.active,false)
  assert.equal(a.disposed,1)
  assert.equal(a.closed,1)
  assert.deepEqual(h.restorations,[[h.canvas,h.dash]])
  assert.equal(h.events.get('primaryViewport'),null)
  assert(!h.classes.has('twoDrivers'))
  assert.equal(race.companion,undefined)
  assert.equal(race.player,player)
  assert.equal(race.match,h.match)
  assert.equal(race.match.host,true)
  assert.equal(race.openLAN,h.openLAN)
  assert.equal(race.time,4.25)
  assert.match(h.notifications[0],/Split screen is off/)

  a.rightCanvas.dispatchEvent(new Event('webglcontextrestored'))
  assert.equal(h.host.pair,null,'restoration does not silently reattach the retired seat')
})

test('secondary loss while parked retires the resources; callbacks from a retired team cannot retire its replacement',t=>{
  const h=harness(t),a=h.team(),b=h.team()
  h.host.setTeam(a.pair)
  assert(!a.pair.active)
  a.rightCanvas.dispatchEvent(new Event('webglcontextlost'))
  assert.equal(h.host.pair,null)
  assert.equal(a.disposed,1)
  assert.equal(a.closed,1)
  assert.deepEqual(h.restorations,[])

  h.host.setTeam(b.pair)
  a.rightCanvas.dispatchEvent(new Event('webglcontextlost'))
  a.notifyAsRetired()
  a.pair.dispose()
  assert.equal(h.host.pair,b.pair)
  assert.equal(h.notifications.length,1)
  assert.equal(a.disposed,1)
  assert.equal(b.disposed,0)
  h.host.setTeam(null)
})
