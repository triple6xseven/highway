import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Texture} from 'three'
import {passSky} from '../src/touge-sky.js'

function setup(){
  const root=new Group()
  const camera=new PerspectiveCamera(55,896/414,.12,520)
  camera.updateMatrixWorld()
  const backdrop=passSky(root,{clock:{value:0},rough:{value:new Texture()},detail:{value:2}})
  return {mesh:root.children[0],draw:route=>backdrop(camera,0,0,camera,route),release:backdrop.release}
}

test('Leaving Black Sun retires its specialized material and re-entry owns a fresh instance',()=>{
  const {mesh,draw,release}=setup()
  draw(13)
  const retired=mesh.material
  let disposals=0
  retired.addEventListener('dispose',()=>disposals++)
  release()
  assert.equal(disposals,1)
  assert.notEqual(mesh.material,retired)
  release()
  assert.equal(disposals,1,'Release is idempotent')
  draw(13)
  assert.notEqual(mesh.material,retired)
  assert.equal(mesh.material.uniforms.route.value,13)
  release()
})

test('Orbital images cancel independently and late work cannot repopulate another live sky',()=>{
  const images=[]
  const old=globalThis.Image
  globalThis.Image=class{
    constructor(){images.push(this)}
    removeAttribute(attr){assert.equal(attr,'src');this.src=null}
  }
  try{
    const first=setup(),other=setup()
    first.draw(14);other.draw(14)
    const [abandoned,staying]=images
    assert.equal(abandoned.src,'./orbital-earth.webp')
    assert.equal(staying.src,'./orbital-earth.webp')
    const oldUniforms=first.mesh.material.uniforms
    const late=abandoned.onload
    first.release()
    assert.equal(abandoned.src,null)
    assert.equal(abandoned.onload,null)
    assert.equal(abandoned.onerror,null)
    assert.equal(oldUniforms.earthAtlas.value,null)
    assert.equal(oldUniforms.earthReady.value,0)
    assert.equal(staying.src,'./orbital-earth.webp','Another viewport owns its request')
    staying.onload()
    const otherUniforms=other.mesh.material.uniforms
    assert.equal(otherUniforms.earthAtlas.value.image,staying)
    assert.equal(otherUniforms.earthReady.value,1)
    first.draw(14)
    const current=first.mesh.material.uniforms
    const retry=images[2]
    late()
    assert.equal(current.earthReady.value,0)
    assert.equal(current.earthAtlas.value.image,null)
    retry.onload()
    assert.equal(current.earthAtlas.value.image,retry)
    assert.equal(current.earthReady.value,1)
    const resident=current.earthAtlas.value
    first.release()
    assert.equal(resident.image,null,'Even a retained wrapper drops its decoded CPU image')
    assert.equal(otherUniforms.earthAtlas.value.image,staying,'Retiring one sky never deletes the other')
    other.release()
  }finally{
    if(old===undefined)delete globalThis.Image
    else globalThis.Image=old
  }
})
