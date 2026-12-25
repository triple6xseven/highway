import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {Frustum,Matrix4,PerspectiveCamera,Scene} from 'three'
import {makeStreetProps} from '../src/city/street-view.js'

// Count actual range-object identities for a five-minute, 60Hz, repeatable
// camera flight. This is not a GPU timer or a phone FPS/RAM measurement.
if(!process.argv[2])throw Error('Supply the previous checkout for the A/B')
const older=(await import(pathToFileURL(resolve(process.argv[2],'src/city/street-view.js')))).makeStreetProps
assert.notEqual(older,makeStreetProps)
function fixture(make){
  const scene=new Scene(),it=make(scene,{reach:{value:464}},()=>{})
  let step;do{step=it.next()}while(!step.done)
  return {draw:step.value,meshes:scene.children.filter(m=>m.isInstancedMesh)
    .map(m=>({mesh:m,fields:[m.instanceMatrix,m.instanceColor,m.geometry.getAttribute('event')]})),
    seen:new WeakSet(),objects:0}
}
const fixtures=[fixture(older),fixture(makeStreetProps)],cam=new PerspectiveCamera(55,844/390,.1,1200)
const pv=new Matrix4(),frustum=new Frustum(),g={time:0,player:{x:0,z:0,altitude:0},streets:{active:new Map()}}
let spans=0,bytes=0
for(let n=0;n<18000;n++){
  const t=n/60,x=440*Math.sin(t*.051),z=-550+380*Math.sin(t*.065),yaw=t*.27
  cam.position.set(x,5,z);cam.rotation.set(-.08,-yaw,.01,'YXZ');cam.updateMatrixWorld()
  frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
  g.time=t;g.player.x=x;g.player.z=z-2
  for(const f of fixtures)f.draw(g,cam,frustum,false,false)
  for(let i=0;i<fixtures[0].meshes.length;i++){
    const [a,b]=fixtures.map(f=>f.meshes[i])
    assert.equal(a.mesh.count,b.mesh.count);assert.equal(a.mesh.visible,b.mesh.visible)
    if(!a.mesh.visible)continue
    for(let k=0;k<a.fields.length;k++){
      const left=a.fields[k],right=b.fields[k]
      assert.equal(right.version,left.version)
      assert.deepEqual(right.updateRanges,left.updateRanges)
      for(const {start,count} of left.updateRanges){
        assert.deepEqual(right.array.subarray(start,start+count),left.array.subarray(start,start+count))
        spans++;bytes+=count*left.array.BYTES_PER_ELEMENT
      }
      for(const [f,field] of [[fixtures[0],left],[fixtures[1],right]]){
        for(const s of field.updateRanges)if(!f.seen.has(s)){f.seen.add(s);f.objects++}
        field.clearUpdateRanges()
      }
    }
  }
}
const objects=fixtures.map(f=>f.objects)
console.log(JSON.stringify({frames:18000,simulatedSeconds:300,spans,bytes,objects}))
assert(spans>10000&&objects[0]===spans&&objects[1]<100)
