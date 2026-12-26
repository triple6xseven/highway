import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey,importBoards,records,recordsRoute} from '../bridge/leaderboard.js'
import {globalPassSuffix,mountainRoutes,isSharedPass} from '../src/mountain-contract.js'
import {ghostHeader,poseSize,readTape,readLocalPassTape,stampTape,storePose} from '../src/world-ghost.js'
import {passTable,forecasts} from '../src/pass-standings.js'

const origin='https://triple6xseven.github.io',base='https://records.test/records-v1/'

test('all 17 standalone and all 17 native City passes have isolated Global boards both ways',()=>{
  let original=0,versioned=0
  for(const route of mountainRoutes)for(const city of [false,true])for(const direction of [1,-1]){
    const {index,layout}=route,kind=passTable(direction,city),suffix=globalPassSuffix(kind,index)
    if(city&&route.pose===null){assert.equal(suffix,null);continue}
    const groups=new Set()
    for(const weather of forecasts)for(const physics of ['standard','adrenaline']){
      const prefix=base+[kind,weather,physics].join('/')+'/'
      const b=boardKey(new URL(prefix+suffix))
      assert.equal(b.group,'/overall-v1/'+kind+'/'+suffix)
      assert.equal(b.key,new URL(prefix+suffix).pathname)
      groups.add(b.group)
      if(!isSharedPass(index)){
        assert.equal(suffix,index+'/layout'+layout)
        assert.equal(b.layout,layout)
        assert.equal(boardKey(new URL(prefix+index)),null)
        assert.equal(boardKey(new URL(prefix+index+'/layout'+(layout-1))),null)
      }else assert.equal(suffix,String(index))
    }
    assert.equal(groups.size,1)
    if(isSharedPass(index))original++;else versioned++
  }
  assert.equal(original,32)
  assert.equal(versioned,36)
  for(const kind of ['ascent1','descent1'])for(let i=8;i<17;i++)assert.equal(globalPassSuffix(kind,i),null)
  for(const kind of ['ridgeUp2','ridgeDown2'])for(const i of [15]){
    assert.equal(boardKey(new URL(base+kind+'/clear/standard/'+i+'/layout2')),null)
  }
})

// Deliberately isolated: exercise the exact public HTTP router, transaction
// and film-download functions. No URL in this fixture is ever fetched.
function namespace(){
  const stores=new Map()
  return {stores,getByName(name){
    if(!stores.has(name)){
      const data=new Map(),storage={
        get:key=>Array.isArray(key)?new Map(key.filter(k=>data.has(k)).map(k=>[k,structuredClone(data.get(k))])):structuredClone(data.get(key)),
        put:(k,v)=>data.set(k,structuredClone(v)),delete:k=>data.delete(k),transaction:fn=>fn(storage)
      }
      stores.set(name,{fetch:async req=>{
        const board=boardKey(new URL(req.url))
        await importBoards(storage,{getByName:()=>assert.fail('versioned routes have no old room to import')},board)
        return records(storage,req,board.kind,board)
      }})
    }
    return stores.get(name)
  }}
}
function complete(kind,index){
  const time=96000,drift=321,step=200,poses=time/step+1
  const p={v:25,steer:0,roll:0,brake:0},variant=1,weather='rain',handling='sport'
  const bytes=new Uint8Array(ghostHeader+poseSize*poses),view=new DataView(bytes.buffer)
  for(let n=0;n<poses;n++)storePose(view,ghostHeader+n*poseSize,n*5,0,0,0,0,p)
  stampTape(bytes,{kind,index,variant,duration:time,step,points:drift,weather,handling})
  return {bytes,row:{time,drift,weather,handling,name:'Fixture',car:'Kaido'}}
}

test('two isolated clients share new ranked finishes and their matching winner film, not private or previous-layout films',async()=>{
  for(const [kind,index] of [['descent2',14],['descent2',15],['descent2',16],['ridgeDown2',14],['ridgeDown2',15],['ridgeUp2',15],['ridgeUp2',10]]){
    const env=namespace(),id=kind+'/rain/standard/'+globalPassSuffix(kind,index)
    const {bytes,row}=complete(kind,index),layout=mountainRoutes[index].layout
    const req=(id,qs='',body,grant)=>{
      const url=new URL(base+id+'?'+qs),options=body?{method:'POST',headers:{Origin:origin,...grant&&{'X-Run':grant}},body}:{}
      return recordsRoute(new Request(url,options),env,url)
    }
    const before=await req(id,'scope=all&group=handling')
    assert.deepEqual((await before.json()).overall,{time:[],drift:[]})
    const write=await req(id,'scope=all&group=handling&capture=1',JSON.stringify(row))
    const {grant,overall}=await write.json()
    assert(grant&&overall.time[0].name===row.name&&overall.drift[0].drift===row.drift)
    assert.equal(bytes[24],0x47)
    assert(readTape(bytes.buffer,kind,index,row,layout))
    assert.equal(readTape(bytes.buffer,kind,index,row),null)
    assert.equal(readLocalPassTape(bytes.buffer,kind,index,row),null)
    for(const [marker,markerLayout] of [[0x4c,layout],[0x47,layout-1],[0,0]]){
      const other=bytes.slice();other[24]=marker;other[25]=markerLayout
      assert.equal((await req(id,'ghost=put',other,grant)).status,400)
    }
    const {ghosts}=await (await req(id,'ghost=put',bytes,grant)).json()
    assert(ghosts.time&&ghosts.time===ghosts.drift)
    const viewer=id.replace('/rain/standard/','/clear/adrenaline/')
    const read=await (await req(viewer,'scope=all&group=handling')).json()
    assert.equal(read.overall.time[0].name,row.name)
    assert.deepEqual(read.rows,{time:[],drift:[]})
    assert.equal(read.ghosts.drift,ghosts.time)
    const clip=await req(viewer,'ghost=drift&id='+ghosts.drift)
    assert(readTape(await clip.arrayBuffer(),kind,index,read.overall.drift[0],layout))
    assert.equal(env.stores.size,1,'class and overall snapshots share a single layout-specific DO')
    assert.equal((await req(id.replace('layout'+layout,'layout'+(layout-1)))).status,404)
  }
})
