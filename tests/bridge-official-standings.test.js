import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {boardKey,records} from '../bridge/leaderboard.js'
import {globalPassSuffix,mountainRoutes} from '../src/mountain-contract.js'
import {officialReflexResult} from '../src/reflex-official-results.js'
import {passTable} from '../src/pass-standings.js'

const origin='https://triple6xseven.github.io',base='https://test.invalid/records-v1/'
const scope='scope=all&group=handling',opt=scope+'&official=1'
const path=(kind,index,weather='clear',division='standard')=>
  [kind,weather,division,globalPassSuffix(kind,index)].join('/')
const exact=(metric,id='descent2',index=0)=>officialReflexResult(id,'clear','standard',index,metric)
const asRow=({name,time,drift,car,handling,weather,division,tapeMetric})=>
  ({name,time,drift,car,handling,weather,division,tapeMetric,official:true})

function stand(){
  const data=new Map(),storage={
    get:key=>Array.isArray(key)?new Map(key.filter(k=>data.has(k)).map(k=>[k,structuredClone(data.get(k))])):
      structuredClone(data.get(key)),
    put:(key,value)=>data.set(key,structuredClone(value)),delete:key=>data.delete(key),transaction:fn=>fn(storage)
  }
  return {data,send:(id,query='',body,grant)=>{
    const url=new URL(base+id+'?'+query),board=boardKey(url)
    const request=new Request(url,body===undefined?{}:{
      method:'POST',headers:{Origin:origin,...grant&&{'X-Run':grant}},body
    })
    return records(storage,request,board.kind,board)
  }}
}

test('all current standalone and City directions opt in without mislabeling a forecast or handling division',async()=>{
  let boards=0
  for(const city of [false,true])for(const direction of [1,-1])for(const route of mountainRoutes){
    if(city&&route.pose===null)continue
    const kind=passTable(direction,city),i=route.index,{data,send}=stand()
    const clip=exact('time',kind,i),rain=path(kind,i,'rain'),adrenaline=path(kind,i,'rain','adrenaline')
    const authored=(await (await send(rain,opt)).json())
    if(route.index>=15||city&&route.index>=11){
      assert.equal(clip,null)
      assert.deepEqual(authored.rows,{time:[],drift:[]})
      assert.deepEqual(authored.overall,{time:[],drift:[]})
      assert.deepEqual(authored.ghosts,{})
      boards++
      continue
    }
    assert.deepEqual(authored.rows.time,[asRow(clip)])
    assert.deepEqual(authored.overall.time,[asRow(clip)])
    assert.deepEqual(authored.overall.drift,exact('drift',kind,i)?[asRow(exact('drift',kind,i))]:[])
    assert.deepEqual(authored.ghosts,{})
    for(const [id,query] of [[rain,'official=1'],[adrenaline,opt],[rain,scope+'&official=0'],[rain,scope]]){
      assert.deepEqual((await (await send(id,query)).json()).rows,{time:[],drift:[]})
    }
    assert.deepEqual((await (await send(adrenaline,opt)).json()).overall,authored.overall)
    assert.deepEqual((await (await send(rain,'scope=all&official=1')).json()).rows,{time:[],drift:[]})
    assert.deepEqual([...data.keys()].sort(),['handling/adrenaline','handling/standard'])
    boards++
  }
  assert.equal(boards,62)
  const {send}=stand()
  assert.deepEqual((await (await send(path('descent1',0),opt)).json()).overall,{time:[],drift:[]})
})

test('physical recordings remain available for community titles before and after the authoritative projection',async()=>{
  const {data,send}=stand(),id=path('descent2',0)
  const pack=readFileSync(new URL('../public/solo-paces.hwg',import.meta.url))
  const authored=exact('drift'),tapeSlot=authored.tapeMetric==='time'?1:3
  const bytes=pack.subarray(pack.readUInt32BE(tapeSlot*4),pack.readUInt32BE((tapeSlot+1)*4))
  assert(authored.time>exact('time').time,'this official drift trace is slower than the time title')
  const submit=JSON.stringify({...asRow(authored),name:'Driver'})
  const posted=await (await send(id,opt+'&capture=1',submit)).json()
  assert.equal(posted.overall.time[0].official,true)
  assert.equal(posted.overall.drift[0].name,'Driver','the exact human tie stays ahead of the official result')
  assert.equal(posted.overall.drift[0].official,undefined,'public writes do not acquire the authored badge')
  assert(posted.grant,'an official top time must not interfere with a community upload grant')
  const {ghosts}=await (await send(id,'ghost=put',bytes,posted.grant)).json()
  assert.equal(ghosts.time,ghosts.drift)
  assert(ghosts.time)
  const projected=await (await send(id,opt)).json()
  assert.deepEqual(projected.ghosts,{drift:ghosts.drift},'no human film ID is advertised as the official leader replay')
  const legacy=await (await send(id,scope)).json()
  assert.equal(legacy.overall.time[0].name,'Driver')
  assert.deepEqual(legacy.ghosts,ghosts)
  for(const key of ['time','drift']){
    const download=await send(id,'ghost='+key+'&id='+ghosts[key])
    assert.equal(download.status,200)
    assert.deepEqual(Buffer.from(await download.arrayBuffer()),bytes)
  }
  assert.equal(data.get('overall').time[0].name,'Driver','the opt-in projection never writes official data')
})

test('exact old ReflexCore cards retain their original title and film; other names are not identity credentials',async()=>{
  const id=path('descent2',0),historic=exact('time'),{send}=stand()
  const bytes=readFileSync(new URL('../public/solo-paces.hwg',import.meta.url))
  const slot=historic.tapeMetric==='time'?1:3
  const tape=bytes.subarray(bytes.readUInt32BE(slot*4),bytes.readUInt32BE((slot+1)*4))
  const {grant}=await (await send(id,scope+'&capture=1',JSON.stringify(historic))).json()
  const {ghosts}=await (await send(id,'ghost=put',tape,grant)).json()
  const before=await (await send(id,scope)).json()
  const after=await (await send(id,opt)).json()
  assert.deepEqual(after.overall.time,before.overall.time)
  assert.equal(after.ghosts.time,ghosts.time)
  assert.equal((await send(id,'ghost=time&id='+ghosts.time)).status,200)

  const fresh=stand(),versioned=path('descent2',14),official=exact('time','descent2',14)
  const quicker={...official,time:official.time-101}
  const projected=await (await fresh.send(versioned,opt,JSON.stringify(quicker))).json()
  assert.equal(projected.overall.time[0].official,undefined)
  assert.equal(projected.overall.time[0].time,quicker.time)
  assert.deepEqual(projected.overall.time[1],asRow(official))
})
