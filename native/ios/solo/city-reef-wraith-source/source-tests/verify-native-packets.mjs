import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [root,dir]=process.argv.slice(2)
const T=await import(pathToFileURL(path.resolve(root,'node_modules/three/build/three.module.js')))
assert.equal(T.REVISION,'187')
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=fs.readFileSync(path.join(dir,'wraith-native-frames.json'))
const rows=JSON.parse(bytes);const specs=JSON.parse(fs.readFileSync(path.join(dir,'wraith-source.json'))).orderedTapes
const byRoute=new Map
for(const spec of specs){
 const b=fs.readFileSync(path.join(dir,spec.label+'.wraith.bin'));assert.equal(sha(b),spec.sha)
 let p=0;const offset=[];while(p<b.length){offset.push(p);p+=64+(b.readUInt32LE(p+48)+b.readUInt32LE(p+52))*64}
 assert.equal(p,b.length);assert.equal(offset.length,spec.rows);byRoute.set(spec.label,{b,offset})
}
const word=x=>{const b=new ArrayBuffer(4);new Float32Array(b)[0]=x;return new Uint32Array(b)[0]}
let visible=0,hidden=0,uniformWords=0,matrixWords=0,sourceClock=0
for(const f of rows){
 const {b,offset}=byRoute.get(f.route),o=offset[f.tick]
 const seconds=b.readDoubleLE(o),tide=b.readDoubleLE(o+8),depth=b.readDoubleLE(o+16),ox=b.readDoubleLE(o+24),oz=b.readDoubleLE(o+32),station=b.readDoubleLE(o+40)
 const n=b.readUInt32LE(o+48),far=b.readUInt32LE(o+52),dust=b.readUInt32LE(o+56),shown=b.readUInt32LE(o+60)===1
 assert.equal(f.wraithCommittedSeconds,seconds);assert.equal(f.wraithTide,tide);assert.equal(f.wraithStation,station);sourceClock+=3
 assert.equal(word(f.wraithRawDepth),word(depth))
 assert.equal(f.wraithVisible,shown);assert.equal(f.wraithDust,dust)
 assert.equal(f.wraithNear.length,n*16);assert.equal(f.wraithFar.length,far*16)
 const words=f.wraithNear.concat(f.wraithFar)
 for(let j=0;j<words.length;j++){assert.equal(words[j],b.readUInt32LE(o+64+4*j));matrixWords++}
 if(!shown){hidden++;assert.equal(f.wraithUniformWords,null);assert.equal(f.wraithOrigin,null);continue}
 visible++;assert.deepEqual(f.wraithOrigin,[ox,0,oz])
 // Actual Three r187 Matrix4 multiplication on the genuine current native
 // source camera and original world translation (not a synthetic view).
 const view=new T.Matrix4().fromArray(f.view.flat())
 const model=new T.Matrix4().makeTranslation(ox,0,oz)
 const mv=new T.Matrix4().multiplyMatrices(view,model).elements
 const expected=[...mv,...f.projection.flat(),...f.material[0].slice(0,3),tide,ox,0,oz,depth,139,station,f.width,f.height].map(word)
 assert.equal(expected.length,44);assert.equal(f.wraithUniformWords.length,44)
 for(let j=0;j<44;j++){assert.equal(f.wraithUniformWords[j],expected[j],f.route+' tick '+f.tick+' modelView/projection/eye/clock/origin word '+j);uniformWords++}
}
console.log('ACTUAL_SOURCE_WRAITH_PACKET_THREE_PASS',JSON.stringify({rows:rows.length,visible,hidden,uniformWords,matrixWords,sourceClock,sha:sha(bytes),realGPU:false}))
