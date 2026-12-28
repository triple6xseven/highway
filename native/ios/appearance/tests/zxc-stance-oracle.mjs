// Independent original live wheel-instance matrices. No replica of the
// native Ackermann formula in the expected values: actual makeCar + drive.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {dirname,join,resolve} from 'node:path'
import * as T from 'three'
import {makeCar} from '../../../../src/cars.js'
import {fitPart} from '../../../../src/body-kit.js'

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../../../..')
assert.equal(execFileSync('git',['rev-parse','HEAD:src'],{cwd:root}).toString().trim(),'bdbde5d7dbbece7035d350a02891de8e59e17daf')
assert.equal(T.REVISION,'187')
const car=makeCar(0xc2cbd8,'hero',31,{},true)
const wheels=[]
car.traverse(o=>{if(o.isInstancedMesh&&o.geometry.attributes.finish)wheels.push(o)})
assert.equal(wheels.length,1);assert.equal(wheels[0].count,4)
function matrices(){
  return Array.from({length:4},(_,i)=>{const a=new T.Matrix4();wheels[0].getMatrixAt(i,a);return a})
}
car.userData.drive(0,0,0,0,0,0)
const neutral=matrices(), inverse=neutral.map(m=>m.clone().invert())
const angles=[-.8552113334772214,-.79,-.67,-.41,-.2,-.01,-.00001,0,.00001,.01,.2,.41,.67,.79,.8552113334772214]
const rows=[],spinRows=[]
const phases=[[0,0],[.31,-.27],[-1.2,2.4],[2.9,-2.8],[-5.9,6.1],[Math.PI,-Math.PI]]
for(let arch=0;arch<5;arch++){
  car.userData.customize(0xc2cbd8,false,0xffffff,'',fitPart(0,2,arch))
  for(const angle of angles){
    // No spin phase is available in the current immutable Swift ride state.
    car.userData.drive(angle,0,0,0,0,0)
    const actual=matrices(),relative=actual.map((m,i)=>m.clone().multiply(inverse[i]))
    rows.push({arch,angle,matrices:relative.map(m=>m.toArray()),centers:actual.map(m=>m.elements.slice(12,15))})
    // The current City pose owner has independent committed axle spin.
    // These are actual Three instance matrices; no native formula in oracle.
    for(const [frontSpin,rearSpin] of phases){
      car.userData.drive(angle,frontSpin,0,0,0,rearSpin)
      const actual=matrices(),relative=actual.map((m,i)=>m.clone().multiply(inverse[i]))
      spinRows.push({arch,angle,frontSpin,rearSpin,matrices:relative.map(m=>m.toArray()),centers:actual.map(m=>m.elements.slice(12,15))})
    }
  }
}
assert.equal(rows.length,75);assert.equal(spinRows.length,450)
const initial=rows.find(r=>r.arch===0&&r.angle===.67),wide=rows.find(r=>r.arch===3&&r.angle===.67)
assert.notEqual(initial.matrices[0][0],wide.matrices[0][0],'widened front uses new visual Ackermann center')
assert.notEqual(initial.matrices[1][0],wide.matrices[1][0])
assert.equal(initial.matrices[2][0],wide.matrices[2][0],'rear never steers')
const base=readFileSync(join(root,'native/ios/renderer/assets/ZxcMobile.json'))
const body=JSON.parse(base).indices.slice(0,45948)
const without=body.filter((_,i)=>!(i>=12198&&i<12372||i>=25956&&i<26130))
assert.equal(without.length,45600)
const digest=values=>{
  const data=Buffer.alloc(values.length*4);values.forEach((v,i)=>data.writeUInt32LE(v,i*4));return createHash('sha256').update(data).digest('hex')
}
writeFileSync(process.argv[2],JSON.stringify({rows,spinRows,stockBodySHA256:digest(body),withoutWingSHA256:digest(without)})+'\n')
console.log('ZXC_STANCE_SOURCE_PASS',JSON.stringify({cases:rows.length,wheelMatrices:rows.length*4,spinCases:spinRows.length,spinMatrices:spinRows.length*4,stock:body.length,wingNone:without.length,stockBodySHA256:digest(body),withoutWingSHA256:digest(without)}))
