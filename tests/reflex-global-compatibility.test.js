import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {boardKey,records,recordsRoute} from '../bridge/leaderboard.js'
import {boardRequest,downloadLeader} from '../src/leader-network.js'
import {globalPassSuffix} from '../src/mountain-contract.js'
import {unpackExtraLines,unpackLines} from '../src/pass-ghosts.js'
import {officialReflexResult} from '../src/reflex-official-results.js'
import {rankedReflexFilm} from '../src/reflex-ranked.js'
import {ghostHeader,poseSize,stampTape,storePose} from '../src/world-ghost.js'

const origin='https://triple6xseven.github.io'
const kinds=[['descent2',0],['descent2',14],['ridgeDown2',10]]
function memoryRelay(){
  const stores=new Map()
  const namespace={getByName(key){
    if(!stores.has(key)){
      const data=new Map(),storage={
        get:k=>Array.isArray(k)?new Map(k.filter(i=>data.has(i)).map(i=>[i,structuredClone(data.get(i))])):structuredClone(data.get(k)),
        put:(k,v)=>data.set(k,structuredClone(v)),delete:k=>data.delete(k),transaction:f=>f(storage)
      }
      stores.set(key,{data,fetch:req=>{
        const board=boardKey(new URL(req.url))
        return records(storage,req,board.kind,board)
      }})
    }
    return stores.get(key)
  }}
  return {namespace,stores}
}
function packagedLines(kind,index){
  const native=kind==='ridgeDown2',original=index<8
  const file=original?(native?'paces.hwg':'solo-paces.hwg'):(native?'city-extra-paces.hwg':'solo-extra-paces.hwg')
  const bytes=Uint8Array.from(readFileSync(new URL('../public/'+file,import.meta.url))).buffer
  return (original?unpackLines:unpackExtraLines)(bytes,index,1,native)
}
function fixtureTape(kind,index,result){
  const step=200,count=1+Math.ceil(result.time/step)
  const bytes=new Uint8Array(ghostHeader+count*poseSize),data=new DataView(bytes.buffer)
  for(let i=0;i<count;i++)storePose(data,ghostHeader+i*poseSize,i*2400/(count-1),0,0,0,0,{v:20,steer:0,roll:0,brake:0})
  // Kaido is the original registry variant, not the current user's car.
  const variant=packagedLines('descent2',0).time.variant
  return stampTape(bytes,{kind,index,variant,duration:result.time,step,points:result.drift,weather:'clear',handling:'sport'})
}

test('current client and Worker agree on official winner, replay ownership, and archived human data',async t=>{
  const {namespace,stores}=memoryRelay(),traffic=[]
  // Exact production client URLs go to the in-memory Worker only. This test
  // never reads or posts ranks on a public leaderboard.
  t.mock.method(globalThis,'fetch',(url,init={})=>{
    const parsed=new URL(url)
    assert(parsed.pathname.startsWith('/records-v1/'))
    const request=new Request(url,{...init,headers:{...init.headers,Origin:origin}})
    traffic.push([request.method,parsed.pathname,parsed.searchParams.get('official'),parsed.searchParams.get('ghost')])
    return recordsRoute(request,namespace,parsed)
  })
  for(const [kind,index] of kinds){
    const course=globalPassSuffix(kind,index),id=kind+'/clear/standard/'+course
    const native=kind==='ridgeDown2',board={city:native,direction:1,index,division:'standard'}
    const lines=packagedLines(kind,index)
    const plainBefore=await boardRequest(id)
    assert.deepEqual(plainBefore.overall,{time:[],drift:[]})
    const officialBefore=await boardRequest(id,null,null,null,true)
    assert.deepEqual(officialBefore.ghosts,{})
    for(const key of ['time','drift']){
      const result=officialBefore.overall[key][0],expected=officialReflexResult(kind,'clear','standard',index,key)
      assert(result?.official&&expected,kind+'/'+index+'/'+key)
      assert.deepEqual([result.time,result.drift,result.car,result.tapeMetric],[expected.time,expected.drift,expected.car,expected.tapeMetric])
      assert.deepEqual(result,officialBefore.rows[key][0])
      const clip=rankedReflexFilm(board,result,key,lines)
      assert(clip?.official,kind+'/'+index+'/'+key)
      assert.equal(clip.duration,lines[expected.tapeMetric].duration)
      assert.equal(clip.points,lines[expected.tapeMetric].points)
      assert.equal(clip.leader.car,lines[expected.tapeMetric].leader.car)
      assert.equal(rankedReflexFilm({...board,city:!native},result,key,lines),null)
      assert.equal(rankedReflexFilm(board,{...result,official:false},key,lines),null)
    }
    assert.deepEqual(await boardRequest(id),plainBefore,'official GET must not store virtual rows')
    const aiTime=officialBefore.overall.time[0],aiDrift=officialBefore.overall.drift[0]
    const run={name:'Local Human',time:aiTime.time-1,drift:aiDrift.drift-1,car:'Kaido',handling:'sport'}
    const uploaded=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('Human film was not accepted')),3000)
      boardRequest(id,run,fixtureTape(kind,index,run),ids=>{clearTimeout(timer);resolve(ids)},true)
        .catch(error=>{clearTimeout(timer);reject(error)})
    })
    await uploaded
    const mixed=await boardRequest(id,null,null,null,true)
    assert.equal(mixed.overall.time[0].name,run.name)
    assert.equal(mixed.overall.time[1].name,'ReflexCore')
    assert.equal(mixed.overall.drift[0].name,'ReflexCore')
    assert.equal(mixed.overall.drift[1].name,run.name)
    assert.ok(mixed.ghosts.time)
    assert.equal(mixed.ghosts.drift,undefined)
    const human=await downloadLeader(id,'time',mixed.ghosts.time,mixed.overall.time[0])
    assert.equal(human.duration,run.time)
    assert.equal(human.leader.name,run.name)
    assert.equal(rankedReflexFilm(board,mixed.overall.drift[0],'drift',lines).points,aiDrift.drift)
    const adrenaline=await boardRequest(id.replace('/standard/','/adrenaline/'),null,null,null,true)
    assert.deepEqual(adrenaline.rows,{time:[],drift:[]})
    assert.equal(adrenaline.overall.drift[0].name,'ReflexCore')
    const legacy=await boardRequest(id)
    assert.equal(legacy.overall.drift[0].name,run.name)
    assert.equal(legacy.ghosts.time,mixed.ghosts.time)
    for(const {data} of stores.values())for(const k of ['overall','clear/standard','handling/standard'])
      assert(![...(data.get(k)?.time??[]),...(data.get(k)?.drift??[])].some(r=>r.official===true))
  }
  assert.equal(traffic.filter(([method])=>method==='POST').length,2*kinds.length)
  assert.equal(traffic.filter(([method,,,ghost])=>method==='GET'&&ghost==='time').length,kinds.length)
})

test('an exact historical ReflexCore time stays a legacy row with its original Watch #1 UUID',async t=>{
  const {namespace}=memoryRelay()
  t.mock.method(globalThis,'fetch',(url,init={})=>{
    const parsed=new URL(url)
    assert(parsed.pathname.startsWith('/records-v1/'))
    const request=new Request(url,{...init,headers:{...init.headers,Origin:origin}})
    return recordsRoute(request,namespace,parsed)
  })
  const kind='descent2',index=0,id=kind+'/clear/standard/'+index
  const exact=officialReflexResult(kind,'clear','standard',index,'time')
  const {name,time,drift,car,handling}=exact
  const historical={name,time,drift,car,handling}
  const restored=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Legacy film was not accepted')),3000)
    boardRequest(id,historical,fixtureTape(kind,index,historical),ids=>{clearTimeout(timer);resolve(ids)})
      .catch(error=>{clearTimeout(timer);reject(error)})
  })
  const upgraded=await boardRequest(id,null,null,null,true)
  assert.equal(upgraded.overall.time.length,1)
  assert.equal(upgraded.overall.time[0].name,'ReflexCore')
  assert.equal(upgraded.overall.time[0].official,undefined)
  assert.equal(upgraded.ghosts.time,restored.time)
  assert.equal((await downloadLeader(id,'time',restored.time,upgraded.overall.time[0])).duration,time)
  // The trusted drift run is a different result with a different recording.
  assert.equal(upgraded.overall.drift[0].official,true)
  assert.equal(upgraded.ghosts.drift,undefined)
  assert.equal(upgraded.overall.drift.find(r=>!r.official).drift,drift)
  assert.equal((await boardRequest(id)).ghosts.drift,restored.drift)
})
