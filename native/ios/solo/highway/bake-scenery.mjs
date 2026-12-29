// Original authored static source streams. No shader/mesh replacement.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,renameSync,mkdtempSync,rmSync,existsSync,readdirSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {sourceScenes} from './original-scenery.mjs'
const root=fileURLToPath(new URL('../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
const sourceTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
assert.equal(git('rev-parse','HEAD:src'),sourceTree)
assert.equal(git('status','--porcelain','--','src','public/islands.glb','public/road.wasm','package.json','package-lock.json'),'')
const sha=b=>createHash('sha256').update(b).digest('hex')
const type=a=>({Float32Array:'f32',Uint16Array:'u16',Uint32Array:'u32',Int16Array:'i16',Uint8Array:'u8'})[a.constructor.name]
const raw=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const align=n=>(n+3)&~3
assert.equal(new Uint8Array(new Uint16Array([1]).buffer)[0],1)
function descriptor(object){
  const g=object.geometry,n=g.attributes.position.count
  assert(n>=3&&n<32768&&!Object.keys(g.morphAttributes).length&&g.groups.length<=6)
  const pieces=[],attrs=[],instances=[]
  let offset=16
  function stream(name,a){
    assert(type(a.array)&&a.itemSize>=1&&a.itemSize<=4&&!a.isInterleavedBufferAttribute&&a.array.length===a.count*a.itemSize)
    assert(a.count===n||name==='index')
    offset=align(offset)
    const bytes=raw(a.array),r={name,storage:type(a.array),components:a.itemSize,count:a.count,normalized:a.normalized,offset,length:bytes.length}
    pieces.push([offset,bytes]);offset+=bytes.length
    return r
  }
  for(const name of Object.keys(g.attributes).sort()){
    const a=g.attributes[name]
    if(a.isInstancedBufferAttribute){assert.equal(a.count,object.instanceMatrix.count);instances.push({name,components:a.itemSize,storage:type(a.array),normalized:a.normalized,count:a.count})}
    else attrs.push(stream(name,a))
  }
  let index=null
  if(g.index){
    assert(g.index.array instanceof Uint16Array||g.index.array instanceof Uint32Array)
    assert(g.index.itemSize===1&&!g.index.normalized&&g.index.count%3===0&&Array.from(g.index.array).every(x=>x<n))
    index=stream('index',g.index)
  }
  const bytes=Buffer.alloc(align(offset))
  bytes.write('HWSGEO1',0,'ascii');bytes.writeUInt32LE(bytes.length,8)
  for(const [at,b] of pieces)b.copy(bytes,at)
  const m=object.material
  const material={kind:m.type,side:m.side,transparent:m.transparent,depthWrite:m.depthWrite,depthTest:m.depthTest,
    blending:m.blending,blendSrc:m.blendSrc,blendDst:m.blendDst,vertexColors:m.vertexColors,
    color:m.color?.toArray()??null,vertexShader:m.isShaderMaterial?sha(m.vertexShader):null,fragmentShader:m.isShaderMaterial?sha(m.fragmentShader):null}
  return {bytes,row:{vertexCount:n,kind:object.isPoints?'points':'triangles',attributeStreams:attrs,index,instanceStreams:instances,
    instanceCapacity:object.instanceMatrix?.count??0,material,groups:g.groups.map(({start,count,materialIndex})=>({start,count,materialIndex})),
    renderOrder:object.renderOrder,matrix:object.matrix.toArray(),sha256:sha(bytes),bytes:bytes.length}}
}
const out=process.argv[2];assert(out&&!existsSync(out));const target=resolve(out),tmp=mkdtempSync(join(dirname(target),'.highway-scenery-'))
let done=false
try{
  const path=join(tmp,'meshes');mkdirSync(path)
  const rows=[],unique=new Set()
  const ref=sourceScenes().objects
  for(const {id,object} of ref){
    const {bytes,row}=descriptor(object)
    if(!unique.has(row.sha256)){unique.add(row.sha256);writeFileSync(join(path,row.sha256+'.bin'),bytes,{flag:'wx'})}
    rows.push({id,...row})
  }
  const manifest={format:'HighwaySoloScenery',version:1,sourceTree,threeRevision:187,meshes:rows}
  const index=Buffer.from(JSON.stringify(manifest));assert(index.length<=256*1024)
  writeFileSync(join(tmp,'scenery.json'),index)
  // New original objects, independent of the packer's static data.
  const oracle=sourceScenes().objects
  let comparedBytes=0,sourceComponents=0,indexCorners=0,totalBytes=0
  for(const [i,{id,object:o}] of oracle.entries()){
    const row=rows[i],g=o.geometry,b=readFileSync(join(path,row.sha256+'.bin'))
    assert.equal(id,row.id);assert.equal(sha(b),row.sha256);assert.equal(g.attributes.position.count,row.vertexCount)
    for(const r of row.attributeStreams){
      const a=g.attributes[r.name]
      assert.equal(a.normalized,r.normalized);assert.equal(type(a.array),r.storage);assert.equal(a.itemSize,r.components)
      assert(b.subarray(r.offset,r.offset+r.length).equals(raw(a.array)),'every source attribute byte')
      comparedBytes+=r.length;sourceComponents+=a.array.length
    }
    assert.equal(!!g.index,!!row.index)
    if(g.index){
      const r=row.index;assert(b.subarray(r.offset,r.offset+r.length).equals(raw(g.index.array)),'source index stream')
      comparedBytes+=r.length;indexCorners+=g.index.count
    }
  }
  for(const name of readdirSync(path))totalBytes+=readFileSync(join(path,name)).length
  renameSync(tmp,target);done=true
  console.log('SOLO_HIGHWAY_SCENERY_SOURCE_PASS',JSON.stringify({rows:rows.length,unique:unique.size,sourceComponents,indexCorners,comparedBytes,totalBytes,manifestBytes:index.length,manifestSHA256:sha(index)}))
}finally{if(!done)rmSync(tmp,{recursive:true,force:true})}
