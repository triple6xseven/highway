// Canonical, offline build step. Both a game exporter and a DCC exporter can
// produce this restricted GLB profile. Never load a GLB or parse JSON in draw().
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fitPart,partAt} from '../../../../src/body-kit-code.js'
export const digest = data => createHash('sha256').update(data).digest('hex')
const int = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max
const one = list => { assert(Array.isArray(list) && list.length === 1); return list[0] }
const only = (obj, keys) => assert(obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every(k => keys.includes(k)), 'unsupported GLB field')
const idOK = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,62}$/.test(id)
const idHashOK = h => typeof h === 'string' && /^[a-f0-9]{64}$/.test(h)
const bounded = (x, a, b) => Number.isFinite(x) && x >= a && x <= b

// Pure function; one bounded mesh, verified by digest *before* decoding.
// No global ID/URI lookup. Transforms, extra primitives, textures, animation,
// non-opaque surfaces and unknown extensions must be separately baked/supported.
export function bakeVehicleLOD(bytes, {selector, sha256}) {
  assert(Buffer.isBuffer(bytes) && bytes.length >= 32 && bytes.length <= 8 * 1024 * 1024)
  assert(idOK(selector) && idHashOK(sha256) && digest(bytes) === sha256, 'selector/digest')
  const word = i => bytes.readUInt32LE(i)
  assert(bytes.toString('ascii', 0, 4) === 'glTF' && word(4) === 2 && word(8) === bytes.length)
  const jsonLen = word(12), binHeader = 20 + jsonLen
  assert(jsonLen % 4 === 0 && jsonLen <= 1024 * 1024 && binHeader + 8 <= bytes.length && word(16) === 0x4e4f534a)
  const binLength = word(binHeader), start = binHeader + 8
  assert(binLength % 4 === 0 && word(binHeader + 4) === 0x004e4942 && start + binLength === bytes.length)
  const doc = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes.subarray(20, binHeader)))
  only(doc, ['asset','scene','scenes','nodes','meshes','materials','buffers','bufferViews','accessors'])
  assert(doc.asset.version === '2.0' && (doc.scene ?? 0) === 0)
  const scene = one(doc.scenes), node = one(doc.nodes), mesh = one(doc.meshes)
  only(scene, ['name','nodes']); assert(one(scene.nodes) === 0)
  only(node, ['mesh','name']); assert(node.name === selector && node.mesh === 0)
  only(mesh, ['name','primitives'])
  const p = one(mesh.primitives), mat = one(doc.materials)
  only(p, ['attributes','indices','material','mode']); assert((p.mode ?? 4) === 4 && p.material === 0)
  only(p.attributes, ['POSITION','NORMAL','_FINISH'])
  only(mat, ['name','doubleSided','alphaMode','pbrMetallicRoughness'])
  assert(mat.name === 'legacy-finish-import' && mat.doubleSided === true && (mat.alphaMode ?? 'OPAQUE') === 'OPAQUE')
  const pbr = mat.pbrMetallicRoughness
  only(pbr, ['metallicFactor','roughnessFactor'])
  assert(pbr.metallicFactor === 0 && pbr.roughnessFactor === 1, 'carrier is not neutral')
  const buffer = one(doc.buffers); only(buffer, ['byteLength'])
  assert(int(buffer.byteLength,binLength - 3,binLength))
  assert(Array.isArray(doc.accessors) && doc.accessors.length === 4 && Array.isArray(doc.bufferViews) && int(doc.bufferViews.length,1,4))
  const ids = [p.attributes.POSITION,p.attributes.NORMAL,p.attributes._FINISH,p.indices]
  assert(ids.every(i => int(i,0,3)) && new Set(ids).size === 4)
  function view(i, type, componentType, width, n) {
    const a=doc.accessors[i]; only(a,['name','bufferView','byteOffset','count','type','componentType','normalized','min','max'])
    assert(a.type === type && a.componentType === componentType && !a.normalized && int(a.bufferView,0,doc.bufferViews.length-1))
    assert(int(a.count, 3, componentType === 5123 ? 300000 : 65536))
    const b=doc.bufferViews[a.bufferView];only(b,['name','buffer','byteOffset','byteLength','byteStride','target'])
    const offset=b.byteOffset ?? 0, local=a.byteOffset ?? 0, size=width*n, stride=b.byteStride ?? size
    assert(b.buffer === 0 && int(offset,0,buffer.byteLength) && int(b.byteLength,size,buffer.byteLength-offset))
    assert(int(stride,size,252) && stride % width === 0 && int(local,0,b.byteLength-size) && (offset+local)%width===0)
    assert(local+(a.count-1)*stride+size <= b.byteLength)
    if(componentType===5123) assert(b.byteStride===undefined && (!b.target || b.target === 34963))
    else assert(!b.target || b.target===34962)
    return {start:start+offset+local, stride, count:a.count, accessor:a}
  }
  const pos=view(ids[0],'VEC3',5126,4,3), norm=view(ids[1],'VEC3',5126,4,3), finish=view(ids[2],'VEC4',5126,4,4), idx=view(ids[3],'SCALAR',5123,2,1)
  const v=pos.count, i=idx.count, ix=128+v*40
  assert(norm.count===v && finish.count===v && i%3===0)
  const pack=Buffer.alloc(ix+i*2)
  pack.write('HWNMESH1'); pack.writeUInt16LE(1,8); pack.writeUInt16LE(128,10); pack.writeUInt32LE(4,12)
  pack.writeUInt32LE(v,16); pack.writeUInt32LE(i,20); pack.writeUInt16LE(40,24); pack.writeUInt16LE(2,26)
  pack.writeUInt32LE(128,28); pack.writeUInt32LE(ix,32); pack.writeUInt32LE(pack.length,36)
  Buffer.from(sha256,'hex').copy(pack,64); pack.writeUInt32LE(0x5a584301,108)
  const lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity]
  for(let k=0;k<v;k++) {
    const at=128+k*40
    // Copy exact component bytes; no normalization, rounding or tuple reorder.
    for(const [a,offset,width] of [[pos,0,12],[norm,12,12],[finish,24,16]]) {
      const o=a.start+k*a.stride;bytes.copy(pack,at+offset,o,o+width)
    }
    let n2=0
    for(let d=0;d<3;d++) {
      const x=pack.readFloatLE(at+4*d), n=pack.readFloatLE(at+12+d*4)
      assert(Number.isFinite(x) && Math.abs(x)<20 && bounded(pack.readFloatLE(at+24+4*d),0,2),'position/finish')
      n2+=n*n; lo[d]=Math.min(lo[d],x); hi[d]=Math.max(hi[d],x)
    }
    const tag=pack.readFloatLE(at+36)
    assert(bounded(n2,.8,1.2) && (bounded(tag,-2,3)||tag===6),'normal/finish tag')
  }
  // JSON loses the sign of a zero bound; treat geometrically equal zero as zero.
  for(const [k,x] of [...lo,...hi].entries()) pack.writeFloatLE(x || 0,40+k*4)
  const close=(a,b)=>Array.isArray(a)&&a.length===3&&a.every((x,k)=>Math.fround(x)===b[k])
  assert(close(pos.accessor.min, lo) && close(pos.accessor.max, hi),'GLB bounds mismatch')
  for(let k=0;k<i;k++) {
    const index=bytes.readUInt16LE(idx.start+k*idx.stride);assert(index<v,'out-of-range index');pack.writeUInt16LE(index,ix+k*2)
  }
  return {pack, descriptor:{sourceGLBSHA256:sha256,sha256:digest(pack),bytes:pack.length,vertexCount:v,indexCount:i,
    diskStride:40,indexBytes:2,geometryBytes:v*40+i*2,gpuBytes:v*48+i*2,bounds:{min:lo,max:hi},layoutID:0x5a584301}}
}

// Stable appearance ID never contains a content hash or LOD revision. Quality
// tiers select separate verified descriptors; physically identical references
// share bytes. All tiers keep the same material semantics and vehicle-local pivot.
export function compileVehicleAssets(assets, read) {
  assert(Array.isArray(assets) && int(assets.length,1,1024))
  const ids=new Set(), sources=new Map(), blobs=new Map(), result=[]
  const registry=new Map([['kaido',1],['zxc-mobile',31]])
  const slots=['front','skirts','arches','rear','wing']
  let packedTotal=0
  for(const a of assets) {
    assert(typeof a.id==='string' && /^vehicle\.[a-z0-9-]+\.(front|skirts|arches|rear|wing)\.part-[1-5]$/.test(a.id) && !ids.has(a.id))
    assert(int(a.legacyVehicleID,0,32) && int(a.originalKitCode,1,0xfffff) && Array.isArray(a.lods) && int(a.lods.length,1,4))
    const [,vehicle,slot,partName]=a.id.split('.'), slotIndex=slots.indexOf(slot), part=Number(partName.slice(5))
    const code=fitPart(0,slotIndex,part)
    assert(registry.get(vehicle)===a.legacyVehicleID && code===a.originalKitCode && partAt(code,slotIndex)===part &&
      !(slot==='wing' && part===1),'vehicle/slot/kit does not identify a mesh')
    ids.add(a.id); const levels=[], names=new Set();let prev=Infinity
    for(const l of a.lods) {
      assert(idOK(l.id) && !names.has(l.id) && idOK(l.selector) && idHashOK(l.sha256))
      assert(int(l.minProjectedPixels,0,8192) && l.minProjectedPixels<prev); prev=l.minProjectedPixels; names.add(l.id)
      let r=sources.get(l.sha256)
      if(!r) {
        const {pack,descriptor}=bakeVehicleLOD(read(l.sha256),l)
        packedTotal+=pack.length; assert(packedTotal<=64*1024*1024,'per-package asset budget exceeded')
        r={selector:l.selector,descriptor}; sources.set(l.sha256,r);blobs.set(descriptor.sha256,pack)
      } else assert.equal(r.selector,l.selector,'a shared GLB must name the same baked node')
      levels.push({id:l.id,minProjectedPixels:l.minProjectedPixels,...r.descriptor})
    }
    assert(prev===0,'missing terminal LOD')
    result.push({id:a.id,legacyVehicleID:a.legacyVehicleID,originalKitCode:a.originalKitCode,
      pivot:[0,0,0],material:'legacy-finish-opaque',lods:levels})
  }
  return {manifest:{schema:1,assets:result},blobs}
}
