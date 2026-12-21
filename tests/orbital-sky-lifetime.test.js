import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Texture} from 'three'
import {passSky} from '../src/touge-sky.js'

function setup(){
  const root=new Group()
  const camera=new PerspectiveCamera(55,896/414,.12,520)
  camera.updateMatrixWorld()
  const backdrop=passSky(root,{clock:{value:0},rough:{value:new Texture()},detail:{value:2}})
  return {mesh:root.children[0],draw:route=>backdrop(camera,0,0,camera,route),release:backdrop.release,park:backdrop.parkGPU}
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


test('park cancels an unfinished Earth decode but keeps ready imagery and CPU sky geometry',()=>{
  const images=[],old=globalThis.Image
  globalThis.Image=class{
    constructor(){images.push(this)}
    removeAttribute(){this.src=null}
  }
  try{
    const sky=setup(),other=setup()
    sky.draw(14);other.draw(14)
    const uniforms=sky.mesh.material.uniforms,geometry=sky.mesh.geometry,late=images[0].onload
    let freed=0
    geometry.addEventListener('dispose',()=>freed++)
    sky.park()
    assert.equal(freed,1)
    assert.equal(images[0].src,null)
    assert.equal(images[0].onload,null)
    assert.equal(images[1].src,'./orbital-earth.webp')
    late()
    assert.equal(uniforms.earthReady.value,0)
    assert.equal(uniforms.earthAtlas.value,null)
    sky.draw(14)
    const image=images[2]
    image.onload()
    const texture=uniforms.earthAtlas.value
    let freedTexture=0
    texture.addEventListener('dispose',()=>freedTexture++)
    sky.park()
    assert.equal(freedTexture,1,'return the uploaded Earth texture')
    assert.equal(texture.image,image,'a completed decode need not start a parallel load after return')
    assert.equal(uniforms.earthReady.value,1)
    sky.draw(14)
    assert.equal(images.length,3)
    assert.equal(sky.mesh.geometry,geometry,'return the original vertex data to the renderer')
    sky.release();other.release()
    assert.equal(texture.image,null)
  }finally{if(old===undefined)delete globalThis.Image;else globalThis.Image=old}
})
