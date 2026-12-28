import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {comparePoseOracles,qualifyPoseOracle,requireExactBytes,verifyPinnedBytes,geometryTolerance} from './compare-pose-oracles.mjs'

const bytes=await readFile(new URL('./PoseVectors.json',import.meta.url))
const manifest=JSON.parse(await readFile(new URL('../PoseSource.json',import.meta.url),'utf8'))
const pin=manifest.fixture,reference=JSON.parse(bytes)
const bank=reference.city.findIndex(r=>r.expected?.banked===true&&Math.abs(r.expected.bank)>.001)
const ridge=reference.city.findIndex(r=>r.location&&!r.expected?.banked)
const branch=reference.city.findIndex(r=>r.location?.corridor?.splitID>=0)
const deferred=reference.city.findIndex(r=>r.deferred?.length)
const rejected=reference.city.findIndex(r=>r.expected===null)
const ordered=reference.cityOrder[0].rows.findIndex(r=>r.accepted===false)
assert([bank,ridge,branch,deferred,rejected,ordered].every(i=>i>=0))
const changed=(mutate)=>{const copy=structuredClone(reference);mutate(copy);return copy}
const encode=doc=>Buffer.from(JSON.stringify(doc)+'\n')
const alterBank=(doc,delta)=>{
  const row=doc.city[bank];row.expected.bank+=delta;row.location.bank=row.expected.bank
}

test('canonical source fixture and exact baseline, immutable byte/hash checks',()=>{
  verifyPinnedBytes(bytes,pin)
  const stats=qualifyPoseOracle(bytes,bytes,pin,pin.referenceHost)
  assert.equal(stats.byteIdentical,true);assert.equal(stats.differentDerived,0);assert.equal(stats.maxDelta,0)
  assert(stats.equalLeaves>60_000&&stats.derivedLeaves>5_000)
  const corrupt=Buffer.from(bytes);corrupt[corrupt.length-1]^=1
  assert.throws(()=>verifyPinnedBytes(corrupt,pin),/canonical fixture SHA-256/)
  assert.throws(()=>verifyPinnedBytes(bytes.subarray(0,-1),pin),/canonical fixture byte count/)
  assert.throws(()=>requireExactBytes(bytes,corrupt,'exact resource'),/byte 1340779 differs/)
})
test('small analytic bank differences pass only supported Mac comparison and give exact paths/max',()=>{
  const doc=changed(d=>alterBank(d,1e-15)),generated=encode(doc)
  const stats=qualifyPoseOracle(bytes,generated,pin,pin.comparisonHost)
  assert.equal(stats.byteIdentical,false);assert.equal(stats.differentDerived,2)
  assert(stats.maxDelta>0&&stats.maxDelta<=geometryTolerance)
  assert.deepEqual(stats.firstDifferences.map(r=>r.path),[`$.city[${bank}].expected.bank`,`$.city[${bank}].location.bank`])
  assert.equal(stats.maxPath,`$.city[${bank}].expected.bank`)
  assert.throws(()=>qualifyPoseOracle(bytes,generated,pin,pin.referenceHost),/non-qualified host oracle/)
  assert.throws(()=>qualifyPoseOracle(bytes,generated,pin,{...pin.comparisonHost,node:'v99.0.0'}),/non-qualified host oracle/)
  assert.throws(()=>qualifyPoseOracle(bytes,Buffer.from(JSON.stringify(reference,null,1)+'\n'),pin,pin.comparisonHost),/without a derived numeric witness/)
})
test('tiny finite derived location deltas are limited to explicitly listed fields',()=>{
  const doc=changed(d=>{d.city[ridge].location.along+=1e-12;d.city[ridge].location.floor+=1e-12;d.city[branch].location.corridor.min+=1e-12})
  const stats=comparePoseOracles(reference,doc)
  assert.equal(stats.differentDerived,3);assert.equal(stats.maxDelta<=geometryTolerance,true)
  assert(stats.firstDifferences.some(r=>r.path===`$.city[${branch}].location.corridor.min`))
})
test('geometry drift over the independent numeric gate fails at the precise field',()=>{
  assert.throws(()=>comparePoseOracles(reference,changed(d=>alterBank(d,geometryTolerance*2))),/expected\.bank: derived geometry delta .* exceeds/)
  assert.throws(()=>comparePoseOracles(reference,changed(d=>{d.city[ridge].location.floor+=geometryTolerance*2})),/location\.floor: derived geometry delta .* exceeds/)
  assert.throws(()=>comparePoseOracles(reference,changed(d=>{d.city[branch].location.corridor.max+=geometryTolerance*2})),/corridor\.max: derived geometry delta .* exceeds/)
  assert.throws(()=>comparePoseOracles(reference,changed(d=>{d.city[bank].expected.bank+=1e-15})),/inconsistent Orbital bank witnesses/)
})
test('wire raw bytes and every authored quantized/discrete word stay exact, even below numeric tolerance',()=>{
  const cases=[
    [d=>{d.road[0].raw+=' '},/\.road\[0\]\.raw: exact/],
    [d=>{d.city[ridge].raw=d.city[ridge].raw.replace('"warp":0','"warp":1')},/\.raw: exact/],
    [d=>{d.city[ridge].expected.x+=1e-12},/expected\.x: exact numeric/],
    [d=>{d.city[ridge].expected.ridge+=1},/expected\.ridge: exact numeric/],
    [d=>{d.city[0].expected.bank=1e-12},/expected\.bank: exact numeric/],
    [d=>{d.road[0].expected.x=1e-12},/expected\.x: exact numeric/],
    [d=>{d.city[branch].location.corridor.splitID+=1},/corridor\.splitID: exact numeric/],
    [d=>{d.city[branch].location.corridor.lane+=1},/corridor\.lane: exact numeric/],
    [d=>{d.cityOrder[0].rows[ordered].previousSeq+=1},/previousSeq: exact numeric/],
    [d=>{d.cityOrder[0].rows[ordered].accepted=true},/accepted: exact value/],
    [d=>{d.city[rejected].expected=structuredClone(d.city[0].expected)},/expected: exact value or acceptance changed/],
    [d=>{d.city[ridge].expected=null},/expected: exact value or acceptance changed/],
    [d=>{d.city[deferred].deferred.pop()},/deferred: array length changed/],
    [d=>{d.city[deferred].deferred[0]='differentEffect'},/deferred\[0\]: exact value/],
    [d=>{d.city[ridge].location.unexpected=1e-12},/location: object keys changed/],
    [d=>{delete d.city[ridge].location.side},/location: object keys changed/],
    [d=>{d.city.pop()},/\.city: array length changed/],
    [d=>{d.source='changed'},/\.source: exact value/],
  ]
  for(const [mutate,match] of cases)assert.throws(()=>comparePoseOracles(reference,changed(mutate)),match)
})
test('non-finite derived values never compare equal or pass a tolerance',()=>{
  for(const bad of [NaN,Infinity,-Infinity,'0.5',null]){
    const doc=changed(d=>{d.city[ridge].location.floor=bad})
    assert.throws(()=>comparePoseOracles(reference,doc),/location\.floor: non-finite or numeric type changed/)
  }
  const both=changed(d=>{d.city[bank].location.bank=Infinity;d.city[bank].expected.bank=Infinity})
  assert.throws(()=>comparePoseOracles(both,both),/expected\.bank: non-finite/)
})
