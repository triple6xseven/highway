import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import * as T from 'three'
const [oracle,out]=process.argv.slice(2)
const bytes=fs.readFileSync(oracle),sha=x=>createHash('sha256').update(x).digest('hex')
assert.equal(sha(bytes),'773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736')
assert.equal(T.REVISION,'187')
const original=JSON.parse(bytes),views=[]
const half={wide:340,close:90,'tight-eco':28}
for(const trace of original.traces)for(const frame of trace.frames)for(const view of frame.views) {
 const {x,z}=frame.state,r=half[view.name];assert(r)
 const camera=new T.OrthographicCamera(-r,r,r,-r,.1,800)
 camera.up.set(0,0,1);camera.position.set(x,500,z);camera.lookAt(x,0,z);camera.updateMatrixWorld(true)
 const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const planes=new T.Frustum().setFromProjectionMatrix(vp).planes.map(p=>({x:p.normal.x,y:p.normal.y,z:p.normal.z,c:p.constant}))
 assert.deepEqual(planes,view.query.planes)
 views.push({trace:trace.name,tick:frame.state.ticks,phase:frame.phase,name:view.name,eye:camera.position.toArray(),projection:camera.projectionMatrix.toArray(),view:camera.matrixWorldInverse.toArray(),vp:vp.toArray()})
}
assert.equal(views.length,177)
const witness=original.traces[0].frames[0].views.find(v=>v.name==='wide')
const test={...views.find(v=>v.trace===original.traces[0].name&&v.tick===0&&v.phase==='initial'&&v.name==='wide'),
    reach:witness.query.reach,rows:witness.rows.filter(r=>r.words!==null).map(r=>({kind:+r.truck,id:r.id,words:r.words})),}
assert(test.rows.length>10)
const result={views,test}
fs.writeFileSync(out,JSON.stringify(result))
console.log('X30 source cameras',views.length,'wide witness',test.trace,test.tick,test.rows.length,'SHA',sha(fs.readFileSync(out)))
