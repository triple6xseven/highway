import test from 'node:test'
import assert from 'node:assert/strict'
import {profiles} from '../src/physics/profiles.js'
import {nitroLook,setNitroLook,nitroPalette,nitroEffects} from '../src/nitro-looks.js'

test('old and malformed preferences stay stock without writes on read',()=>{
  const existing=Object.freeze({variant:31,tunes:[{paint:2,rim:1}],graphics:{quality:'eco'}})
  for(const id of [0,31,32])assert.equal(nitroLook(existing,id),null)
  assert.equal(Object.hasOwn(existing,'nitroLooks'),false)
  for(const bad of [null,[],true,4,'stars',new Date(),Object.freeze({0:[]}),
    Object.freeze({0:Object.freeze({color:'ff00ff',effect:'glitter'})})])
    assert.equal(nitroLook(Object.freeze({nitroLooks:bad}),0),null)
  const inherited=Object.create({0:{color:0xffffff,effect:'stars'}})
  assert.equal(nitroLook({nitroLooks:inherited},0),null)
  const getter={get nitroLooks(){assert.fail('read executed an accessor')}}
  assert.equal(nitroLook(getter,0),null)
  const colorAccessor={get color(){assert.fail('read executed a row accessor')}}
  assert.equal(nitroLook({nitroLooks:{0:colorAccessor}},0),null)
})

test('normalization accepts independent tint and effect and returns an immutable canonical pair',()=>{
  const saved={nitroLooks:{0:{color:0,effect:'hearts',ignored:true}}}
  const look=nitroLook(saved,0)
  assert.deepEqual(look,{color:0,effect:'hearts'})
  assert(Object.isFrozen(look))
  assert.throws(()=>{look.effect='stars'},TypeError)
  assert.equal(saved.nitroLooks[0].ignored,true)
  for(const color of [-1,0x1000000,NaN,Infinity,'0xff6578',55.5]){
    assert.deepEqual(setNitroLook(saved,0,{color,effect:'bubbles'}),{color:null,effect:'bubbles'})
  }
  assert.deepEqual(setNitroLook(saved,0,{color:0xffffff,effect:'invalid'}),{color:0xffffff,effect:'stock'})
  assert.deepEqual(nitroLook(saved,0),{color:0xffffff,effect:'stock'})
})

test('each car persists independently through JSON, including the last real model',()=>{
  const last=profiles.length-1,originalTune={paint:4,rim:0,ink:'unchanged'}
  const saved={variant:last,tunes:[originalTune],paint:5,plate:'AFTER',records:{best:123}}
  const stars=setNitroLook(saved,last,{effect:'stars'})
  const leaving=Object.freeze({color:0x806aff,effect:'stock'})
  assert.deepEqual(setNitroLook(saved,0,leaving),leaving)
  assert.deepEqual(stars,{color:null,effect:'stars'})
  assert.equal(saved.nitroLooks[last],stars)
  const stored=JSON.parse(JSON.stringify(saved))
  assert.deepEqual(nitroLook(stored,last),stars)
  assert.deepEqual(nitroLook(stored,0),leaving)
  assert.equal(nitroLook(stored,1),null)
  assert.equal(saved.variant,last)
  assert.equal(saved.tunes[0],originalTune)
  assert.deepEqual([stored.paint,stored.plate,stored.records],[5,'AFTER',{best:123}])
})

test('normal factory values remove exactly the requested row and leave an absent sparse table',()=>{
  const saved={}
  assert.equal(setNitroLook(saved,0,{color:null,effect:'stock'}),null)
  assert.deepEqual(saved,{})
  setNitroLook(saved,1,{color:0xabc123,effect:'butterflies'})
  setNitroLook(saved,0,{effect:'hearts'})
  const other=saved.nitroLooks[1]
  assert.equal(setNitroLook(saved,0,{color:null,effect:'stock'}),null)
  assert.equal(nitroLook(saved,0),null)
  assert.equal(saved.nitroLooks[1],other)
  assert.equal(setNitroLook(saved,1,null),null)
  assert.deepEqual(saved,{})
})

test('out-of-fleet and pseudo keys cannot create a preference, ordinary JSON object maps recover safely',()=>{
  const saved={}
  for(const id of [-1,profiles.length,255,'0','32','__proto__','constructor',0.2,null,NaN,Infinity]){
    assert.equal(setNitroLook(saved,id,{effect:'stars'}),null)
    assert.equal(nitroLook(saved,id),null)
  }
  assert.deepEqual(saved,{})
  saved.nitroLooks=JSON.parse('{"__proto__":{"bad":true},"0":{"effect":"stars"}}')
  setNitroLook(saved,1,{effect:'hearts'})
  assert.equal(Object.hasOwn(saved.nitroLooks,'__proto__'),false)
  assert.deepEqual(nitroLook(saved,0),{color:null,effect:'stars'})
  const flat=Object.create(null)
  flat[2]={color:0xcca345,effect:'stock'}
  assert.deepEqual(nitroLook({nitroLooks:flat},2),{color:0xcca345,effect:'stock'})
})

test('palette and effect choice rows have the same validated wire-free values as Garage',()=>{
  assert.equal(nitroPalette[0][1],null)
  assert.deepEqual(nitroEffects.map(row=>row[0]),['stock','bubbles','butterflies','hearts','stars'])
  for(const catalog of [nitroPalette,nitroEffects]){
    assert(Object.isFrozen(catalog))
    assert(catalog.every(Object.isFrozen))
  }
  const saved={}
  for(const [,color] of nitroPalette.slice(1))
    assert.deepEqual(setNitroLook(saved,0,{color,effect:'stock'}),{color,effect:'stock'})
  for(const [effect] of nitroEffects.slice(1))
    assert.deepEqual(setNitroLook(saved,0,{effect}),{color:null,effect})
})
