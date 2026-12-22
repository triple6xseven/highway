import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {makeCar} from '../src/cars.js'
import {models} from '../src/garage.js'
import {profile} from '../src/duel.js'
import {driverFinish} from '../src/plate.js'
import {spareBodyKit,toggleBodyStock} from '../src/garage-body-stock.js'
import {fitPart,signatureName,signaturePart,signatureKit} from '../src/body-kit.js'

const slots=[0,1,2,3,4], parts=slots.map(signaturePart), paint=0xe16273
test('custom body kits round-trip per car through Stock, JSON and the existing driver finish',()=>{
  for(const [id] of models.entries()){
    const s={variant:id,plate:'ARCADE',tunes:models.map((_,i)=>({paint:i%5,kit:i===id?signatureKit():0xb39})),
      tuning:[{preset:'sport'}],nitroLooks:{0:{effect:'stars',color:0x199ecd}}}
    const original=structuredClone(s)
    assert.equal(profile({...driverFinish(s),variant:id}).kit,signatureKit())
    assert(toggleBodyStock(s));assert.equal(s.tunes[id].kit,0);assert.equal(spareBodyKit(s),signatureKit())
    assert.equal(profile({...driverFinish(s),variant:id}).kit,undefined)
    const reloaded=JSON.parse(JSON.stringify(s));assert(toggleBodyStock(reloaded));assert.deepEqual(reloaded,original)
  }
})

test('actual hero bodies carry distinct pieces in the existing opaque mesh, including the taxi',t=>{
  const variants=slots.map(()=>new Set()),topologies=slots.map(()=>new Set()),bounds=slots.map(()=>[Infinity,-Infinity])
  let meshes=0,largest=0
  const meshCount=car=>{let n=0;car.traverse(o=>{if(o.isMesh)n++});return n}
  for(const [id,[name]] of models.entries()){
    const car=makeCar(paint,'hero',id,{closeCarDetail:true},true)
    const body=car.children[0].children[0],stock=body.geometry,base=stock.attributes.position.count
    const renderables=meshCount(car),material=body.material
    const set=k=>car.userData.customize(paint,false,0xffffff,'ARCADE',k)
    try{
      for(const s of slots){
        const label=signatureName(id,s),tag=name+' / '+label
        assert.equal(typeof label,'string');assert(label.trim().length>0)
        const code=fitPart(0,s,parts[s]);set(code);const g=body.geometry,{position,normal,finish}=g.attributes
        assert.notEqual(g,stock,tag);assert.equal(car.userData.kit,code,tag)
        assert.equal(meshCount(car),renderables,tag);assert.equal(body.material,material,tag)
        assert.equal(g.groups.length,stock.groups.length,tag)
        const extra=position.count-base
        assert(extra>=12,tag+' is not a detailed extra part')
        assert.equal(normal.count,position.count,tag);assert.equal(finish.count,position.count,tag)
        for(const a of [position,normal,finish])assert(a.array.subarray(base*a.itemSize).every(Number.isFinite),tag)
        const faces=g.index.array;assert.equal(faces.length%3,0,tag)
        let added=0
        for(let i=0;i<faces.length;i+=3)if(faces[i]>=base){
          assert(faces[i]<position.count&&faces[i+1]>=base&&faces[i+1]<position.count&&faces[i+2]>=base&&faces[i+2]<position.count,tag)
          added++
        }
        assert(added>=8,tag);bounds[s][0]=Math.min(bounds[s][0],added);bounds[s][1]=Math.max(bounds[s][1],added)
        const data=position.array.subarray(base*3)
        variants[s].add(createHash('sha256').update(new Uint8Array(data.buffer,data.byteOffset,data.byteLength)).digest('hex'))
        topologies[s].add(added)
        for(const wheel of car.userData.wheels)assert(wheel.position.toArray().every(Number.isFinite),tag+' invalid stance')
        meshes++
      }
      set(signatureKit());largest=Math.max(largest,body.geometry.index.count/3)
      set(0);assert.equal(body.geometry,stock,name+' failed to restore untouched stock mesh')
    }finally{car.userData.release()}
  }
  for(const s of slots){
    assert.equal(variants[s].size,models.length,'part '+s+' reused exactly the same geometry for different cars')
  }
  t.diagnostic(JSON.stringify({meshes,uniqueShapes:variants.map(v=>v.size),uniqueTriangleCounts:topologies.map(v=>v.size),addedFacesPerPart:bounds,largestCompleteBodyFaces:largest}))
})
