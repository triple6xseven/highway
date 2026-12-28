// Runs in a temporary localhost browser fixture. Exact original shader and
// original Three geometry versus the little-endian packed XYZ/index payload.
import * as T from 'three'
import {makeGround} from './src/city/paving.js'
import {makeAtmosphere} from './src/city/air.js'
import {asphalt} from './src/asphalt.js'
import {bakeStreetLight} from './src/city/ink.js'
import {tideField} from './src/city/ocean.js'
function finish(g){let s;do{s=g.next()}while(!s.done);return s.value}
function require(ok,why){if(!ok)throw new Error(why)}
export async function witness() {
  const manifest=await (await fetch('/fixtures/TerrainManifest.json')).json()
  const vertexBytes=await (await fetch('/fixtures/TerrainVertices.bin')).arrayBuffer(),indexBytes=await (await fetch('/fixtures/TerrainIndices.bin')).arrayBuffer()
  const sourceVertex=await (await fetch('/fixtures/TerrainVertex.glsl')).text(),sourceFragment=await (await fetch('/fixtures/TerrainFragment.glsl')).text()
  const u={};for(const [name,value] of Object.entries({clock:17,tideTime:17,tideMap:finish(tideField()),rough:asphalt(),
    abyss:0,magic:0,submerged:0,storm:new T.Vector4(),squall:new T.Vector4(),groundTint:new T.Vector3(),horizonColor:new T.Vector3(),
    fullMirror:1,detail:0,lampOrigin:new T.Vector4(1000,1000,0,1),lampSpread:new T.Vector3(.6,7,0),carEye:new T.Vector3(),
    sonar:new T.Vector4(),choirChord:0,lift:0,courtPulse:0,shadowRange:0,playerShadow:0}))u[name]={value}
  const reference=new T.Scene(),sky=new T.Scene(),weather=makeAtmosphere(sky,u)
  const drawGround=makeGround(reference,u,false)
  require(typeof drawGround==='function','actual source ground renderer')
  finish(bakeStreetLight(u)) // original base obstacle atlas only; not late scenery stamps
  const actualMaterial=reference.children[1].material
  require(actualMaterial.vertexShader===sourceVertex && actualMaterial.fragmentShader===sourceFragment,'actual source shader byte parity')
  require(sourceVertex.split('p.y=texture2D(heightField,uv).r;').length===2,'only exact displacement assignment differs')
  const nativeMaterial=new T.ShaderMaterial({uniforms:u,defines:{...actualMaterial.defines},vertexShader:sourceVertex.replace('p.y=texture2D(heightField,uv).r;','// y already baked from exact authored height texel'),fragmentShader:sourceFragment})
  const originalScene=new T.Scene(),nativeScene=new T.Scene(),mutantScene=new T.Scene()
  const templates=new Map(manifest.templates.map(t=>[t.id,t]))
  function mesh(scene,p,sourceGeometry,material,mutant=false){
    const t=templates.get(p.topology),g=new T.InstancedBufferGeometry()
    if(sourceGeometry){g.setAttribute('position',sourceGeometry.attributes.position);g.setIndex(sourceGeometry.index)}
    else{
      const vertices=new Float32Array(vertexBytes.slice(p.offsetBytes,p.offsetBytes+12*p.vertexCount)),indices=new Uint16Array(indexBytes.slice(t.offsetBytes,t.offsetBytes+2*t.indexCount))
      if(mutant&&p.id===manifest.patches[0].id)for(let k=0;k<vertices.length;k+=3)if(vertices[k]===0&&vertices[k+2]===0)vertices[k+1]+=10
      g.setAttribute('position',new T.BufferAttribute(vertices,3));g.setIndex(new T.BufferAttribute(indices,1))
    }
    g.setAttribute('tileOrigin',new T.InstancedBufferAttribute(new Float32Array([p.centerX,p.centerZ]),2));g.instanceCount=1
    const m=new T.Mesh(g,material);m.frustumCulled=false;scene.add(m)
  }
  for(const p of manifest.patches){mesh(originalScene,p,reference.children[p.topology==='flat'?0:1].geometry,actualMaterial);mesh(nativeScene,p,null,nativeMaterial);mesh(mutantScene,p,null,nativeMaterial,true)}
  const size=768,renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true}),target=new T.WebGLRenderTarget(size,size,{format:T.RGBAFormat,type:T.UnsignedByteType,depthBuffer:true})
  renderer.setSize(size,size);renderer.setClearColor(0x000000,1)
  const top=new T.OrthographicCamera(-120,120,120,-120,0.1,1000);top.position.set(0,100,120);top.up.set(0,0,-1);top.lookAt(0,0,120);top.updateMatrixWorld()
  const street=new T.PerspectiveCamera(64,1,.1,1000);street.position.set(-5,12,164);street.lookAt(-40,0,78);street.updateMatrixWorld()
  const oblique=new T.PerspectiveCamera(64,1,.1,1000);oblique.position.set(-110,51,75);oblique.lookAt(-67,3,44);oblique.updateMatrixWorld()
  function pixels(scene,camera){
    renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera)
    const out=new Uint8Array(size*size*4);renderer.readRenderTargetPixels(target,0,0,size,size,out);return out
  }
  let mutated=0;const receipts=[]
  for(const [name,camera] of [['overhead',top],['street-seam',street],['ridge-oblique',oblique]]){
    weather({x:0,z:127,nitro:0,airY:0},camera,false) // actual source local palette
    const a=pixels(originalScene,camera),b=pixels(nativeScene,camera),c=pixels(mutantScene,camera)
    let diff=0,maxDelta=0,painted=0,changed=0;const hues=new Set()
    for(let i=0;i<a.length;i+=4){
      if(a[i]||a[i+1]||a[i+2]){painted++;hues.add((a[i]<<16)|(a[i+1]<<8)|a[i+2])}
      if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]||a[i+3]!==b[i+3])diff++
      for(let j=0;j<4;j++)maxDelta=Math.max(maxDelta,Math.abs(a[i+j]-b[i+j]))
      if(a[i]!==c[i]||a[i+1]!==c[i+1]||a[i+2]!==c[i+2]||a[i+3]!==c[i+3])changed++
    }
    require(painted>1000&&hues.size>20,'actual colored material rendered: '+name)
    require(diff===0,'stock material output diverged: '+name+' pixels='+diff+' max='+maxDelta)
    mutated+=changed;receipts.push({name,painted,hues:hues.size,diff,maxDelta,mutantChanged:changed})
  }
  require(mutated>100,'negative displaced source vertex must alter actual rendered color')
  const gl=renderer.getContext();require(gl.getError()===gl.NO_ERROR,'WebGL error')
  renderer.dispose();target.dispose()
  return {renderer:T.REVISION,mode:'stock base obstacle lighting, no late scenery brush; no native Metal',pixels:size*size,views:receipts,mutated}
}
