import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey,records} from '../bridge/leaderboard.js'
import {readTape} from '../src/world-ghost.js'
import {StreetRecorder} from '../src/leader-recorder.js'
import {carAt} from '../src/city/record-identity.js'
import {capturedFinish,filmMax,finishMax,cleanGhostFinish,packGhostFilm,unpackGhostFilm} from '../src/ghost-finish.js'
import {boardRequest,downloadLeader} from '../src/leader-network.js'
import {leaderReplay} from '../src/replay/leader.js'

const id='jump/clear/standard',url='https://invalid.test/records-v1/'+id,board=boardKey(new URL(url))
const card={name:'NOVA',car:carAt(1),value:1000,handling:'sport'}
const look=Object.freeze({v:1,variant:1,color:0x23113a,rims:0xffbe5c,stripe:true,kit:0x900,plate:'НOЧЬ',
  art:'[[27,0,500,500,60,0,255],[16,3,200,600,30,0,16777215,"ВОЛНА"]]',nitroLook:{color:0x22ffaa,effect:'stars'}})
function clip(){
  const g={handling:'sport',warps:0,player:{variant:1,x:0,z:0,v:12,steer:0,roll:0,brake:0}},r=new StreetRecorder(()=>cleanGhostFinish(look,1))
  for(let i=0;i<21;i++){g.time=i*.05;g.player.nitro=+(i>=5&&i<14);g.player.z=-i*.6;r.tick(g)}
  return r.finish(g,'jump',1000)
}
function memory(){
  const rows=new Map(),storage={
    get:k=>Array.isArray(k)?new Map(k.filter(i=>rows.has(i)).map(i=>[i,structuredClone(rows.get(i))])):structuredClone(rows.get(k)),
    put:(k,v)=>rows.set(k,structuredClone(v)),delete:k=>rows.delete(k),transaction:f=>f(storage)
  }
  return {rows,storage}
}
const auth=(q,opts={})=>new Request(url+'?'+q,opts)
test('bounded appearance envelope binds variant, carries actual editable art, and cannot change the filmed boost or score',()=>{
  const tape=clip(),envelope=packGhostFilm(tape,capturedFinish(tape)),entry={...card,weather:'clear'}
  const packet=unpackGhostFilm(envelope.buffer)
  assert.deepEqual(packet.appearance,look)
  assert.deepEqual(new Uint8Array(packet.bytes),tape)
  assert.equal(unpackGhostFilm(tape.buffer).appearance,null)
  const trace=readTape(packet.bytes,'jump',null,entry)
  assert.equal(readTape(envelope.buffer,'jump',null,entry),null,'raw reader never validates extension as poses')
  assert.equal(readTape(packet.bytes,'jump',null,{...entry,value:999}),null)
  const replay=leaderReplay({...trace,appearance:packet.appearance})
  assert.deepEqual(replay.scene.recordedAppearance,look)
  for(const [ms,power] of [[0,0],[300,1],[850,0],[300,1]])assert.equal(replay.read(ms/1000).player.nitro,power)
  assert.equal(leaderReplay(trace).scene.recordedAppearance,null)
  for(const patch of [{v:2},{variant:0},{power:1},{color:-1},{rims:0x1000000},{kit:0x808},{plate:'\nNOVA'},
    {art:'<svg />'},{art:'1AAAA'},{art:'x'.repeat(finishMax+1)},{art:'[[99,0,500,500,60,0,255]]'},{nitroLook:{color:4,effect:'engine'}}])
    assert.equal(packGhostFilm(tape,{...look,...patch}),null)
  for(const bad of [envelope.slice(0,40),new Uint8Array(filmMax+1)])assert.equal(unpackGhostFilm(bad.buffer),null)
  const switched=envelope.slice();switched[8+6]=0
  assert.equal(unpackGhostFilm(switched.buffer),null)
  assert.equal(capturedFinish(tape.slice()),null,'new bytes have no implied finish')
})
test('new worker binds optional finish to one winning film; legacy client still gets original HWG1 without a second request',async t=>{
  const {rows,storage}=memory(),paths=[]
  t.mock.method(globalThis,'fetch',(address,init={})=>{
    const req=new Request(address,init),params=new URL(address).searchParams
    paths.push([req.method,params.get('ghost'),params.get('appearance')])
    return records(storage,req,'jump',board)
  })
  const tape=clip()
  let done
  const ack=new Promise(resolve=>{done=resolve}),rank=await boardRequest(id,card,tape,done)
  assert.equal(rank.appearanceFormat,1)
  const film=(await ack).value,leader=rank.overall[0]
  assert.deepEqual(rows.get('look:'+film),look)
  const plain=await records(storage,auth('ghost=value&id='+film),'jump',board)
  assert.deepEqual(new Uint8Array(await plain.arrayBuffer()),tape)
  const decorated=await downloadLeader(id,'value',film,leader)
  assert.deepEqual(decorated.appearance,look)
  assert.equal(decorated.sample(300,{}).nitro,1)
  assert.deepEqual(paths,[['POST',null,null],['POST','put','1'],['GET','value','1']])
  await boardRequest(id,{...card,value:1250})
  assert.equal(rows.has('look:'+film),false)
  assert.equal(rows.has('film:'+film),false)
  assert.equal((await records(storage,auth('ghost=value&id='+film+'&appearance=1'),'jump',board)).status,404)
})
test('old worker grant: do not send decoration or expose a future garage look for a historical clip',async t=>{
  const tape=clip(),calls=[],grant='00000000-0000-0000-0000-000000000001'
  t.mock.method(globalThis,'fetch',async(address,opts={})=>{
    const params=new URL(address).searchParams
    if(!params.has('ghost'))return Response.json({grant})
    if(params.get('ghost')==='put'){
      calls.push(params.has('appearance'))
      assert.equal(opts.headers['X-Run'],grant)
      assert.deepEqual(new Uint8Array(await new Response(opts.body).arrayBuffer()),tape)
      return Response.json({ghosts:{value:grant}})
    }
    return new Response(tape)
  })
  let done;const ack=new Promise(resolve=>{done=resolve})
  await boardRequest(id,card,tape,done);await ack
  assert.deepEqual(calls,[false])
  assert.equal((await downloadLeader(id,'value',grant,{...card,weather:'clear'})).appearance,null)
})
test('untrusted extension does not burn grant, displace leader, or launder wrong score',async()=>{
  const {storage,rows}=memory(),q='scope=all&capture=1',leader=await (await records(storage,auth(q,{method:'POST',body:JSON.stringify(card)}),'jump',board)).json()
  const tape=clip(),valid=packGhostFilm(tape,look),forged=valid.slice()
  new DataView(forged.buffer).setUint32(8+12,999)
  const put=body=>records(storage,auth('ghost=put&appearance=1',{method:'POST',body,headers:{'X-Run':leader.grant}}),'jump',board)
  for(const [packet,status] of [[valid.slice(0,-1),400],[tape,400],[forged,400],[new Uint8Array(filmMax+1),413]]){
    assert.equal((await put(packet)).status,status)
    assert.equal(rows.get('filmIndex').offers.value.grant,leader.grant)
    assert.deepEqual(rows.get('filmIndex').ids,{})
  }
  assert.equal((await put(valid)).status,200)
  assert.equal((await put(valid)).status,409)
})
