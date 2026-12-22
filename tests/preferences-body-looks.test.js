import test from 'node:test'
import assert from 'node:assert/strict'
import {loadPreferences,writePreferences,preferenceKey,rememberPreferenceDefaults} from '../src/preferences.js'

const row=(n,name,kit)=>({id:n.toString(16).padStart(24,'0'),name,kit})
const neon=row(1,'Night run',0x1f000),stock=row(2,'Factory',0),third=row(3,'Ducktail',0x919)
function profile(extra={}){
  let raw=JSON.stringify({thumbDefaultsRevision:1,tunes:[{paint:2,kit:0},{paint:0,kit:33}],
    garageBodyLooks:{0:[neon,stock]},...extra})
  const disk=()=>({getItem:key=>key===preferenceKey?raw:null,setItem:(key,v)=>{assert.equal(key,preferenceKey);raw=v}})
  return {load:()=>loadPreferences(disk),save:(s,a)=>writePreferences(disk,s,a),raw:()=>raw,read:()=>JSON.parse(raw)}
}
const fit=(row,car=0)=>({domain:'body',car,row,apply:true})
const select=row=>({domain:'body',car:0,row})

test('different rows, even on one car, merge without resurrecting a removed look',()=>{
  const io=profile(),a=io.load(),b=io.load(),c=io.load()
  a.garageBodyLooks[0][0]={...neon,name:'Midnight'}
  b.garageBodyLooks[0].splice(1,1)
  c.garageBodyLooks[0].push(third);c.garageBodyLooks[1]=[stock]
  assert.ok(io.save(a,select(neon)));assert.ok(io.save(b,select(stock)));assert.ok(io.save(c))
  assert.deepEqual(io.read().garageBodyLooks,{0:[{...neon,name:'Midnight'},third],1:[stock]})
})

test('stale fit, no-op update and delete check the original storage row and write nothing on rejection',()=>{
  for(const removed of [false,true]){
    const io=profile(),a=io.load(),b=io.load()
    if(removed)b.garageBodyLooks[0].shift()
    else b.garageBodyLooks[0][0]={...neon,kit:255}
    assert.ok(io.save(b,select(neon)))
    const raw=io.raw()
    a.tunes[0].kit=neon.kit;a.best=99
    assert.equal(io.save(a,fit(neon)),false)
    a.tunes[0].kit=0
    assert.equal(io.save(a,select(neon)),false)
    a.garageBodyLooks[0].shift()
    assert.equal(io.save(a,select(neon)),false)
    assert.equal(io.raw(),raw)
  }
})

test('fit checks the active kit even if nothing changed locally; two fits of the same kit may converge',()=>{
  const io=profile(),a=io.load(),b=io.load(),also=io.load()
  a.tunes[0].kit=neon.kit;assert.ok(io.save(a,fit(neon)))
  const raw=io.raw()
  assert.equal(io.save(b,fit(stock)),false,'stale stock indicator cannot confirm its fit')
  assert.equal(io.raw(),raw)
  also.tunes[0].kit=neon.kit
  assert.ok(io.save(also,fit(neon)))
  assert.equal(io.read().tunes[0].kit,neon.kit)
})

test('fit protects the reversible stock spare without blocking another car, paint, vinyl or HUD writes',()=>{
  const io=profile({garageSpareKits:{0:7,1:11}}),a=io.load(),b=io.load()
  a.garageSpareKits[0]=10;assert.ok(io.save(a))
  b.tunes[0].kit=neon.kit;delete b.garageSpareKits[0]
  assert.equal(io.save(b,fit(neon)),false)
  assert.deepEqual(io.read().garageSpareKits,{0:10,1:11})
  const fresh=io.load(),other=io.load()
  other.tunes[0].paint=4;other.tunes[0].ink='0044004400440044';other.tunes[1].kit=6
  other.garageSpareKits[1]=5;other.hudVisibility={ping:true};assert.ok(io.save(other))
  fresh.tunes[0].kit=neon.kit;delete fresh.garageSpareKits[0];assert.ok(io.save(fresh,fit(neon)))
  const got=io.read()
  assert.deepEqual(got.tunes,[{paint:4,kit:neon.kit,ink:'0044004400440044'},{paint:0,kit:6}])
  assert.deepEqual(got.garageSpareKits,{1:5});assert.deepEqual(got.hudVisibility,{ping:true})
})

test('old profiles do not gain a Body shelf just by being read; unreadable rows never become Stock looks',()=>{
  const old=profile({garageBodyLooks:undefined}),raw=old.raw(),legacy=old.load()
  assert.equal(old.raw(),raw);assert.equal(Object.hasOwn(legacy,'garageBodyLooks'),false)
  const io=profile({garageBodyLooks:{0:[stock,{...neon,kit:0xffffffff}],99:[third]}}),original=io.raw(),saved=io.load()
  assert.deepEqual({...saved.garageBodyLooks},{0:[stock]})
  assert.equal(io.raw(),original)
  saved.effects=false;assert.ok(io.save(saved))
  assert.deepEqual(io.read().garageBodyLooks,JSON.parse(original).garageBodyLooks,'unrelated save must not rewrite shelf')
})

test('fit accepts runtime stock defaults for a missing legacy finish and does not clobber future kit codes',()=>{
  const io=profile({tunes:undefined}),a=io.load(),b=io.load()
  a.tunes=[{kit:0,paint:0}];rememberPreferenceDefaults(a)
  a.tunes[0].kit=neon.kit;assert.ok(io.save(a,fit(neon)))
  b.tunes=[{kit:0x20001,paint:4}];assert.ok(io.save(b))
  const raw=io.raw();a.tunes[0].kit=0
  assert.equal(io.save(a,fit(stock)),false)
  assert.equal(io.raw(),raw)
})
