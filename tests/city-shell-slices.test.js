import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Matrix4,Frustum} from 'three'
import {district,cell,block,half,tiles,heights,bends,elevation} from '../src/city/atlas.js'
import {terrainRegionSteps} from '../src/city/surface-tiles.js'
import {cityShellSteps} from '../src/city/view.js'

// Independent pre-slicing interpolation. Test every cell, both error
// resolutions, and the wrapped final sample on both axes.
function baseline(){
  const span=block/2/cell
  const rows=[]
  for(let z=0;z<tiles;z+=span)for(let x=0;x<tiles;x+=span){
    const sample=(a,b)=>heights[(z+b)%tiles*tiles+(x+a)%tiles]
    const tx=(x+span/2)*cell-half,tz=(z+span/2)*cell-half
    let low=Infinity,high=-Infinity,curved=false
    for(let b=0;b<=span;b++){
      if(Math.abs(tx+district)<block*1.5&&bends[(z+b)%tiles])curved=true
      for(let a=0;a<=span;a++){
        low=Math.min(low,sample(a,b))
        high=Math.max(high,sample(a,b))
      }
    }
    const flat=low===high&&!curved
    const err=step=>{
      let max=0
      for(let j=0;j<span;j+=step)for(let i=0;i<span;i+=step){
        const a=sample(i,j),b=sample(i,j+step),c=sample(i+step,j+step),d=sample(i+step,j)
        for(let v=0;v<=step;v++)for(let u=0;u<=step;u++){
          const w=u/step,h=v/step
          const approx=w+h<=1?a+(b-a)*h+(d-a)*w:c+(b-c)*(1-w)+(d-c)*(1-h)
          max=Math.max(max,Math.abs(approx-sample(i+u,j+v)))
        }
      }
      return max
    }
    rows.push({x:tx,z:tz,low,high,flat,curved,full:flat||curved?0:err(2),coarse:flat||curved?0:err(4)})
  }
  return rows
}

function complete(generator){
  let next,steps=0
  do{next=generator.next();steps++}while(!next.done)
  return [next.value,steps]
}

test('terrain batches yield before finishing; all 1296 LOD bounds match the original grid exactly',()=>{
  const [sample,steps]=complete(terrainRegionSteps())
  assert.equal(steps,37)
  assert.equal(sample.length,1296)
  assert.deepEqual(sample,baseline())
  const direct=terrainRegionSteps(false).next()
  assert.equal(direct.done,true)
  assert.deepEqual(direct.value,sample)
})

const uniforms=()=>({clock:{value:0},resolution:{value:{y:1467}},rough:{value:null}})
test('an immediate fallback resumes a sliced shell with the same textures, LODs and submitted geometry',()=>{
  let firstShell,firstUniforms
  for(const desktop of [false,true]){
    const a=uniforms(),b=uniforms()
    const pending=cityShellSteps(a,desktop)
    assert.equal(pending.next().done,false)
    assert(!a.gardens&&!a.heightField,'atmosphere yields before the terrain atlas')
    if(!firstShell){
      for(let i=0;i<5;i++)assert.equal(pending.next().done,false)
      assert(!a.gardens,'incomplete terrain mask is not exposed')
    }
    const [active,steps]=complete(pending)
    if(!firstShell){
      assert(steps>30,'finish all deferred terrain rows on the first cold view')
      firstShell=active;firstUniforms=a
    }else{
      assert.equal(steps,2,'a live first view supplies all precomputed terrain and garden rows')
      assert.equal(a.gardens.value.image.data,firstUniforms.gardens.value.image.data)
      assert.notEqual(a.gardens.value,firstUniforms.gardens.value)
      assert.notEqual(active.scene,firstShell.scene)
    }
    const ready=cityShellSteps(b,desktop,false).next()
    assert.equal(ready.done,true)
    const direct=ready.value
    for(const k of ['gardens','heightField','bendField']){
      const {image:x}=a[k].value,{image:y}=b[k].value
      assert.equal(x.width,y.width)
      assert.equal(x.height,y.height)
      assert.deepEqual(x.data,y.data)
    }
    const ground=v=>v.scene.children.filter(c=>c.geometry?.isInstancedBufferGeometry&&c.geometry.attributes.tileOrigin&&c.material?.uniforms?.gardens)
    const first=ground(active),second=ground(direct)
    assert.equal(first.length,8)
    assert.equal(second.length,8)
    for(let i=0;i<first.length;i++){
      const m=first[i],n=second[i]
      assert.deepEqual(m.material.defines,n.material.defines)
      assert.equal(m.material.vertexShader,n.material.vertexShader)
      assert.equal(m.material.fragmentShader,n.material.fragmentShader)
      assert.deepEqual(m.geometry.index.array,n.geometry.index.array)
      assert.deepEqual(m.geometry.attributes.position.array,n.geometry.attributes.position.array)
    }
    const camera=new PerspectiveCamera(55,896/414,.08,915),frustum=new Frustum(),matrix=new Matrix4()
    for(const [x,z] of [[841,-921],[-481,520],[1079,-1079],[-1079,1079],[373,725]])for(const reach of [270,447]){
      const y=elevation(x,z)
      camera.position.set(x,y+5,z+8)
      camera.lookAt(x+7,y+.1,z-14)
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      a.reach.value=b.reach.value=reach
      active.ground({x,z},frustum,camera.position)
      direct.ground({x,z},frustum,camera.position)
      for(let i=0;i<first.length;i++){
        const m=first[i],n=second[i]
        assert.equal(m.geometry.instanceCount,n.geometry.instanceCount)
        assert.equal(m.visible,n.visible)
        assert.deepEqual(m.geometry.attributes.tileOrigin.array.subarray(0,m.geometry.instanceCount*2),n.geometry.attributes.tileOrigin.array.subarray(0,n.geometry.instanceCount*2))
      }
    }
  }
})
