import test from 'node:test'
import assert from 'node:assert/strict'
import {controlInterfaceSize,interfaceSize,installInterfaceSize} from '../src/interface-size.js'
import {interfaceLayoutSize,usableLayoutSize,naturalLayoutSize} from '../src/hud-layout-scale.js'

test('legacy, malformed and unsupported interface preferences keep the authored original',()=>{
  for(const value of [undefined,null,0,20,83,'80',NaN,Infinity,130,{}])assert.equal(interfaceSize(value),100)
  for(const value of [80,85,90,95,100,105,110])assert.equal(interfaceSize(value),value)
})

test('global settings never change custom sizes/positions and only an explicit change writes preferences',()=>{
  const saved={hudLayouts:{'shared-city/touch-wide':{gas:[.7,.6],_sizes:{gas:120}}}},rows=JSON.stringify(saved)
  const props=new Map(),root={dataset:{},style:{removeProperty:k=>props.delete(k),setProperty:(k,v)=>props.set(k,v)}}
  const output={value:''},progress=new Map(),events={}
  const input={value:'',ownerDocument:{getElementById:()=>output},style:{setProperty:(name,value)=>progress.set(name,value)},
    get valueAsNumber(){return Number(this.value)},setAttribute(name,value){this[name]=value},
    addEventListener(name,fn){events[name]=fn}}
  const select=(value,event='change')=>{input.value=String(value);events[event]()}
  let writes=0
  installInterfaceSize(saved,()=>writes++,input,root)
  assert.equal(writes,0);assert.equal(JSON.stringify(saved),rows)
  assert.equal(output.value,'100%')
  select(85,'input');select(95,'input');select(80,'input')
  assert.equal(output.value,'80%');assert.equal(input['aria-valuetext'],'80%');assert.equal(progress.get('--interface-progress'),'0%')
  assert.equal(writes,0);assert.equal(props.size,0);assert.equal(JSON.stringify(saved),rows)
  select(80);select(80)
  assert.equal(saved.interfaceScale,80);assert.equal(writes,1);assert.equal(props.get('--interface-scale'),'0.8')
  select(95);assert.equal(saved.interfaceScale,95);assert.equal(output.value,'95%');assert.equal(writes,2)
  select(83);assert.equal(saved.interfaceScale,95);assert.equal(output.value,'95%');assert.equal(writes,2)
  select(100)
  assert.equal(props.size,0);assert.equal(root.dataset.interfaceSize,undefined);assert.equal(writes,3)
  assert.deepEqual(saved.hudLayouts,JSON.parse(rows).hudLayouts)
})

test('global factor and personal sizes compose around unchanged centers and protect touch targets',()=>{
  const row={_sizes:{gas:120,brake:80}},source=JSON.stringify(row)
  for(const [w,h] of [[37,42],[44,44],[51,70],[75,96]])for(const ui of [80,85,90,95,100,105,110])for(const id of ['gas','brake','radio']){
    const nat={width:w,height:h},base=interfaceLayoutSize(nat,ui,44),user=usableLayoutSize(row,id,base,44)
    const rendered=base.percent*user/100,box={width:w*rendered/100,height:h*rendered/100}
    assert(Math.min(box.width,box.height)>=Math.min(w,h,44)-1e-8)
    const restored=naturalLayoutSize(box,rendered)
    assert(Math.abs(restored.width-w)<1e-8);assert(Math.abs(restored.height-h)<1e-8)
  }
  assert.equal(JSON.stringify(row),source)
  assert.equal(interfaceLayoutSize({width:90,height:90},80,44).percent,80)
})

test('tightly packed pass and brake rows cannot grow into adjacent controls',()=>{
  for(const id of ['nitro','handbrake','descentChip','passRanks','passGhost','restartClimb']){
    assert.deepEqual([80,85,90,95,100,105,110].map(ui=>controlInterfaceSize(id,ui)),[80,85,90,95,100,100,100])
  }
  assert.equal(controlInterfaceSize('gas',110),110)
})

test('actual preference rebasing persists interface scale across other-tab edits without replacing HUD rows',async()=>{
  const {loadPreferences,writePreferences,preferenceKey}=await import('../src/preferences.js')
  const rows={'shared-city/touch-wide':{gas:[.74,.81],_sizes:{gas:120}}}
  const disk=new Map([[preferenceKey,JSON.stringify({hudLayouts:rows,thumbDefaultsRevision:1})]])
  const storage=()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})
  const earlier=loadPreferences(storage),later=loadPreferences(storage)
  assert.equal(earlier.interfaceScale,undefined)
  later.interfaceScale=80;assert(writePreferences(storage,later))
  earlier.hudLayouts['shared-city/touch-wide']._sizes.gas=130
  assert(writePreferences(storage,earlier))
  const reloaded=loadPreferences(storage)
  assert.equal(reloaded.interfaceScale,80);assert.deepEqual(reloaded.hudLayouts['shared-city/touch-wide'],{gas:[.74,.81],_sizes:{gas:130}})
})
