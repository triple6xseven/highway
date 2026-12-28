// Direct IEEE word evidence from the named, original JS Math implementation.
// The fixture is generated, not a reconstruction from the Swift algorithm.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
assert.equal(process.platform, 'linux')
assert.equal(process.arch, 'x64')
assert.equal(process.version, 'v24.24.0')
assert.equal(process.versions.v8, '13.6.233.17-node.66')
const view = new DataView(new ArrayBuffer(8))
function bits(x) {view.setFloat64(0,x);return view.getBigUint64(0)}
function number(x) {view.setBigUint64(0,x);return view.getFloat64(0)}
const hex = x => Number.isNaN(x) ? 'nan' : bits(x).toString(16).padStart(16,'0')
const rows=[]
function emit(op,x,y=0) {
  const z=op==='atan2'?Math.atan2(x,y):Math[op](x)
  rows.push([op,hex(x),hex(y),hex(z)].join(' '))
}
function unary(x) {
  if(Number.isFinite(x)&&Math.abs(x)<=128) {emit('sin',x);emit('cos',x)}
  emit('atan',x)
}
const edges=[0,-0,Number.MIN_VALUE,-Number.MIN_VALUE,Infinity,-Infinity,NaN,1,-1,
  number(0x3fc0436531b767c8n),128,-128,
  ...[0x3e40000000000000n,0x3fd3333300000000n,0x3fdc000000000000n,
      0x3fe6000000000000n,0x3fe9000000000000n,0x3fe921fb00000000n,
      0x3ff3000000000000n,0x3ff921fb00000000n,0x4002d97c00000000n,
      0x4003800000000000n,0x4410000000000000n].flatMap(b =>
      [-1n,0n,1n].flatMap(d=>[number(b+d),-number(b+d)]))]
for(let n=1;n<=81;n++) {
  const b=bits(n*Math.PI/2)
  for(const d of [-10000n,-1n,0n,1n,10000n]) {
    const x=number(b+d);edges.push(x,-x)
  }
}
for(const x of edges) unary(x)
for(const x of edges.slice(0,20)) for(const y of edges.slice(0,20)) emit('atan2',x,y)
let seed=0x8c4de36an
function word() {
  seed=(seed*1664525n+1013904223n)&0xffffffffn
  return seed
}
for(let n=0;n<10000;n++) {
  const x=(Number(word())/2**32)*256-128
  unary(x);emit('atan2',x,(Number(word())/2**32)*256-128)
  const raw=number((word()<<32n)|word())
  unary(raw);emit('atan2',raw,number((word()<<32n)|word()))
}
assert.equal(hex(Math.cos(number(0x3fc0436531b767c8n))), '3fefbdf72985d9e2')
writeFileSync(process.argv[2],rows.join('\n')+'\n')
console.log('NODE24_LINUX_X64_TRIG_ORACLE', rows.length)
