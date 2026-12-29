// Independent byte reader: compare each field to the real, newly created
// browser objects, not to an intermediate emitted by the pack writer.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Matrix4} from 'three'
import {makeCar} from '../../../../../src/cars.js'
import {models,carTitle,stockFinish,paints,rims} from '../../../../../src/garage.js'
const out=process.argv[2];assert(out&&process.argv.length===3)
const catalog=JSON.parse(readFileSync(join(out,'fleet.json')))
const sha=b=>createHash('sha256').update(b).digest('hex')
const file=h=>readFileSync(join(out,'meshes',h+'.bin'))
const stats={cars:0,drawPacketsChecked:0,fieldsCompared:0,indexCornersCompared:0,sourcePoses:0,stockInstancedPayload:0,stockDuplicatedPayload:0,
  stockVertices:0,stockTriangles:0,maxSelectedBytes:0,allBytes:0}
const seen=new Set(),counts={}
for(let id=0;id<models.length;id++){
  const row=catalog.vehicles[id];assert.equal(row.vehicleID,id);assert.equal(row.name,models[id][0]);assert.equal(row.displayName,carTitle(id))
  const f=stockFinish(id),paint=f.coat??paints[f.paint][1],rim=rims[f.rim][1]
  assert.equal(Number.parseInt(row.paint,16),paint);assert.equal(Number.parseInt(row.rim,16),rim)
  for(const close of [false,true]){
    const car=makeCar(paint,'hero',id,{closeCarDetail:close},true)
    try{
      car.userData.customize(paint,false,rim);car.userData.drive();car.updateMatrixWorld(true)
      const meshes=[];car.traverse(o=>{if(o.isMesh&&o!==car.userData.shadow)meshes.push(o)})
      assert.equal(meshes.length,3);let selected=0
      for(const m of meshes){
        const g=m.geometry,a=g.attributes, wheel=!!m.isInstancedMesh
        const kind=a.glazing?3:(!a.finish?2:1), hash=wheel?(close?row.closeWheel:row.wheel):(a.finish?row.body:row.optic)
        const buf=file(hash),read=new DataView(buf.buffer,buf.byteOffset,buf.byteLength)
        assert.equal(sha(buf),hash);seen.add(hash);selected+=buf.length
        const info=catalog.assets[hash],stride=[0,28,24,32][kind]
        assert.equal(buf.toString('ascii',0,8),'HWNMESH1');assert.equal(buf.readUInt32LE(108),0x464c5400+kind)
        assert.equal(buf.readUInt32LE(16),a.position.count);assert.equal(buf.readUInt32LE(20),g.index.count)
        assert.equal(info.byteCount,buf.length);assert.equal(info.vertexCount,a.position.count);assert.equal(info.indexCount,g.index.count)
        assert.equal(Object.values(info.trianglesByFinish).reduce((a,b)=>a+b,0),g.index.count/3)
        assert.equal(read.getUint16(24,true),stride);assert.equal(read.getUint32(32,true),128+stride*a.position.count)
        assert.equal(buf.length,128+stride*a.position.count+g.index.count*2)
        assert.deepEqual(m.matrixWorld.elements,wheel?row.wheelWorld:a.finish?row.bodyWorld:row.opticWorld)
        if(!close){
          stats.stockInstancedPayload+=buf.length-128
          stats.stockDuplicatedPayload+=(wheel?4:1)*(buf.length-128)
          stats.stockVertices+=a.position.count*(wheel?4:1);stats.stockTriangles+=g.index.count*(wheel?4:1)/3
          for(const [k,v] of Object.entries(info.trianglesByFinish))counts[k]=(counts[k]??0)+v*(wheel?4:1)
        }
        // Source buffers may contain -0 and signed, normalized int16 normals;
        // compare storage bits rather than converting them through doubles.
        const eqAttr=(attr,componentBytes,byteOffset)=>{
          const src=Buffer.from(attr.array.buffer,attr.array.byteOffset,attr.array.byteLength)
          const width=componentBytes*attr.itemSize
          for(let i=0;i<attr.count;i++){
            const start=128+i*stride+byteOffset
            assert(buf.subarray(start,start+width).equals(src.subarray(i*width,(i+1)*width)),'vertex bytes')
          }
          stats.fieldsCompared+=attr.count*attr.itemSize
        }
        eqAttr(a.position,4,0)
        if(a.normal)eqAttr(a.normal,2,12)
        if(a.finish)eqAttr(a.finish,2,20)
        if(a.color)eqAttr(a.color,4,kind===3?20:12)
        if(a.glazing)eqAttr(a.glazing,1,18)
        const srcIndex=Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength)
        assert(buf.subarray(128+stride*a.position.count).equals(srcIndex),'every source triangle and winding')
        stats.indexCornersCompared+=g.index.count;stats.drawPacketsChecked++
        if(wheel){
          const mat=new Matrix4()
          for(let i=0;i<4;i++){m.getMatrixAt(i,mat);assert.deepEqual(row.restWheelMatrices[i],mat.elements.map(x=>x||0))}
          // Source-only compatibility: standard and close wheels share the
          // authored rig. No native steering or simulation is being installed.
          for(const [rack,front,rear] of [[.45,1.3,-.65],[-.65,-2.16,.93]]){
            car.userData.drive(rack,front,0,0,0,rear)
            for(let i=0;i<4;i++){
              m.getMatrixAt(i,mat);assert.equal(mat.determinant()<0,i%2===0)
              assert.deepEqual(mat.elements.slice(12),row.restWheelMatrices[i].slice(12));stats.sourcePoses++
            }
          }
        }
        if(!wheel && a.finish)assert.deepEqual(row.wingCuts,Array.from(g.userData.wingCuts??[]))
      }
      stats.maxSelectedBytes=Math.max(stats.maxSelectedBytes,selected)
    }finally{car.userData.release()}
  }
  stats.cars++
}
for(const h of seen)stats.allBytes+=file(h).length
assert.deepEqual([...seen].sort(),Object.keys(catalog.assets).sort());assert.equal(seen.size,130);assert.equal(readdirSync(join(out,'meshes')).length,130)
assert.equal(catalog.vehicles[32].displayName,'TAXI RAMANCHIK');assert.equal(catalog.vehicles[31].exhaustSide,1)
assert(counts['mixed.factoryPrint.paint']>0 && counts.plateGlyph>0 && counts.glass>0 && counts.cover>0)
console.log('FLEET_ORIGINAL_SOURCE_PASS',JSON.stringify({...stats,uniqueResources:seen.size,classes:counts}))
