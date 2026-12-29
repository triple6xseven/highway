// Offline compiler, not a render-time geometry factory. Fail closed if the
// source registry, shader family, ABI, or authored index stream changes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdirSync,renameSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import * as T from 'three'
import {makeCar} from '../../../../../src/cars.js'
import {models,carTitle,stockFinish,paints,rims} from '../../../../../src/garage.js'

const root=fileURLToPath(new URL('../../../../../',import.meta.url))
export const srcTree='bdbde5d7dbbece7035d350a02891de8e59e17daf'
const sha=b=>createHash('sha256').update(b).digest('hex')
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
const header=128
const profiles={1:[28,'stock.finish'],2:[24,'lamp.additive'],3:[32,'zxc.glazing']}
const hex=v=>v.toString(16).padStart(6,'0').toUpperCase()
export const stock=id=>{
  const f=stockFinish(id); assert.equal(f.stripe,false)
  return [f.coat??paints[f.paint][1],rims[f.rim][1]]
}
function attribute(a,kind,n,size,normalized=false){
  assert(a && a.array.constructor===kind && a.itemSize===size && a.count===n &&
    a.normalized===normalized && !a.isInterleavedBufferAttribute && a.array.length===n*size,'attribute ABI')
}
export function geometry(o,layout){
  const g=o.geometry, a=g.attributes,n=a.position.count,ix=g.index?.array, [stride,kind]=profiles[layout]
  const wanted=layout===1?['position','normal','finish',...(o.isInstancedMesh?['livery']:[])]:layout===2?['position','color']:['position','color','normal','glazing']
  assert.deepEqual(Object.keys(a).sort(),wanted.sort(),'unhandled attribute')
  assert(ix instanceof Uint16Array && n>0 && n<=32768 && ix.length>0 && ix.length<=196608 && ix.length%3===0)
  assert(g.groups.length===0 && g.drawRange.start===0 && g.drawRange.count===Infinity && !Object.keys(g.morphAttributes).length)
  attribute(a.position,Float32Array,n,3)
  if(layout!==2)attribute(a.normal,Int16Array,n,3,true)
  if(layout===1){attribute(a.finish,Uint16Array,n,4);assert(a.finish.isFloat16BufferAttribute)
    if(a.livery){attribute(a.livery,Float32Array,4,4);assert(a.livery.isInstancedBufferAttribute && a.livery.array.every(x=>x===0))}
  } else attribute(a.color,Float32Array,n,3)
  if(layout===3)attribute(a.glazing,Uint8Array,n,1)
  const ib=header+n*stride,b=Buffer.alloc(ib+ix.length*2)
  b.write('HWNMESH1',0,'ascii');b.writeUInt16LE(1,8);b.writeUInt16LE(header,10);b.writeUInt32LE(4,12)
  b.writeUInt32LE(n,16);b.writeUInt32LE(ix.length,20);b.writeUInt16LE(stride,24);b.writeUInt16LE(2,26)
  b.writeUInt32LE(header,28);b.writeUInt32LE(ib,32);b.writeUInt32LE(b.length,36);b.writeUInt32LE(0x464c5400+layout,108)
  // Source digest binds the canonical original attribute arrays (not a GLB
  // that never existed). Geometry identity does not include name or paint.
  const hash=createHash('sha256');hash.update('highway.stock.geometry.v1:'+kind+':'+n+':'+ix.length+';')
  const arrays=[a.position,a.normal,a.finish,a.color,a.glazing].filter(Boolean).map(attr=>attr.array).concat(ix)
  for(const raw of arrays)hash.update(Buffer.from(raw.buffer,raw.byteOffset,raw.byteLength))
  hash.digest().copy(b,64)
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  const counts={}
  for(let i=0;i<n;i++){
    const p=header+i*stride
    for(let k=0;k<3;k++){
      const v=a.position.array[3*i+k];assert(Number.isFinite(v)&&Math.abs(v)<20);b.writeFloatLE(v,p+4*k);lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)
      if(layout!==2)b.writeInt16LE(a.normal.array[3*i+k],p+12+2*k)
      if(layout!==1){
        const c=a.color.array[3*i+k];assert(Number.isFinite(c));b.writeFloatLE(c,p+(layout===2?12:20)+4*k)
      }
    }
    if(layout===1)for(let k=0;k<4;k++){
      const bits=a.finish.array[4*i+k];assert((bits&0x7c00)!==0x7c00);b.writeUInt16LE(bits,p+20+k*2)
    }
    if(layout===3){assert(a.glazing.getX(i)<=2);b[p+18]=a.glazing.getX(i)}
  }
  for(let j=0;j<ix.length;j+=3){
    const types=[]
    for(let k=0;k<3;k++){
      const v=ix[j+k];assert(v<n);b.writeUInt16LE(v,ib+(j+k)*2)
      const w=layout===1?a.finish.getW(v):null
      const type=layout===2?'halo':layout===3?['halo','glass','cover'][a.glazing.getX(v)]:
        w<0?'paint':w<=1?'trim':w<=2?'brake':w<=3?'rim':w===4?'plateGlyph':w===5?'opaqueCabin':w===6?'factoryPrint':null
      assert(type,'unhandled triangle shading class');types.push(type)
    }
    const face=types.every(t=>t===types[0])?types[0]:'mixed.'+[...new Set(types)].sort().join('.')
    counts[face]=(counts[face]??0)+1
  }
  ;[...lo,...hi].forEach((v,i)=>b.writeFloatLE(v||0,40+i*4))
  return {bytes:b,meta:{digest:sha(b),kind,vertexCount:n,indexCount:ix.length,byteCount:b.length,trianglesByFinish:counts}}
}
function cuts(a,count){
  const result=Array.from(a??[]);assert(result.length<=32 && result.length%2===0)
  for(let i=0;i<result.length;i++)assert(Number.isInteger(result[i])&&result[i]>=0&&result[i]<=count&&result[i]%3===0&&(!i||result[i]>result[i-1]))
  return result
}
function finiteMatrix(m){
  assert(m.elements.every(x=>Number.isFinite(x)&&Math.abs(x)<20) && Math.abs(m.determinant())>.001)
  return [...m.elements]
}
export function bake(output){
  assert.equal(git('rev-parse','HEAD:src'),srcTree)
  assert.equal(git('status','--porcelain','--','src','package.json','package-lock.json'),'')
  assert.equal(T.REVISION,'187');assert.equal(models.length,33);assert.equal(new Uint8Array(new Uint16Array([1]).buffer)[0],1,'little-endian toolchain')
  assert(!existsSync(output),'output must not exist')
  const target=resolve(output), tmp=mkdtempSync(join(dirname(target),'.fleet-build-'))
  let done=false
  try{
    const blobDir=join(tmp,'meshes');mkdirSync(blobDir)
    const assets={},cars=[],stats={sourceInstancePayloadBytes:0,perCarSharedPayloadBytes:0,uniqueFleetPayloadBytes:0,packBytes:0}
    const store=({bytes,meta})=>{
      if(!assets[meta.digest]){
        const {digest,...row}=meta;assets[digest]=row;writeFileSync(join(blobDir,digest+'.bin'),bytes,{flag:'wx'})
        stats.packBytes+=bytes.length;stats.uniqueFleetPayloadBytes+=bytes.length-header
      } else assert.equal(assets[meta.digest].byteCount,bytes.length)
      return meta.digest
    }
    for(let id=0;id<models.length;id++){
      const [color,rims]=stock(id),car=makeCar(color,'hero',id,{},true)
      try{
        car.userData.customize(color,false,rims);car.userData.drive();car.updateMatrixWorld(true)
        const solids=[],wheels=[],lights=[]
        car.traverse(o=>{if(!o.isMesh||o===car.userData.shadow)return
          if(o.geometry.attributes.finish)(o.isInstancedMesh?wheels:solids).push(o)
          else lights.push(o)})
        assert(solids.length===1 && wheels.length===1 && wheels[0].count===4 && lights.length===1)
        const [body]=solids,[tyre]=wheels,[lamp]=lights
        assert.equal(body.material,tyre.material);assert.equal(body.material.side,T.DoubleSide);assert(body.material.depthWrite&&!body.material.transparent)
        assert.deepEqual(body.material.defines,id===31?{SOLID_COAT:1,PERIOD_COAT:1}:{SOLID_COAT:1})
        assert(lamp.material.transparent && !lamp.material.depthWrite && lamp.material.side===T.FrontSide)
        assert.equal(lamp.parent,body)
        if(id===31){assert(lamp.material.blending===T.CustomBlending&&lamp.material.blendSrc===T.OneFactor&&lamp.material.blendDst===T.OneMinusSrcAlphaFactor)}
        else assert(lamp.material.blending===T.AdditiveBlending && lamp.material.vertexColors)
        const b=geometry(body,1),w=geometry(tyre,1),l=geometry(lamp,id===31?3:2)
        const close=makeCar(color,'hero',id,{closeCarDetail:true},true)
        let closeWheel
        try{
          const detail=[];close.traverse(m=>{if(m.isInstancedMesh)detail.push(m)})
          assert(detail.length===1 && detail[0].count===4);assert.deepEqual(detail[0].material.defines,tyre.material.defines)
          assert.deepEqual(detail[0].instanceMatrix.array,tyre.instanceMatrix.array)
          closeWheel=store(geometry(detail[0],1))
        }finally{close.userData.release()}
        const perCar=b.bytes.length+w.bytes.length+l.bytes.length-3*header
        stats.perCarSharedPayloadBytes+=perCar;stats.sourceInstancePayloadBytes+=perCar+3*(w.bytes.length-header)
        const bodyWorld=finiteMatrix(body.matrixWorld),wheelWorld=finiteMatrix(tyre.matrixWorld),lampWorld=finiteMatrix(lamp.matrixWorld)
        const matrices=Array.from({length:4},(_,i)=>{const m=new T.Matrix4();tyre.getMatrixAt(i,m);return finiteMatrix(m)})
        cars.push({vehicleID:id,name:models[id][0],displayName:carTitle(id),paint:hex(color),rim:hex(rims),
          shaderProfile:id===31?'zxc.period.dry':'legacy.dry',body:store(b),wheel:store(w),closeWheel,optic:store(l),
          bodyWorld,wheelWorld,opticWorld:lampWorld,restWheelMatrices:matrices,
          wingCuts:cuts(body.geometry.userData.wingCuts,b.meta.indexCount),
          exhaust:car.userData.exhaust.map(p=>{assert(p.length===3&&p.every(Number.isFinite));return [...p]}),
          exhaustSide:car.userData.exhaustSide??0})
      }finally{car.userData.release()}
    }
    const catalogue={format:'HighwayStockFleet',version:1,sourceTree:srcTree,threeRevision:187,vehicles:cars,assets}
    const data=Buffer.from(JSON.stringify(catalogue)+'\n')
    assert(data.length<196608,'catalogue cap');writeFileSync(join(tmp,'fleet.json'),data)
    renameSync(tmp,target);done=true
    return {...stats,vehicles:cars.length,uniqueGeometry:Object.keys(assets).length,catalogueBytes:data.length,catalogueSHA256:sha(data)}
  } finally {if(!done)rmSync(tmp,{recursive:true,force:true})}
}
if(process.argv[1] && pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  assert.equal(process.argv.length,3,'node bake-fleet.mjs <new output directory>')
  console.log('FLEET_STOCK_BAKE',JSON.stringify(bake(process.argv[2])))
}
