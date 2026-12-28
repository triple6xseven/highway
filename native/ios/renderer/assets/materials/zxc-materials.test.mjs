import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {makeCar} from '../../../../../src/cars.js'
import {dryConstants,dryOpaqueCoat,dryOpaqueLight,dryOpticalSample} from './dry-material-reference.mjs'

const dir=new URL('.',import.meta.url),read=async path=>readFile(new URL(path,dir))
const bytes=await read('ZxcMobile.materials.json'),m=JSON.parse(bytes)
const baseBytes=await read('../ZxcMobile.json'),base=JSON.parse(baseBytes)
const proven=JSON.parse(await read('../ZxcMobile.provenance.json'))
const receipt=JSON.parse(await read('ZxcMobile.materials.provenance.json'))
const sha=x=>createHash('sha256').update(x).digest('hex')
const near=(actual,expected,eps=1e-12)=>assert(Math.abs(actual-expected)<=eps,`${actual} != ${expected}`)
const match=(a,b)=>a.forEach((v,i)=>near(v,b[i]))
// JSON has one representation for both signed zeros. Other coordinates
// remain exact Float32 values from the original mesh.
const f32=a=>a.map(v=>{const f=Math.fround(v);return f===0?0:f})
const category=w=>w<0?'paint':w<=1?'trim':w<=2?'brake':w<=3?'rim':w===6?'factory':'invalid'
test('bounded sidecar binds immutable base, exact material partition and two transparent groups',()=>{
  assert.equal(m.schemaVersion,1);assert.equal(m.vehicleId,31);assert.equal(m.sourceRevision,base.sourceRevision)
  assert.equal(sha(baseBytes),'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca')
  assert.equal(sha(bytes),'26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd')
  assert.equal(receipt.assetSHA256,sha(bytes))
  assert.equal(receipt.assetBytes,bytes.length);assert(bytes.length<8*1024*1024)
  assert.deepEqual(m.baseAsset,{sha256:sha(baseBytes),vertexCount:24051,indexCount:59532,opaqueVertexCount:23484,opaqueIndexCount:56796})
  assert.deepEqual(m.dryShader,dryConstants)
  assert.deepEqual(m.stock,{paintHex:'C2CBD8',rimHex:'FFFFFF',paintLinear:new T.Color(0xc2cbd8).toArray(),rimLinear:[1,1,1]})
  assert.equal(m.opaque.attributes.length,m.baseAsset.opaqueVertexCount)
  for(const row of m.opaque.attributes){
    assert(row.length===7&&row.every(Number.isFinite))
    const len=Math.hypot(...row.slice(0,3))
    assert(len>.92&&len<1.069,'retain source nonuniform wheel scale')
    assert(category(row[6])!=='invalid')
  }
  const touched=new Set()
  assert.deepEqual(Object.fromEntries(m.opaque.materialGroups.map(g=>[g.kind,g.triangles])),
    {factory:4364,paint:4494,trim:8406,brake:580,rim:1088})
  for(const group of m.opaque.materialGroups){
    let count=0
    for(const [start,length] of group.indexRuns){
      assert(start>=0&&start%3===0&&length>0&&length%3===0&&start+length<=m.baseAsset.opaqueIndexCount)
      for(let i=start;i<start+length;i+=3){
        assert(!touched.has(i));touched.add(i);count++
        for(let j=0;j<3;j++)assert.equal(category(m.opaque.attributes[base.indices[i+j]][6]),group.kind)
      }
    }
    assert.equal(count,group.triangles)
  }
  assert.equal(touched.size,m.baseAsset.opaqueIndexCount/3)
  assert.deepEqual(m.optical.groups,[
    {kind:1,firstVertex:0,vertexCount:567,firstIndex:0,indexCount:2736},
    {kind:2,firstVertex:567,vertexCount:336,firstIndex:2736,indexCount:1656}])
  assert.equal(m.optical.attributes.length,903);assert.equal(m.optical.indices.length,4392)
  for(const g of m.optical.groups){
    for(let i=g.firstVertex;i<g.firstVertex+g.vertexCount;i++){
      const row=m.optical.attributes[i],n=Math.hypot(...row.slice(3,6))
      assert(row.length===10&&row.every(Number.isFinite));assert(n>.9999&&n<1.0001)
      assert(row[6]>=0&&row[6]<=1&&row[7]>=0&&row[7]<=1&&Math.abs(row[8])<=1)
      assert.equal(row[9],g.kind)
    }
    for(let i=g.firstIndex;i<g.firstIndex+g.indexCount;i++){
      const index=m.optical.indices[i]
      assert(Number.isSafeInteger(index)&&index>=g.firstVertex&&index<g.firstVertex+g.vertexCount)
    }
  }
  assert.equal(new Set(m.optical.indices).size,m.optical.attributes.length)
  // Window geometry equals the static fallback suffix; it must replace it,
  // not draw transparent glass on top of a dark opaque pane.
  assert.deepEqual(m.optical.attributes.slice(0,567).map(v=>v.slice(0,3)),base.vertices.slice(23484).map(v=>v.slice(0,3)))
  assert.deepEqual(m.optical.indices.slice(0,2736).map(i=>i+23484),base.indices.slice(56796))
})

test('independent source corner checks: original normalized Int16 normals, finish tags and UV/axis attributes',()=>{
  const car=makeCar(0xc2cbd8,'hero',31,{},true)
  try{
    car.userData.customize(0xc2cbd8,false,0xffffff)
    car.updateMatrixWorld(true)
    const solid=[],panes=[]
    car.traverse(o=>{if(o.geometry?.attributes.finish)solid.push(o);if(o.geometry?.attributes.glazing)panes.push(o)})
    assert.equal(solid.length,2);assert.equal(panes.length,1)
    const meshes=[solid[0],...Array(4).fill(solid[1])]
    const instance=new T.Matrix4(),point=new T.Vector3()
    // Independent decoder for WebGL normalized SHORT normals and authored
    // mat3(modelMatrix)*mat3(instanceMatrix) convention. No NormalMatrix
    // inverse transpose or premature renormalization is used.
    const decoded=(attr,i)=>[0,1,2].map(j=>Math.max(-1,attr.array[i*3+j]/32767))
    const direction=(v,transform)=>{
      const e=transform.elements
      return f32([e[0]*v[0]+e[4]*v[1]+e[8]*v[2],e[1]*v[0]+e[5]*v[1]+e[9]*v[2],e[2]*v[0]+e[6]*v[1]+e[10]*v[2]])
    }
    let omitted=0,zero=0,cursor=0
    for(const [part,mesh] of meshes.entries()){
      const transform=mesh.matrixWorld.clone()
      if(part>0){mesh.getMatrixAt(part-1,instance);transform.multiply(instance)}
      const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,f=g.attributes.finish
      assert(n.array instanceof Int16Array&&n.normalized)
      for(let j=0;j<g.index.count;j+=3){
        const ids=[0,1,2].map(i=>g.index.getX(j+i))
        if(ids.every(i=>f.getW(i)===4)){omitted++;continue}
        const points=ids.map(i=>f32(point.fromBufferAttribute(p,i).applyMatrix4(transform).toArray()))
        const [a,b,c]=points.map(v=>new T.Vector3().fromArray(v))
        if(b.sub(a).cross(c.sub(a)).lengthSq()===0){zero++;continue}
        const order=part%2?[0,2,1]:[0,1,2]
        for(const v of order){
          const from=ids[v],to=base.indices[cursor++]
          assert.deepEqual(base.vertices[to].slice(0,3),points[v])
          const finish=[f.getX(from),f.getY(from),f.getZ(from),f.getW(from)]
          assert.deepEqual(m.opaque.attributes[to],[...direction(decoded(n,from),transform),...finish])
        }
      }
    }
    assert.equal(omitted,16);assert.equal(zero,80);assert.equal(cursor,56796)
    let opt=0,halo=0
    const mesh=panes[0],g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.color,tag=g.attributes.glazing
    assert(n.array instanceof Int16Array&&n.normalized)
    assert.equal(mesh.material.side,T.FrontSide);assert.equal(mesh.material.depthWrite,false)
    assert.equal(mesh.material.blendSrc,T.OneFactor);assert.equal(mesh.material.blendDst,T.OneMinusSrcAlphaFactor)
    // Browser geometry interleaves window and lens-cover sections. The
    // sidecar partitions them into two material draw groups, preserving
    // source index order within each kind (not across kinds).
    for(const kind of [0,1,2])for(let j=0;j<g.index.count;j+=3){
      const ids=[0,1,2].map(i=>g.index.getX(j+i)),k=tag.getX(ids[0])
      assert(ids.every(i=>tag.getX(i)===k))
      if(k!==kind)continue
      if(k===0){halo++;continue}
      for(const i of ids){
        const point=f32(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).toArray())
        const expected=[...point,...direction(decoded(n,i),mesh.matrixWorld),uv.getX(i),uv.getY(i),uv.getZ(i),k]
        assert.deepEqual(m.optical.attributes[m.optical.indices[opt++]],expected)
      }
    }
    assert.equal(halo,8);assert.equal(opt,4392)
  }finally{car.userData.release()}
})

test('dry source material reference preserves signed finish semantics and transparent optical distinction',()=>{
  const paint=new T.Color(0xc2cbd8).toArray(),rim=[1,1,1],raw=[.4,.5,.6]
  const coat=finish=>dryOpaqueCoat({positionY:.75,normalY:1,finish,paint,rim,braking:.5})
  const p=coat([...raw,-.42])
  match(p.base,raw.map((v,i)=>v*paint[i]*1.06+paint[i]*.089+[.042,.044,.047][i]))
  near(p.gloss,.42);assert.equal(p.painted,true)
  const factory=coat([...raw,6])
  match(factory.base,raw);near(factory.gloss,.38);assert.equal(factory.painted,true)
  const metal=coat([...raw,2.4])
  match(metal.base,raw);near(metal.gloss,.4);assert.equal(metal.painted,false)
  const lamp=coat([...raw,2])
  match(lamp.base,[.7,.605,.6475]);assert.equal(lamp.gloss,0)
  assert.deepEqual(coat([...raw,.5]),{base:raw,gloss:.5,painted:false})
  assert.throws(()=>coat([...raw,4]))
  const chrome=dryOpaqueLight({normal:[0,1,0],eye:[0,-1,0],base:raw,gloss:.5,painted:false})
  const glare=(.21/Math.hypot(-.32,.21,-1))**24
  match(chrome,raw.map((v,i)=>{
    const race=[.24,.062,.27][i]+[.99,.33,.13][i]*glare
    const period=[.47,.52,.59][i]+[.86,.89,.92][i]*glare
    return v+.5*(race*.39+period*.61)*.31
  }))
  assert(dryOpaqueLight({normal:[0,0,0],eye:[0,0,0],base:raw,gloss:.4,painted:true}).every(Number.isFinite))
  const sample=(kind,towardEye=[0,0,1],uv=[.5,.5])=>dryOpticalSample({normal:[0,0,1],towardEye,uv,kind})
  const sky=.32*.32*(3-2*.32)
  const reflectance=.32+.04*sky,window=sample(1),cover=sample(2)
  match(window.rgb,[.026,.050,.073].map((v,i)=>v+([.18,.29,.39][i]-v)*sky))
  near(window.alpha,reflectance+(1-reflectance)*.14)
  near(window.gain,.94*reflectance)
  match(cover.rgb,[.045,.054,.06].map((v,i)=>v+([.46,.51,.55][i]-v)*sky*.7))
  near(cover.alpha,.058+(1-.058)*.012);near(cover.gain,.058*.94)
  near(sample(1,[1,0,0]).alpha-window.alpha,.34*.86)
  near(sample(1,[0,0,1],[0,.5]).alpha-window.alpha,.13*.86)
  assert.deepEqual(sample(2,[0,0,1],[0,.5]),cover)
  assert(cover.alpha<window.alpha&&window.alpha<1)
  assert.throws(()=>sample(0))
})

test('source/material manifests and both existing static goldens regenerate unchanged',()=>{
  assert.deepEqual(receipt.sourceSha256,proven.sourceSha256)
  assert.deepEqual(Object.keys(receipt.sourceShaderSHA256).sort(),['bodyFragment','bodyVertex','opticalFragment','opticalVertex'])
  for(const [path,expected] of [
    ['export-zxc-materials.mjs',receipt.assetSHA256],
    ['../export-zxc-mobile.mjs',sha(baseBytes)],
    ['../export-kaido.mjs','ca53b234a52c78634b066b80653694552f524f0f34f1300954436f298a01bff0']
  ]){
    const row=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL(path,dir)),'--check'],{encoding:'utf8'}))
    assert.equal(row.assetSha??row.assetSha256,expected)
  }
})
