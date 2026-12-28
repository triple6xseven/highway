import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {endianness} from 'node:os'
import {binaryName,manifestName,sha256,withOracle,fixtures,buildScene,generate,coverage,sourceRevision} from './export-canyon.mjs'

const read=name=>readFile(new URL(name,import.meta.url))
const binary=await read(binaryName),manifest=JSON.parse(await read(manifestName)),reference=await fixtures()
const payload=d=>binary.subarray(d.offset,d.offset+d.byteLength)
const float=(descriptor,row,field)=>binary.readFloatLE(descriptor.offset+row*descriptor.stride+field*4)
const floats=(descriptor,lanes)=>{
  assert.equal(descriptor.stride,lanes*4)
  const values=new Float32Array(descriptor.count*lanes)
  for(let i=0;i<values.length;i++)values[i]=binary.readFloatLE(descriptor.offset+i*4)
  return values
}
const u16=descriptor=>{
  assert.equal(descriptor.stride,2)
  const values=new Uint16Array(descriptor.count)
  for(let i=0;i<values.length;i++)values[i]=binary.readUInt16LE(descriptor.offset+i*2)
  return values
}
function descriptors(){
  return [...manifest.sections.flatMap(s=>[s.body.vertices,s.body.indices,s.body.windows,s.halos.points,s.halos.windows]),
    manifest.skyline.indices,...manifest.skyline.layers.map(r=>r.vertices)]
}

test('bounded binary layout, hashes, original section IDs and explicit preview scope',()=>{
  assert.equal(binary.subarray(0,8).toString('ascii'),'HWCANYN1')
  assert.equal(binary.readUInt32LE(8),1);assert.equal(binary.readUInt32LE(12),binary.length)
  assert.equal(manifest.binary.filename,binaryName);assert.equal(manifest.sourceRevision,sourceRevision)
  assert.equal(manifest.binary.byteLength,binary.length);assert.equal(manifest.binary.sha256,sha256(binary))
  assert(binary.length<3_700_000,'Static scenery/ridge payload must remain bounded')
  const sorted=descriptors().sort((a,b)=>a.offset-b.offset)
  let end=16
  for(const d of sorted){
    assert(Number.isSafeInteger(d.offset)&&d.offset>=end&&d.offset%4===0)
    assert(Number.isSafeInteger(d.count)&&d.count>0&&d.byteLength===d.count*d.stride)
    assert(d.offset+d.byteLength<=binary.length)
    assert(binary.subarray(end,d.offset).every(n=>n===0))
    assert.equal(sha256(payload(d)),d.sha256)
    end=d.offset+d.byteLength
  }
  assert.equal(end,binary.length)
  const expected=[...Array.from({length:14},(_,section)=>[section,0]),[19,-1]]
  assert.deepEqual(manifest.coverage.placements.map(p=>[p.section,p.cycle]),expected)
  assert.deepEqual(manifest.sections.map(s=>s.index),expected.map(p=>p[0]))
  assert.equal(manifest.coverage.frames,2702)
  assert.equal(manifest.totals.bodyTriangles,124597)
  assert.equal(manifest.totals.bodyVertices,107714)
  assert.equal(manifest.totals.haloPoints,2139)
  assert.equal(manifest.totals.skylineTriangles,6912)
  assert.deepEqual(manifest.coverage.driveIntervalMetres,[0,1100])
  // Two genuinely observed guards; neither is an invented filler section.
  for(const [section,cycle] of [[13,0],[19,-1]]){
    const p=manifest.coverage.placements.find(p=>p.section===section&&p.cycle===cycle)
    assert(p.observedFrames>0&&p.peakBodyTriangles>0)
  }
})

// Compare direct source arrays, not a reconstruction of artistic shapes.
// This also verifies every repeated/degenerate face has kept its order.
function compareRows(descriptor,attributes){
  const lanes=attributes.reduce((n,a)=>n+a.itemSize,0),source=new Float32Array(descriptor.count*lanes)
  assert.equal(descriptor.stride,lanes*4)
  for(let i=0,k=0;i<descriptor.count;i++)for(const a of attributes){
    assert.equal(a.count,descriptor.count)
    for(let j=0;j<a.itemSize;j++)source[k++]=a.array[i*a.itemSize+j]
  }
  assert.equal(endianness(),'LE')
  assert.equal(Buffer.compare(payload(descriptor),Buffer.from(source.buffer)),0,'Original Float32 vertex bytes')
}
function compareArray(descriptor,source){
  assert.equal(descriptor.byteLength,source.byteLength)
  assert.equal(Buffer.compare(payload(descriptor),Buffer.from(source.buffer,source.byteOffset,source.byteLength)),0)
}
function checkWindow(section){
  const {vertices,indices,windows}=section.body,n=indices.count,block=manifest.layouts.windowIndexStride
  assert.equal(windows.count,Math.ceil(n/block))
  for(let i=0;i<windows.count;i++){
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
    for(let j=i*block;j<Math.min(n,(i+1)*block);j++){
      const idx=binary.readUInt16LE(indices.offset+j*2)
      assert(idx<vertices.count)
      for(let k=0;k<3;k++){
        const x=float(vertices,idx,k)
        lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)
      }
    }
    for(let k=0;k<6;k++)assert.equal(float(windows,i,k),[...lo,...hi][k],'Conservative exact indexed-window bound')
  }
}

test('every exported body, index, lamp, draw-window and skyline word matches the pinned production bake',async()=>{
  await withOracle(o=>{
    const world=buildScene(o)
    try{
      for(const row of manifest.sections){
        const source=world.sections[row.index],p=source.body.attributes,h=source.halo.attributes
        compareRows(row.body.vertices,[p.position,p.color]);compareArray(row.body.indices,source.body.index.array)
        compareArray(row.body.windows,source.window.bounds);compareRows(row.halos.points,[h.position,h.extent,h.tint])
        compareArray(row.halos.windows,source.halo.userData.haloBounds)
        assert.deepEqual(row.body.bounds.min,source.body.boundingBox.min.toArray())
        assert.deepEqual(row.body.bounds.max,source.body.boundingBox.max.toArray())
        checkWindow(row)
        // The first actual scenery band is the lower background road deck.
        // Retain every authored two-metre border point, including both ends.
        const edge=world.course.halfWidth/5.2*5.27
        for(let i=0;i<=60;i++)for(let side=0;side<2;side++){
          const p=world.sampler.point(row.first+i*2,side?edge:-edge,new o.T.Vector3())
          for(const [k,value] of [p.x,p.y-.19,p.z].entries())
            assert.equal(float(row.body.vertices,i*2+side,k),Math.fround(value),'Source deck edge at station')
        }
      }
      // Independent, recognizable source landmarks (not just a receipt):
      // bridge wall band, sloping shoulder and the first pagoda's foundation.
      const witness=(section,xyz,rgb)=>{
        const d=manifest.sections.find(s=>s.index===section).body.vertices
        for(let i=0;i<d.count;i++){
          if(xyz.every((v,k)=>float(d,i,k)===Math.fround(v))&&
            rgb.every((v,k)=>float(d,i,k+3)===Math.fround(v)))return true
        }
        return false
      }
      const width=world.course.halfWidth/5.2,paint=hex=>new o.T.Color(hex).toArray()
      let p=world.sampler.point(624,-5.52*width,new o.T.Vector3())
      assert(witness(5,[p.x,p.y-2.36,p.z],paint(0x1b153a)),'Original bridge wall')
      p=world.sampler.point(304,13*width,new o.T.Vector3())
      assert(witness(2,[p.x,p.y+7+Math.sin(296*.022)*3,p.z],paint(0x413654)),'Original changing-height hillside')
      const station=77,localX=-4*width,localZ=-4,heading=world.sampler.heading(station)
      p=world.sampler.point(station,-18*width,new o.T.Vector3())
      const foundation=[p.x+localX*Math.cos(heading)+localZ*Math.sin(heading),
        p.y-9.5+world.sampler.grade(station)*localZ,p.z+localX*Math.sin(heading)-localZ*Math.cos(heading)]
      assert(witness(0,foundation,paint(0x252044).map(c=>c*.6)),'Original pagoda foundation')
      const count=manifest.skyline.indexCount
      compareArray(manifest.skyline.indices,world.ridges[0].index.array.subarray(0,count))
      for(const layer of manifest.skyline.layers){
        const ridge=world.ridges[layer.layer]
        compareRows(layer.vertices,[ridge.attributes.position,ridge.attributes.color])
        assert.deepEqual(ridge.index.array.subarray(count),ridge.index.array.subarray(0,count),'Only duplicate sky wrap run omitted')
      }
      assert.deepEqual(manifest.skyline.sourcePalette,o.skies[0])
      assert.deepEqual(manifest.route.ranges,o.tougeRanges(0))
    }finally{world.release()}
  })
})

test('source replay aperture selection and binary are deterministic across a fresh oracle',async()=>{
  await withOracle(o=>{const world=buildScene(o);try{
    const fresh=generate(o,world,reference)
    assert.deepEqual(fresh.manifest,manifest)
    assert.equal(Buffer.compare(fresh.binary,binary),0)
    // Dropping either observed guard is not a valid match for the retained
    // capture; the source's actual window selected its geometry.
    const withoutGuards=new Set(manifest.coverage.placements.filter(p=>p.section<13).map(p=>`${p.section}:${p.cycle}`))
    const missing=coverage(o,world,reference).placements.filter(p=>!withoutGuards.has(`${p.section}:${p.cycle}`))
    assert.deepEqual(missing.map(p=>[p.section,p.cycle]),[[13,0],[19,-1]])
    assert(missing.every(p=>p.peakBodyTriangles>0))
  }finally{world.release()}})
})

test('decoded scenery leaves the ZXC/Kaido travel corridor clear and retains gate and tunnel overhead surfaces',async()=>{
  await withOracle(o=>{
    const {T,mountainSampler}=o,sampler=mountainSampler(0),mat=new T.MeshBasicMaterial({side:T.DoubleSide}),meshes=[]
    const byId=new Map(manifest.sections.map(row=>[row.index,row]))
    for(const placement of manifest.coverage.placements){
      const section=byId.get(placement.section),d=section.body.vertices,position=new Float32Array(d.count*3)
      for(let i=0;i<d.count;i++)for(let k=0;k<3;k++)position[i*3+k]=float(d,i,k)
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.BufferAttribute(position,3));g.setIndex(new T.BufferAttribute(u16(section.body.indices),1))
      g.computeBoundingBox();g.computeBoundingSphere()
      const mesh=new T.Mesh(g,mat)
      mesh.position.fromArray(manifest.route.lapTranslation).multiplyScalar(placement.cycle)
      mesh.updateMatrixWorld();meshes.push(mesh)
    }
    const up=new T.Vector3(0,1,0),origin=new T.Vector3(),ray=new T.Raycaster(origin,up,0,2.1)
    const cast=(s,lateral)=>{
      sampler.point(s,lateral,origin);origin.y+=.05;ray.set(origin,up)
      return ray.intersectObjects(meshes,false)
    }
    let checked=0
    // Sample the 0..1100m travel strip at one station per four metres,
    // across safe vehicle-centre offsets. Both reference models are <1.4m
    // high; test an overhead clearance of more than 2.1m. Not collision proof
    // for unsampled positions, but the exact source triangle bytes are intact.
    for(let s=0;s<=1100;s+=4)for(const lateral of [-5,-2.5,0,2.5,5]){
      assert.equal(cast(s,lateral).length,0,`Source art intersects low road envelope at ${s}/${lateral}`);checked++
    }
    assert.equal(checked,1380)
    // A counterexample to removing overhead geometry entirely: all three
    // real torii gates and the tunnel have their original height witnesses.
    ray.far=9
    for(const s of [28,174,866]){
      const hits=cast(s,0);assert(hits.length&&hits[0].distance>5.34&&hits[0].distance<5.39,`Missing torii at ${s}`)
    }
    for(const s of [1000,1040,1080]){
      const hits=cast(s,0);assert(hits.length&&hits[0].distance>5.80&&hits[0].distance<5.82,`Missing tunnel roof at ${s}`)
    }
    for(const mesh of meshes)mesh.geometry.dispose();mat.dispose()
  })
})
