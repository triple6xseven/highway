import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {makeCar} from '../../../../src/cars.js'
import {models,stockFinish,rims} from '../../../../src/garage.js'

const dir=new URL('.',import.meta.url),read=async name=>readFile(new URL(name,dir))
const bytes=await read('ZxcMobile.json'),asset=JSON.parse(bytes),receipt=JSON.parse(await read('ZxcMobile.provenance.json'))
const revision='2bb35b1ea71b80acae63d5effbf8e616adc08274',ID=31
const mouths=[[1.01,.237,.53],[1.01,.237,.688]]
const glass=[.026,.050,.073].map(Math.fround)

test('bounded static ZXC Mobile mesh keeps its pinned geometry, exact ID, and golden bytes',()=>{
  assert.deepEqual(Object.keys(asset),['schemaVersion','sourceRevision','vehicleId','vertices','indices'])
  assert.equal(asset.schemaVersion,1);assert.equal(asset.vehicleId,ID);assert.equal(asset.sourceRevision,revision)
  assert.equal(models[ID][0],'ZXC mobile')
  const digest=createHash('sha256').update(bytes).digest('hex')
  assert.equal(digest,'3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca')
  assert.equal(digest,receipt.assetSha256);assert.equal(receipt.assetBytes,bytes.length)
  assert.equal(asset.vertices.length,24051);assert.equal(asset.indices.length,59532)
  assert.equal(receipt.triangles,19844)
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  for(const row of asset.vertices){
    assert.equal(row.length,6);assert(row.every(Number.isFinite))
    assert(row.slice(3).every(n=>n>=0&&n<=1))
    for(let i=0;i<3;i++){min[i]=Math.min(min[i],row[i]);max[i]=Math.max(max[i],row[i])}
  }
  assert.deepEqual({min,max},receipt.bounds)
  assert(min[1]>=0&&min[1]<.002,'stock tread meets road to approximately 1 mm')
  assert(min[2]<-2.29&&max[2]>2.28&&Math.abs(min[0]+max[0])<1e-6&&max[1]>1.29)
  assert(asset.indices.every(i=>Number.isSafeInteger(i)&&i>=0&&i<asset.vertices.length))
  assert.equal(new Set(asset.indices).size,asset.vertices.length)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<asset.indices.length;i+=3){
    a.fromArray(asset.vertices[asset.indices[i]])
    b.fromArray(asset.vertices[asset.indices[i+1]])
    c.fromArray(asset.vertices[asset.indices[i+2]])
    assert(b.sub(a).cross(c.sub(a)).lengthSq()>1e-20,'all exported faces have surface area')
  }
  assert.equal(receipt.parts[0].skippedDegenerateTriangles,80)
  assert.equal(receipt.parts[0].skippedGlyphTriangles,16)
  assert.equal(receipt.parts[5].triangles,912)
  assert.equal(receipt.parts[5].vertices,567)
  assert.equal(receipt.parts[5].skippedHaloTriangles,8)
  assert.equal(receipt.parts[5].skippedHeadlightCoverTriangles,552)
  assert.equal(receipt.glazing.staticOpaque,true)
  assert.equal(receipt.glazing.kind,1)
  assert.deepEqual(receipt.finish,{paint:'Factory custom coat',paintHex:'C2CBD8',rims:'Silver',rimHex:'FFFFFF'})
  assert.deepEqual(receipt.sideExitExhaust,{side:'right',mouths})
})

test('all nonzero source solid triangles and exact window geometry survive ordered export',()=>{
  const stock=stockFinish(ID),paint=stock.coat,rim=rims[stock.rim][1]
  assert.equal(paint,0xc2cbd8);assert.equal(rim,0xffffff)
  const paintLinear=new T.Color(paint),rimLinear=new T.Color(rim),plain=new T.Color(0xffffff)
  const car=makeCar(paint,'hero',ID,{},true)
  try{
    car.userData.customize(paint,false,rim)
    car.updateMatrixWorld(true)
    assert.equal(car.userData.exhaustSide,1);assert.deepEqual(car.userData.exhaust,mouths)
    const solid=[],panes=[]
    car.traverse(o=>{if(o.geometry?.attributes.finish)solid.push(o);if(o.geometry?.attributes.glazing)panes.push(o)})
    assert.equal(solid.length,2);assert.equal(solid[1].count,4);assert.equal(panes.length,1)
    const models=[solid[0],...Array(4).fill(solid[1]),panes[0]]
    const instance=new T.Matrix4(),point=new T.Vector3()
    let triangles=0,cursor=0,factoryCorners=0,windowTriangles=0
    const omitted={glyph:0,zero:0,halo:0,cover:0}
    for(const [part,mesh] of models.entries()){
      const transform=mesh.matrixWorld.clone(),window=part===5
      if(part>0&&part<5){
        mesh.getMatrixAt(part-1,instance);transform.multiply(instance)
        assert.equal(Math.sign(transform.determinant()),part%2?-1:1)
      }
      const {geometry:g}=mesh
      const position=g.attributes.position,finish=g.attributes.finish,glaze=g.attributes.glazing
      for(let j=0;j<g.index.count;j+=3){
        const sourceIndices=[g.index.getX(j),g.index.getX(j+1),g.index.getX(j+2)]
        if(window){
          const kind=glaze.getX(sourceIndices[0])
          assert(sourceIndices.every(k=>glaze.getX(k)===kind))
          if(kind===0){omitted.halo++;continue}
          if(kind===2){omitted.cover++;continue}
          assert.equal(kind,1)
        }else if(sourceIndices.every(k=>finish.getW(k)===4)){omitted.glyph++;continue}
        const xyz=sourceIndices.map(k=>point.fromBufferAttribute(position,k).applyMatrix4(transform).toArray().map(Math.fround))
        const [a,b,c]=xyz.map(row=>new T.Vector3().fromArray(row))
        if(b.sub(a).cross(c.sub(a)).lengthSq()===0){assert.equal(part,0);omitted.zero++;continue}
        const order=part>0&&part<5&&part%2?[0,2,1]:[0,1,2]
        for(const n of order){
          const from=sourceIndices[n],actual=asset.vertices[asset.indices[cursor++]]
          assert.deepEqual(actual.slice(0,3),xyz[n],'actual source position/winding')
          if(window){
            assert.deepEqual(actual.slice(3),glass,'UV/axis channels must not be copied as color')
            continue
          }
          const tag=finish.getW(from),rgb=[finish.getX(from),finish.getY(from),finish.getZ(from)]
          if(tag===6)factoryCorners++
          const tint=tag<0?paintLinear:tag>2&&tag<=3?rimLinear:plain
          const color=tint.toArray()
          assert.deepEqual(actual.slice(3),rgb.map((v,i)=>Math.fround(Math.min(1,Math.max(0,v*color[i])))))
        }
        triangles++
        if(window)windowTriangles++
      }
    }
    assert.deepEqual(omitted,{glyph:16,zero:80,halo:8,cover:552})
    assert(factoryCorners>10000,'detailed source factory livery must not disappear or be re-tinted')
    assert.equal(windowTriangles,912);assert.equal(triangles,19844);assert.equal(cursor,asset.indices.length)
    for(const p of receipt.parts.slice(1,5)){
      const wheel=asset.vertices.slice(p.firstVertex,p.firstVertex+p.vertices)
      const min=Math.min(...wheel.map(v=>v[1])),max=Math.max(...wheel.map(v=>v[1]))
      assert(min<.002&&max>.676&&max<.678)
    }
  }finally{car.userData.release()}
})

test('actual exported right-side exhaust mouths remain two recessed pipes without a mirrored left outlet',()=>{
  const g=new T.BufferGeometry(),part=receipt.parts[0]
  g.setAttribute('position',new T.Float32BufferAttribute(asset.vertices.slice(0,part.vertices).flatMap(v=>v.slice(0,3)),3))
  g.setIndex(asset.indices.slice(0,part.triangles*3))
  const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(g,material),ray=new T.Raycaster()
  try{
    const hit=(x,y,z)=>{
      ray.set(new T.Vector3(x,y,z),new T.Vector3(-Math.sign(x),0,0))
      const face=ray.intersectObject(mesh)[0]
      assert(face,'body mesh must actually intersect this source exhaust probe')
      return face.point.x
    }
    for(const [x,y,z] of mouths){
      const lip=hit(2,y+.049,z),bore=hit(2,y,z)
      assert(Math.abs(lip-x)<.008&&lip-bore>.018,'original right-side lip and recessed bore')
      assert(Math.abs(hit(-2,y+.049,z))<Math.abs(hit(-2,y,z)),
        'left sill does not contain a mirrored recessed pipe')
    }
    // Complete rear mesh survival is independently checked triangle by
    // triangle above; these probes explicitly protect the side-exit detail.
  }finally{g.dispose();material.dispose()}
})

test('both generated car goldens and pinned source closure remain reproducible',()=>{
  assert.equal(receipt.sourceRevision,revision);assert.equal(receipt.threeRevision,'187')
  const kaido=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('export-kaido.mjs',dir)),'--check'],{encoding:'utf8'}))
  assert.equal(kaido.assetSha256,'ca53b234a52c78634b066b80653694552f524f0f34f1300954436f298a01bff0')
  assert.equal(Object.keys(receipt.sourceSha256).length,97)
  assert(receipt.sourceSha256['src/zxc-coachwork.js'])
  assert(receipt.sourceSha256['src/zxc-glass.js'])
  assert(receipt.sourceSha256['src/cars.js'])
  const output=execFileSync(process.execPath,[fileURLToPath(new URL('export-zxc-mobile.mjs',dir)),'--check'],{encoding:'utf8'})
  assert.equal(JSON.parse(output).assetSha256,receipt.assetSha256)
})
