import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {makeCar} from '../../../../src/cars.js'
import {models,stockFinish,paints,rims} from '../../../../src/garage.js'

const dir=new URL('.',import.meta.url),read=async name=>readFile(new URL(name,dir))
const bytes=await read('Kaido.json'),asset=JSON.parse(bytes),receipt=JSON.parse(await read('Kaido.provenance.json'))
const revision='2bb35b1ea71b80acae63d5effbf8e616adc08274'
test('bounded static Kaido asset: pinned source, golden digest, finite values and valid indices',()=>{
  assert.deepEqual(Object.keys(asset),['schemaVersion','sourceRevision','vehicleId','vertices','indices'])
  assert.equal(asset.schemaVersion,1);assert.equal(asset.vehicleId,1);assert.equal(asset.sourceRevision,revision)
  assert.equal(models[1][0],'Kaido')
  const digest=createHash('sha256').update(bytes).digest('hex')
  assert.equal(digest,'ca53b234a52c78634b066b80653694552f524f0f34f1300954436f298a01bff0')
  assert.equal(digest,receipt.assetSha256)
  assert.equal(receipt.assetBytes,bytes.length)
  assert.equal(asset.vertices.length,13734)
  assert.equal(asset.indices.length,34428)
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(const row of asset.vertices){
    assert.equal(row.length,6)
    assert(row.every(Number.isFinite))
    assert(row.slice(3).every(n=>n>=0&&n<=1))
    for(let i=0;i<3;i++){min[i]=Math.min(min[i],row[i]);max[i]=Math.max(max[i],row[i])}
  }
  assert.deepEqual({min,max},receipt.bounds)
  assert(min[1]>=0&&min[1]<.002,'stock tread meets road to approximately 1 mm')
  assert(min[2]<-2.3&&max[2]>2.28&&Math.abs(min[0]+max[0])<1e-6&&max[1]>1.39)
  assert(asset.indices.every(i=>Number.isSafeInteger(i)&&i>=0&&i<asset.vertices.length))
  assert.equal(new Set(asset.indices).size,asset.vertices.length,'no unreferenced exported vertices')
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<asset.indices.length;i+=3){
    a.fromArray(asset.vertices[asset.indices[i]])
    b.fromArray(asset.vertices[asset.indices[i+1]])
    c.fromArray(asset.vertices[asset.indices[i+2]])
    assert(b.sub(a).cross(c.sub(a)).lengthSq()>1e-20,'nondegenerate indexed triangles')
  }
})

test('every emitted triangle matches the actual source mesh and stock material, including mirrored tires',()=>{
  const stock=stockFinish(1),paint=paints[stock.paint][1],rim=rims[stock.rim][1]
  assert.equal(paints[stock.paint][0],'Lagoon')
  assert.equal(rims[stock.rim][0],'Gold')
  const paintLinear=new T.Color(paint),rimLinear=new T.Color(rim)
  const car=makeCar(paint,'hero',1,{},true)
  try{
    car.userData.customize(paint,false,rim)
    car.updateMatrixWorld(true)
    const solid=[]
    car.traverse(o=>{if(o.geometry?.attributes.finish)solid.push(o)})
    assert.equal(solid.length,2)
    assert.equal(solid[1].count,4)
    const models=[solid[0],...Array(4).fill(solid[1])]
    const instance=new T.Matrix4(),point=new T.Vector3()
    let triangles=0,omitted=0,cursor=0
    for(const [part,mesh] of models.entries()){
      const transform=mesh.matrixWorld.clone()
      if(part>0){
        mesh.getMatrixAt(part-1,instance);transform.multiply(instance)
        assert.equal(Math.sign(transform.determinant()),part%2?-1:1)
      }
      const {geometry:g}=mesh
      const position=g.attributes.position,finish=g.attributes.finish
      for(let j=0;j<g.index.count;j+=3){
        const sourceIndices=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)]
        if(sourceIndices.every(k=>finish.getW(k)===4)){omitted++;continue}
        const order=part%2?[0,2,1]:[0,1,2]
        for(const n of order){
          const from=sourceIndices[n],actual=asset.vertices[asset.indices[cursor++]]
          point.fromBufferAttribute(position,from).applyMatrix4(transform)
          assert.deepEqual(actual.slice(0,3),point.toArray().map(Math.fround),'triangle position / winding')
          const tag=finish.getW(from)
          const rgb=[finish.getX(from),finish.getY(from),finish.getZ(from)]
          // Independent per-corner material oracle using source finish tags
          // and Three's sRGB-to-linear conversion at factory colours.
          const tint=tag<0?paintLinear:tag>2&&tag<=3?rimLinear:new T.Color(0xffffff)
          assert.deepEqual(actual.slice(3),rgb.map((v,i)=>Math.fround(Math.min(1,Math.max(0,v*tint.toArray()[i])))),'linear albedo')
        }
        triangles++
      }
    }
    assert.equal(omitted,16,'only the shader-positioned glyph triangles are excluded from the solid source')
    assert.equal(triangles,11476)
    assert.equal(cursor,asset.indices.length)
    for(const p of receipt.parts.slice(1)){
      const wheel=asset.vertices.slice(p.firstVertex,p.firstVertex+p.vertices)
      const min=Math.min(...wheel.map(v=>v[1])),max=Math.max(...wheel.map(v=>v[1]))
      assert(min<.002&&max>.676&&max<.678)
    }
  }finally{car.userData.release()}
})

test('checked-in asset and source hashes regenerate byte for byte without a browser',()=>{
  assert.equal(receipt.sourceRevision,revision);assert.equal(receipt.threeRevision,'187')
  assert.equal(Object.keys(receipt.sourceSha256).length,97)
  assert(receipt.sourceSha256['src/cars.js'])
  assert(receipt.sourceSha256['src/garage.js'])
  assert(receipt.sourceSha256['package-lock.json'])
  const output=execFileSync(process.execPath,[fileURLToPath(new URL('export-kaido.mjs',dir)),'--check'],{encoding:'utf8'})
  assert.equal(JSON.parse(output).assetSha256,receipt.assetSha256)
})
