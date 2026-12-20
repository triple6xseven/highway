import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {rideNames,bike,heli,plane} from '../src/city/test-rides.js'
import {createRidePreparation} from '../src/ride-preparation.js'

const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8')
const dialogSource=readFileSync(new URL('../src/city/hangar.js',import.meta.url),'utf8')
function setup(){
  const trace=[],frames=[]
  const status={},x={},strong={}
  const actions=[1,2,3,0].map(id=>({dataset:{ride:String(id)}}))
  const el={
    cityHangar:{},garageHangar:{},testFleet:{},
    handbrake:{setAttribute(k,v){this[k]=v}},brake:{querySelector(){return strong}}
  }
  const dialog={
    open:false,setAttribute(){},
    close(){this.open=false;trace.push('close')},
    showModal(){this.open=true},
    querySelector(s){
      if(s==='.round')return x
      if(s==='.fleetBottom span')return status
      assert.fail('Unexpected Hangar query: '+s)
    },
    querySelectorAll(s){assert.equal(s,'[data-ride]');return actions}
  }
  const ui={
    rideNames,heli,plane,art:[],type:['Bike','Helicopter','Plane'],hints:['','',''],
    race:{city:true,player:{prototype:0,ridge:0},arena:{active:false}},
    lost:false,phase:'drive',view:'chase',prepared:true,
    document:{hidden:false,body:{append(){}},createElement(tag){assert.equal(tag,'dialog');return dialog}},
    get:id=>el[id],notify:message=>trace.push(['notice',message]),
    radio:{unlock(){trace.push('unlock')}},
    visibleView:()=>ui.view,inCabin:view=>view==='driver'||view==='cockpit',
    enterHangarRide:(id,where)=>trace.push(['enter',id,where]),
    localRidePreparation:createRidePreparation(cb=>{frames.push(cb)}),cityAssetsAvailable:()=>!ui.visualFailed,
    world:{warmCity(ms,park,craft){trace.push(['warm',ms,park,craft]);return ui.prepared}}
  }
  runInNewContext([
    dialogSource.slice(dialogSource.indexOf('export function installHangar(')).replace('export function','function'),
    main.slice(main.indexOf('const hangar=installHangar('),main.indexOf('\nconst underwater=')),
    'globalThis.hangarUI=hangar'
  ].join('\n'),ui)
  return {ui,trace,frames,dialog,actions,el,close:x,strong}
}
const take=(f,id)=>f.actions.find(a=>Number(a.dataset.ride)===id).onclick()

test('City Map → Hangar Comet opens without GPU work, and the touch launch commits within its own task',()=>{
  for(const view of ['chase','driver','bonnet']){
    const f=setup()
    f.ui.view=view
    f.ui.prepared=false // Any attempt to warm would wait, including on Driver.
    f.el.cityHangar.onclick()
    assert(f.dialog.open)
    assert.deepEqual(f.trace,[])
    assert.deepEqual(f.frames,[])
    take(f,plane)
    assert.deepEqual(f.trace,['unlock','close',['enter',plane,'city']])
    assert.deepEqual(f.frames,[])
    assert.equal(f.dialog.open,false)
  }
})

test('Closing a pending Hangar and choosing a different craft never runs its stale frame',()=>{
  const f=setup()
  f.ui.phase='garage'
  f.ui.prepared=false
  f.el.garageHangar.onclick()
  take(f,heli)
  assert.deepEqual(f.trace,['unlock',['warm',8,null,heli]])
  const abandoned=f.frames.shift()
  f.close.onclick()
  f.ui.phase='drive'
  f.el.cityHangar.onclick()
  abandoned()
  assert(f.dialog.open)
  assert.deepEqual(f.trace,['unlock',['warm',8,null,heli],'close'])
  take(f,plane)
  assert.deepEqual(f.trace,['unlock',['warm',8,null,heli],'close','unlock','close',['enter',plane,'city']])
  assert.deepEqual(f.frames,[])
})

test('Visibility or graphics loss cancels a pending craft; cabin selection does not stage its exterior',()=>{
  for(const stop of ['hidden','lost','visualFailed']){
    const f=setup()
    f.ui.phase='events'
    f.ui.view='driver'
    f.ui.prepared=false
    f.el.testFleet.onclick()
    take(f,plane)
    assert.deepEqual(f.trace,['unlock',['warm',8,null,0]])
    assert.equal(f.dialog.open,true)
    if(stop==='hidden')f.ui.document.hidden=true
    else f.ui[stop]=true
    f.frames.shift()()
    assert.deepEqual(f.trace,['unlock',['warm',8,null,0],'close'])
    assert.equal(f.dialog.open,false)
    assert.deepEqual(f.frames,[])
  }
})

test('A City Hangar opened in a flight keeps its model and controller until the explicit return command',()=>{
  const f=setup()
  f.ui.race.player.prototype=plane
  f.ui.hangarUI.sync(plane)
  assert.equal(f.el.handbrake.textContent,'Roll')
  assert.equal(f.strong.textContent,'Dive')
  f.el.cityHangar.onclick()
  assert.equal(f.actions.find(a=>Number(a.dataset.ride)===plane).disabled,true)
  assert.equal(f.actions.find(a=>Number(a.dataset.ride)===0).hidden,false)
  take(f,0)
  assert.deepEqual(f.trace,['unlock','close',['enter',0,'city']])
  f.ui.hangarUI.sync(bike)
  assert.equal(f.el.handbrake.textContent,'E-brake')
  assert.equal(f.strong.textContent,'Brake')
})
