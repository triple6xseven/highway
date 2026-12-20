import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey,recordsRoute} from '../bridge/leaderboard.js'
import {activities} from '../src/city/atlas.js'
import {boardIds,cityBoardFor,cityScoring,cityVersion,validScore} from '../src/city/record-format.js'
import {boards,cityRecordKey,localBook} from '../src/city/records.js'

const origin='https://triple6xseven.github.io'
const base='https://test.invalid'
const storedCards=[
  ['pulse','pulse'],['sunrise','jump'],['orbital','radar'],['slalom','slalom'],
  ['drift','drift'],['long','jump'],['beam','radar'],['solstice','radar'],
  ['giant','radar'],['astral','radar'],['dawn','radar']
]
// These are historical URLs and cells, not another runtime allowlist.
const forecasts=['clear','rain','cycle','mist','mix']
const divisions=['standard','adrenaline']
const mountains=['descent1','ascent1','descent2','ascent2','ridgeDown2','ridgeUp2']

test('city event display, server validation and existing local records agree',()=>{
  assert.equal(cityVersion,4)
  assert.equal(cityScoring,1)
  assert.deepEqual(activities.filter(a=>a.card).map(a=>[a.id,a.card]),storedCards)
  for(const a of activities)assert.equal(cityBoardFor(a.id),a.card)
  assert.equal(cityBoardFor('missing'),'')
  const limits=[
    ['radar',100,5100],['pulse',2200,45000],['slalom',2550,120000],
    ['drift',5,30000],['flow',85,999999],['jump',80,9000]
  ]
  assert.deepEqual(boardIds,limits.map(([id])=>id))
  for(const [id,min,max] of limits){
    assert.equal(boards[id].min,min)
    assert.equal(boards[id].max,max)
    for(const n of [min,max])assert.ok(validScore(id,n))
    for(const n of [min-1,max+1,String(min),min+.25,null,Infinity])assert.ok(!validScore(id,n))
  }
  assert.equal(cityRecordKey,'highway.city.4.3.1')
  const raw=new Map([
    ['highway.city.4.3.1.stops','orbital,ridge10'],
    ['highway.city.4.3.1.combined',JSON.stringify({lists:{radar:[{name:'Kai',value:2100,car:'Kaido'}]},flight:650})]
  ])
  const book=localBook({getItem:key=>raw.get(key),setItem:(key,value)=>raw.set(key,value)})
  assert.deepEqual([...book.found],['orbital','ridge10'])
  assert.deepEqual(book.rank('radar'),[{name:'Kai',value:2100,car:'Kaido'}])
  assert.equal(book.flight,650)
})

test('matrix keeps City score/ghost URLs, old mountain board IDs and Durable Object groups',t=>{
  const today=22000
  t.mock.method(Date,'now',()=>today*86400000+1)
  const expect=(kind,weather,physics,id,accepted)=>{
    const suffix=id===undefined?'':'/'+id
    const key=`/records-v1/${kind}/${weather}/${physics}${suffix}`
    const url=new URL(base+key+'?scope=all&group=handling')
    const result=boardKey(url)
    assert.deepEqual(result,accepted?{kind,key,weather,physics,suffix,group:'/overall-v1/'+kind+suffix}:null,key)
  }
  const scoreIds=['radar','pulse','slalom','drift','flow','jump']
  const allSpots=[undefined,...activities.map(a=>a.id),'missing','__proto__','constructor','', 'orbital/extra']
  const cards=new Map(storedCards)
  for(const weather of forecasts)for(const physics of divisions){
    for(const kind of scoreIds)for(const spot of allSpots)expect(kind,weather,physics,spot,spot===undefined||cards.get(spot)===kind)
    for(const kind of mountains){
      for(let index=0;index<=10;index++)expect(kind,weather,physics,String(index),index<8)
      for(const path of [undefined,'','-1','01','1.0','+1','1/extra','%31'])expect(kind,weather,physics,path,false)
    }
    for(const day of [today,today-1,today-2,today+1,undefined])
      expect('daily',weather,physics,day,day===today||day===today-1)
  }
  for(const kind of [...scoreIds,...mountains,'daily','wrong'])for(const weather of ['snow','invalid','']){
    expect(kind,weather,'standard',undefined,false)
    expect(kind,'clear','pro',undefined,false)
  }
})

test('a scored spot still reaches its existing object for read, write and preflight',async()=>{
  for(const [spot,kind] of storedCards){
    const hits=[]
    const namespace={getByName(name){hits.push(name);return {fetch(req){
      hits.push(req.method,req.url)
      return new Response('fixture')
    }}}}
    const url=new URL(base+`/records-v1/${kind}/clear/standard/${spot}?scope=all`)
    const request=(method,cors)=>new Request(url,{method,headers:cors?{Origin:origin}:{}})
    const preflight=recordsRoute(request('OPTIONS',true),namespace,url)
    assert.equal(preflight.status,204)
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin)
    assert.equal(recordsRoute(request('POST',false),namespace,url).status,403)
    assert.equal(await recordsRoute(request('GET'),namespace,url).text(),'fixture')
    assert.equal(await recordsRoute(request('POST',true),namespace,url).text(),'fixture')
    assert.deepEqual(hits,['/overall-v1/'+kind+'/'+spot,'GET',url.href,'/overall-v1/'+kind+'/'+spot,'POST',url.href])
  }
})
