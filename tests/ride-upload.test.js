import test from 'node:test'
import assert from 'node:assert/strict'
import {storage} from './ride-fixture.js'
import inbox from '../diagnostics/worker.js'
import {version,endpoint,columns,summaryColumns,spikeColumns,limit,maxWindows,maxSpikes} from '../diagnostics/format.js'

function payload(n,windows=1,spikes=0){
  const summary=summaryColumns.map(()=>1)
  const meta=[version,n.toString(16).padStart(32,'0'),'abcdfe678',summary]
  const row=columns.map((_,i)=>i%5?123:-4),slow=spikeColumns.map(()=>null)
  return [meta,Array(windows).fill(row),Array(spikes).fill(slow)].map(x=>JSON.stringify(x)).join('\n')
}
const send=(RIDES,body,overrides={},method='POST')=>inbox.fetch(new Request(endpoint,{method,body,headers:{
  'Origin':'https://triple6xseven.github.io','Content-Type':'application/x-ndjson',
  'Content-Length':String(body?.length||0),...overrides}}),{RIDES})
test('ride inbox keeps five complete reports and acknowledges a retry without rotating again',async t=>{
  const db=storage()
  t.after(db.close)
  for(let n=1;n<=5;n++)assert.equal((await send(db,payload(n))).status,200)
  assert.deepEqual(db.keys(),[1,2,3,4,5])
  const receipt=await (await send(db,payload(6))).json()
  assert.deepEqual(db.keys(),[2,3,4,5,6])
  assert.deepEqual(await (await send(db,payload(6))).json(),receipt)
  assert.deepEqual(db.keys(),[2,3,4,5,6])
  assert.deepEqual(Object.keys(receipt).sort(),['serial','stored'])
  for(const sample of [payload(7).replace('123','"chat"'),payload(7)+'\n[]',payload(7).replace('123,',''),payload(7).replace('123','01')]){
    assert.ok((await send(db,sample)).status>=400)
  }
  assert.deepEqual(db.keys(),[2,3,4,5,6])
})
test('only explicit bounded uploads from the game pass, with no public download',async t=>{
  const db=storage()
  t.after(db.close)
  assert.equal((await send(db,undefined,{},'GET')).status,405)
  assert.equal((await send(db,undefined,{},'OPTIONS')).status,204)
  assert.equal((await send(db,payload(1),{Origin:'https://example.net'})).status,403)
  assert.equal((await send(db,payload(1),{'Content-Length':String(limit+1)})).status,413)
  assert.equal((await send(db,payload(1),{'Content-Type':'text/plain'})).status,415)
  assert.deepEqual(db.keys(),[])
  const full=payload(2,maxWindows,maxSpikes).replaceAll('123,123,123,123','12,12,12,12')
  assert.ok(full.length<limit&&full.length>limit*.8)
  assert.equal((await send(db,full)).status,200)
  assert.deepEqual(db.keys(),[2])
})
