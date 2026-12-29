// Feed exact original GLSL and real authenticated triangle vertices to a
// separate GLES driver oracle. No arithmetic oracle in this producer.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {makeCar} from '../../../../../src/cars.js'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../../..')
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(process.argv.length,4,'node make-kaido-material-probes.mjs <qualified-kaido-base-dir> <new-probe-json>')
const [baseDir,out]=process.argv.slice(2)
assert.equal(execFileSync('git',['rev-parse','HEAD:src'],{cwd:root,encoding:'utf8'}).trim(),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
const proven=JSON.parse(readFileSync(join(root,'native/ios/renderer/assets/Kaido.provenance.json')))
for(const [path,h] of Object.entries(proven.sourceSha256))assert.equal(sha(readFileSync(join(root,path))),h,path)
const bodyBytes=readFileSync(join(baseDir,'Kaido.body.native.bin')),wheelBytes=readFileSync(join(baseDir,'Kaido.wheel.native.bin'))
const manifestBytes=readFileSync(join(baseDir,'Kaido.base.manifest.json'))
assert.equal(sha(bodyBytes),'f40f9a902725a34155cb9cf8aceb41aec9a5fd0faa2b0176eaa4e0369620aeb4')
assert.equal(sha(wheelBytes),'62cca08b5ccc27cc1b5c8f71a817c07122b3e612683a87bd5c2093144bc5df10')
assert.equal(sha(manifestBytes),'8bec6591a8c105c8edce76abcba42e8088fce682bfc1e5a8ae2daad354416780')
const m=JSON.parse(manifestBytes),car=makeCar(0x1af9ec,'hero',1,{},true),source=car.children[0].children[0].material
try{
  assert.deepEqual(source.defines,{SOLID_COAT:1})
  assert.equal(sha(source.vertexShader),m.material.vertex)
  assert.equal(sha(source.fragmentShader),m.material.fragment)
  const batches=[]
  const color=n=>new T.Color(n).toArray()
  const stockPaint=m.stock.paint,stockRim=m.stock.rims,altPaint=color(0xf13294),altRim=color(0x0d1023)
  function pick(bytes,predicate,n=3){
    const hits=[]
    for(let i=0;i<bytes.readUInt32LE(16);i++){
      const row=Array.from({length:10},(_,k)=>bytes.readFloatLE(128+40*i+k*4))
      if(predicate(row))hits.push(row)
    }
    assert(hits.length>=n)
    return Array.from({length:n},(_,i)=>hits[Math.floor(i*(hits.length-1)/(n-1))])
  }
  const sources=[
    ['paint',false,pick(bodyBytes,r=>r[9]<0,5)],
    ['trim',false,pick(bodyBytes,r=>r[9]>=0&&r[9]<=1,5)],
    ['brake',false,pick(bodyBytes,r=>r[9]>1&&r[9]<=2,4)],
    ['side-cabin',false,pick(bodyBytes,r=>r[9]===5&&Math.abs(r[3])>.7,5)],
    ['other-cabin',false,pick(bodyBytes,r=>r[9]===5&&Math.abs(r[3])<=.7,5)],
    ['wheel-trim',true,pick(wheelBytes,r=>r[9]<=1,5)],
    ['wheel-rim',true,pick(wheelBytes,r=>r[9]>2&&r[9]<=3,5)]
  ]
  const identity=new T.Matrix4().toArray(),frames=[0,.73,-1.16].map((yaw,i)=>
    new T.Matrix4().compose(new T.Vector3(i*.87,.35*i,-i*.45),new T.Quaternion().setFromEuler(new T.Euler(i*.07,yaw,-i*.12,'YXZ')),new T.Vector3(1,1,1)).toArray())
  const phase=JSON.parse(readFileSync(join(baseDir,'Kaido.wheel-oracle.json')))
  // Actual nonzero, distinct front/rear spins and widened stance from source.
  const instanceFrames=[phase[111].matrices[0],phase[229].matrices[3],phase[374].matrices[1]]
  const eyes=[[3.7,1.9,-4.2],[-2.8,2.1,3.8],[.8,1.2,5.1]]
  for(const [kind,wheel,rows] of sources)for(const [i,row] of rows.entries())for(let j=0;j<3;j++){
    const material=[stockPaint,altPaint,stockPaint][j],rims=[stockRim,altRim,stockRim][j]
    batches.push({name:kind+'-'+i+'-'+j,mode:wheel?1:0,vertex:row,model:frames[j],instance:wheel?instanceFrames[j]:identity,
      eyeBrake:[...eyes[(i+j)%3],[0,.5,1][j]],paint:material,rim:rims})
  }
  // Factory-tag 6 compatibility witness is explicitly synthetic (Kaido has
  // no stock tag-6 triangles). It exercises the original non-period formula,
  // not a claim that new factory graphics exist on Kaido.
  const row=pick(bodyBytes,r=>r[9]<0,3)[1].slice();row[9]=6
  batches.push({name:'synthetic-factory-6',mode:0,vertex:row,model:identity,instance:identity,
    eyeBrake:[...eyes[0],0],paint:stockPaint,rim:stockRim})
  assert.equal(batches.length,103)
  const receipt={schema:1,bodyVertexSHA256:m.material.vertex,bodyFragmentSHA256:m.material.fragment,
    vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,cases:batches}
  writeFileSync(out,JSON.stringify(receipt)+'\n',{flag:'wx'})
  console.log('KAIDO_SOURCE_SHADER_INPUTS_PASS',JSON.stringify({cases:batches.length,authored:batches.length-1,fixtureFactory:1}))
}finally{car.userData.release()}
