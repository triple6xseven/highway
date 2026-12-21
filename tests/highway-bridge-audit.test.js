import test from 'node:test'
import assert from 'node:assert/strict'
import {boardKey,records} from '../bridge/leaderboard.js'

const url=new URL('https://test.invalid/records-v1/slalom/clear/standard?scope=all&group=handling')
const board=boardKey(url)
function fixture(){
  const data=new Map()
  const tx={
    async get(k){
      if(Array.isArray(k))return new Map(k.filter(key=>data.has(key)).map(key=>[key,structuredClone(data.get(key))]))
      return structuredClone(data.get(k))
    },
    async put(k,v){data.set(k,structuredClone(v))},
    async delete(k){data.delete(k)}
  }
  const db={...tx,transaction:fn=>fn(tx)}
  const read=async()=> (await records(db,new Request(url),board.kind,board)).json()
  const post=async score=>(await records(db,new Request(url,{method:'POST',body:JSON.stringify(score)}),board.kind,board)).json()
  return {data,db,read,post}
}

test('matching City metadata completes a legacy card without moving a tied first finisher',async()=>{
  const {post,data}=fixture()
  await post({name:'Mika',value:4200,car:'Kaido'})
  await post({name:'Nori',value:4200,handling:'sport'})
  // A new model on the same time does not identify the original run.
  await post({name:'MIKA',value:4200,car:'Riot',handling:'pro'})
  assert.equal(data.get('clear/standard')[0].handling,undefined)
  await post({name:'MIKA',value:4200,car:'Kaido',handling:'pro'})
  await post({name:'NORI',value:4200,car:'Kaido',handling:'pro'})
  assert.equal(data.get('clear/standard')[1].car,undefined)
  await post({name:'NORI',value:4200,car:'Kaido',handling:'sport'})
  for(const key of ['clear/standard','handling/standard','overall']){
    assert.deepEqual(data.get(key).map(({name,car,handling})=>[name,car,handling]),[
      ['Mika','Kaido','pro'],['Nori','Kaido','sport']
    ])
  }
  // With neither field stored, enrichment must not send first place to
  // the back of an equal-score group in the original class standings.
  const second=fixture()
  await second.post({name:'Aya',value:4300})
  await second.post({name:'Kai',value:4300})
  await second.post({name:'AYA',value:4300,handling:'sport',car:'Kaido'})
  assert.deepEqual(second.data.get('clear/standard').map(r=>r.name),['Aya','Kai'])
})

test('cold handling reads return class, world and film index from the same commit',async()=>{
  const {post,read,db,data}=fixture()
  await post({name:'Mika',value:4300,car:'Kaido',handling:'pro'})
  // Persisted scores from before the first handling-specific table read.
  data.delete('handling/standard')
  data.set('filmIndex',{ids:{value:'old-film'},offers:{}})
  data.set('film:old-film',new ArrayBuffer(8))
  const get=db.get
  let reads=0
  db.get=async k=>{
    const snapshot=await get(k)
    if(++reads===1)await post({name:'Nori',value:4100,car:'Kaido',handling:'sport'})
    return snapshot
  }
  const cold=await read()
  assert.equal(cold.rows[0].name,'Nori')
  assert.equal(cold.overall[0].name,'Nori')
  assert.deepEqual(cold.ghosts,{})
  assert.deepEqual(await read(),cold)
  assert.equal(reads,2,'each request starts with just one batched read')
})
