// Fixture-only readback. The independent original-JS regeneration is export.mjs --check.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const ids=[133,134,135,136,151,154,169,170,171,187,188,189,190],westIDs=[169,170,171,187,188,189]
const blob=readFileSync(new URL('./terrain-helios-13.json',import.meta.url))
const pack=fileURLToPath(new URL('../../package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz',import.meta.url))
const west=execFileSync('tar',['-xOf',pack,'CityPracticeAdvancedAssetsV1/terrain-west.json'])
const digest=b=>createHash('sha256').update(b).digest('hex')
const bytes=v=>Buffer.from(JSON.stringify(v)+'\n')
assert.equal(digest(west),'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8')
const canonical=JSON.parse(west),f=JSON.parse(blob),idsOf=(list,key)=>list.map(r=>r[key])
const wrap=n=>n-2160*Math.floor((n+1080)/2160)
const owner=(x,z)=>Math.floor((wrap(x)+1080)/120)+18*Math.floor((wrap(z)+1080)/120)
const heightData=t=>Buffer.from(t.heights,'base64')
const hull=.135+Math.max(...[[2.38,1.14],[1.21,.44],[2.67,.95],[2.65,1.76]].map(([l,w])=>Math.hypot(l-.135,w-.135)))+1e-6

function validate(data){
  const {schema,tiles,staticRecords,streetRecords,...meta}=data
  const {schema:oldSchema,tiles:oldTiles,staticRecords:_s,streetRecords:_p,...oldMeta}=canonical
  assert.equal(schema,3,'schema');assert.deepEqual(meta,oldMeta,'source metadata')
  assert.deepEqual(idsOf(tiles,'id'),ids,'tile ownership')
  assert.deepEqual([staticRecords.length,streetRecords.length],[67,508],'record count')
  const staticIDs=new Set(),streetIDs=new Set(),byID=new Map(),edges=[]
  for(const t of tiles){
    const c=t.id%18,r=Math.floor(t.id/18),cx=t.x+60,cz=t.z+60
    assert.deepEqual([t.x,t.z,t.region,t.seed],[120*c-1080,120*r-1080,4,(cx+660)/120+12*(cz+660)/120],'tile coordinates')
    assert.deepEqual(t.pool,oldTiles.find(o=>o.id===t.id)?.pool??null,'pool')
    assert.deepEqual(t.floorRamps,[],'floor scope')
    const h=heightData(t);assert.equal(h.length,6724,'height word count');assert.equal(h.toString('base64'),t.heights,'canonical height encoding')
    for(let i=0;i<1681;i++){const n=h.readFloatLE(i*4);assert(Number.isFinite(n)&&n>=-100&&n<=200,'height bounds')}
    byID.set(t.id,h)
    const owned=staticRecords.filter(o=>owner(o.x,o.z)===t.id)
    const nearby=staticRecords.filter(o=>Math.abs(wrap(o.x-cx))<65+o.w/2&&Math.abs(wrap(o.z-cz))<65+o.d/2)
    assert.deepEqual(t.staticOwned,idsOf(owned,'serial'),'static owned')
    assert.deepEqual(t.staticNearby,idsOf(nearby,'serial'),'static nearby')
    t.staticNearby.forEach(n=>staticIDs.add(n))
    const masks=new Array(16).fill(0)
    for(const o of nearby){
      const dx=wrap(o.x-cx)+60,dz=wrap(o.z-cz)+60,trim=o.kind==='tower' ? .21 : 0,w=hull+o.w/2+trim,d=hull+o.d/2+trim
      for(let j=Math.max(0,Math.floor((dz-d)/7.5));j<=Math.min(15,Math.floor((dz+d)/7.5));j++)
        for(let i=Math.max(0,Math.floor((dx-w)/7.5));i<=Math.min(15,Math.floor((dx+w)/7.5));i++)masks[j]|=1<<i
    }
    assert.deepEqual(t.wallRows,masks,'wall mask')
    const sites=streetRecords.filter(o=>owner(o.x,o.z)===t.id)
    assert.deepEqual(t.streetOwned,idsOf(sites,'id'),'street owned');t.streetOwned.forEach(n=>streetIDs.add(n))
    const bins=Array.from({length:36},()=>[])
    for(const o of streetRecords){
      const range=o.kind==='railing'?5.31:5;assert.equal(o.queryRange,range,'query range')
      for(const dx of [-range,range])for(const dz of [-range,range]){
        const i=Math.floor((wrap(o.x+dx)+1080)/20)-6*c,j=Math.floor((wrap(o.z+dz)+1080)/20)-6*r
        if(i>=0&&i<6&&j>=0&&j<6&&!bins[j*6+i].includes(o.id))bins[j*6+i].push(o.id)
      }
    }
    assert.deepEqual(t.contactBins,bins,'contact bins');t.contactBins.flat().forEach(n=>streetIDs.add(n))
  }
  assert.deepEqual(idsOf(staticRecords,'serial'),[...staticIDs].sort((a,b)=>a-b),'exact static closure')
  assert.deepEqual(idsOf(streetRecords,'id'),[...streetIDs].sort((a,b)=>a-b),'exact street closure')
  for(const [id,a] of byID)for(const d of [1,18]){
    const b=byID.get(id+d);if(!b)continue;edges.push([id,id+d])
    for(let i=0;i<41;i++){
      const ai=d===1?i*41+40:1640+i,bi=d===1?i*41:i
      assert.equal(a.readUInt32LE(4*ai),b.readUInt32LE(4*bi),'seam words')
    }
  }
  const old=tiles.filter(t=>westIDs.includes(t.id)),s=new Set(old.flatMap(t=>t.staticNearby)),p=new Set(old.flatMap(t=>[...t.streetOwned,...t.contactBins.flat()]))
  const projection={...data,schema:oldSchema,tiles:old,staticRecords:staticRecords.filter(o=>s.has(o.serial)),streetRecords:streetRecords.filter(o=>p.has(o.id))}
  assert(bytes(projection).equals(west),'byte-identical legacy projection')
  assert.equal(digest(bytes(data)),'deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529','exact source bytes')
  return {edges:edges.length,seamWords:edges.length*41,oldBytes:west.length}
}
assert(bytes(f).equals(blob),'canonical JSON encoding')
const metrics=validate(f)
const flip=(tile,i)=>{const a=heightData(tile);a.writeUInt32LE((a.readUInt32LE(4*i)^1)>>>0,4*i);tile.heights=a.toString('base64')}
const cases=[
  [v=>{v.schema=2},/schema/],
  [v=>{v.sourceRevision='0'.repeat(40)},/source metadata/],
  [v=>{v.tiles.splice(1,1)},/tile ownership/],
  [v=>{v.tiles[3].id=152},/tile ownership/],
  [v=>{v.tiles[0].pool=v.tiles.find(t=>t.id===170).pool},/pool/],
  [v=>{v.tiles[0].floorRamps=[0]},/floor scope/],
  [v=>{v.tiles[0].staticNearby.reverse()},/static nearby/],
  [v=>{v.tiles[0].wallRows[0]^=1},/wall mask/],
  [v=>{v.tiles[0].contactBins.find(b=>b.length).pop()},/contact bins/],
  [v=>{v.streetRecords.pop()},/record count/],
  [v=>{v.staticRecords.find(o=>o.rail).rail.gate.id='ridge15'},/legacy projection/],
  [v=>flip(v.tiles[0],40+4*41),/seam words/],
  [v=>flip(v.tiles[0],42),/exact source bytes/]
]
for(const [mutate,why] of cases){
  const changed=structuredClone(f);mutate(changed)
  assert.throws(()=>validate(changed),why)
}
console.log('HELIOS_X36_ARCHIVE_READBACK',JSON.stringify({...metrics,negativeControls:cases.length}))
