// Independent byte reader and exhaustive original complete-kit oracle.
// Compares the real combined shape (not synthetic recomposed JS geometry).
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {models,stockFinish,paints,rims} from '../../../../../../src/garage.js'
import {makeCar} from '../../../../../../src/cars.js'
import {fitPart,partAt,signaturePart,kitValue} from '../../../../../../src/body-kit-code.js'
const [out,oraclePath,stockDirectory]=process.argv.slice(2)
assert(out&&oraclePath&&stockDirectory,'usage: source-oracle.mjs <accessories-output> <oracle.json> <stock-fleet-output>')
const cat=JSON.parse(readFileSync(join(out,'accessories.json')))
const stock=JSON.parse(readFileSync(join(stockDirectory,'fleet.json')))
const maxima=[5,4,4,5,5], bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)
const sha=b=>createHash('sha256').update(b).digest('hex')
const sources=['position','normal','finish'], byHash=new Map()
const stats={vehicles:0,assetRows:0,uniqueAssets:0,sourceComponents:0,sourceIndexCorners:0,combinedKits:0,combinedCorners:0,
             orderSensitiveKits:0,maxAccessorySpans:0,maxActivePayload:0,stockWingCutRanges:0,allAssetBytes:0,wheelOffsets:0}
assert.equal(cat.vehicles.length,models.length);assert.equal(cat.vehicles.length,stock.vehicles.length)
for(const [hash,d] of Object.entries(cat.assets)){
  const b=readFileSync(join(out,'meshes',hash+'.bin'));assert.equal(sha(b),hash)
  const n=b.readUInt32LE(16),ind=b.readUInt32LE(20),io=b.readUInt32LE(32)
  assert.equal(b.toString('ascii',0,8),'HWNMESH1');assert.equal(b.readUInt16LE(24),28);assert.equal(b.readUInt32LE(108),0x464c5401)
  assert.equal(n,d.vertexCount);assert.equal(ind,d.indexCount);assert.equal(io,128+28*n);assert.equal(b.length,io+2*ind);assert.equal(b.length,d.byteCount)
  const arrays=[Buffer.alloc(n*12),Buffer.alloc(n*6),Buffer.alloc(n*8)]
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){
    const width=[12,6,8][k],at=128+i*28+[0,12,20][k]
    b.copy(arrays[k],i*width,at,at+width)
  }
  const indices=new Uint16Array(ind)
  for(let i=0;i<ind;i++){indices[i]=b.readUInt16LE(io+i*2);assert(indices[i]<n)}
  stats.allAssetBytes+=b.length
  byHash.set(hash,{arrays,indices,n})
}
assert.deepEqual(readdirSync(join(out,'meshes')).sort(),Array.from(byHash.keys()).map(x=>x+'.bin').sort())
stats.uniqueAssets=byHash.size
const planHash=()=>{let h=0x811c9dc5;return {add:(...fields)=>{for(const x of fields){assert(Number.isSafeInteger(x)&&x>=0);h=Math.imul(h^x,0x01000193)>>>0}},hex:()=>h.toString(16).padStart(8,'0')}}
const oracle=[]
// Independent exact tuple stream. No digest is used as a substitute for
// comparing each native plan to the source plan. The hash is a concise log.
const wordCapacity=33*5400*80, words=Buffer.alloc(wordCapacity*4)
let writtenWords=0
const writeWords=fields=>{for(const x of fields){assert(writtenWords<wordCapacity && Number.isSafeInteger(x)&&x>=0&&x<=0xffffffff);words.writeUInt32LE(x,writtenWords++*4)}}
for(let id=0;id<models.length;id++){
  const row=cat.vehicles[id],sr=stock.vehicles[id],f=stockFinish(id),paint=f.coat??paints[f.paint][1],rim=rims[f.rim][1]
  assert.equal(row.name,models[id][0]);assert.equal(row.vehicleID,id);assert.equal(row.stockBody,sr.body)
  assert.deepEqual(row.wingCuts,sr.wingCuts)
  const car=makeCar(paint,'hero',id,{},true), body=()=>car.children[0].children[0].geometry
  const base=body(),nv=base.attributes.position.count,ni=base.index.count,cuts=base.userData.wingCuts??[]
  assert.equal(nv,row.stockVertexCount);assert.equal(ni,row.stockIndexCount)
  const stockRaw=sources.map(n=>bytes(base.attributes[n].array))
  const keep=[[],[]]
  keep[0].push([0,ni])
  for(let k=0,last=0;k<=cuts.length;k+=2){
    const end=cuts[k]??ni
    if(end>last)keep[1].push([last,end])
    last=cuts[k+1]
  }
  stats.stockWingCutRanges+=cuts.length/2
  // Store oracle-only split byte ranges, separate from runtime ledger.
  const packets=row.slots.map((entries,s)=>entries.map((p,j)=>{
    assert.equal(p.code,fitPart(0,s,j));assert.equal(partAt(p.code,s),j)
    const hasAsset=j!==0&&(s!==4||j!==1)
    assert.equal(!!p.digest,hasAsset)
    car.userData.customize(paint,false,rim,'',p.code)
    const g=body(),native=p.digest?byHash.get(p.digest):null
    if(!native){assert.equal(g.attributes.position.count,nv);return null}
    const n=g.attributes.position.count-nv,ni2=g.index.count-keep[Number(s===4&&j!==0)].reduce((acc,[a,b])=>acc+b-a,0)
    assert.equal(n,native.n);assert.equal(ni2,native.indices.length)
    for(let k=0;k<3;k++){
      const a=g.attributes[sources[k]]
      assert(bytes(a.array.subarray(nv*a.itemSize)).equals(native.arrays[k]),'all single-part source storage')
      stats.sourceComponents+=n*a.itemSize
    }
    const tail=g.index.array.subarray(g.index.count-ni2)
    for(let i=0;i<ni2;i++)assert.equal(tail[i]-nv,native.indices[i])
    stats.sourceIndexCorners+=ni2;stats.assetRows++
    const split=p.splitIndex,sv=p.splitVertex
    if(s!==4&&j<signaturePart(s)){
      assert(split>0&&split<native.indices.length&&split%3===0&&sv>0&&sv<native.n)
      for(let k=0;k<split;k++)assert(native.indices[k]<sv)
      for(let k=split;k<native.indices.length;k++)assert(native.indices[k]>=sv)
    }else assert(split===0&&sv===0)
    return native
  }))
  const hash=planHash()
  function verify(parts){
    const k=parts.reduce((c,p,s)=>fitPart(c,s,p),0)
    assert.equal(kitValue(k),k)
    car.userData.customize(paint,false,rim,'',k)
    const g=body(), ranges=keep[Number(parts[4]!==0)]
    const spans=[]
    function push(slot,side){
      const p=packets[slot][parts[slot]];if(!p)return
      const choice=row.slots[slot][parts[slot]], cut=choice.splitIndex,cv=choice.splitVertex
      const a=side===1?cut:0,b=side===0?cut:p.indices.length
      const va=side===1?cv:0,vb=side===0?cv:p.n
      assert(a<b&&va<vb)
      // Consecutive spans in the same part can share a draw, exactly as source.
      const last=spans.at(-1)
      if(last&&last.slot===slot&&last.b===a&&last.vb===va){last.b=b;last.vb=vb}
      else spans.push({slot,a,b,va,vb})
    }
    for(let s=0;s<5;s++)if(parts[s]===signaturePart(s))push(s,2)
    for(const s of [0,3])if(parts[s]===5)push(s,2)
    for(let side=0;side<2;side++)for(let s=0;s<4;s++)if(parts[s]>0&&parts[s]<4)push(s,side)
    if(parts[4]>=2&&parts[4]<5)push(4,2)
    // Exact, ordered source index stream and vertex storage, including base.
    let index=0,vertex=nv
    const ix=g.index.array,actual=sources.map(n=>bytes(g.attributes[n].array))
    for(let d=0;d<3;d++)if(!actual[d].subarray(0,stockRaw[d].length).equals(stockRaw[d]))throw Error('stock vertex changed '+id+':'+k)
    for(const [a,b] of ranges){
      if(!bytes(ix.subarray(index,index+b-a)).equals(bytes(base.index.array.subarray(a,b))))throw Error('stock cut order '+id+':'+k)
      index+=b-a
    }
    for(const {slot,a,b,va,vb} of spans){
      const native=packets[slot][parts[slot]],widths=[12,6,8]
      for(let d=0;d<3;d++){
        if(!actual[d].subarray(vertex*widths[d],(vertex+vb-va)*widths[d]).equals(native.arrays[d].subarray(va*widths[d],vb*widths[d])))throw Error('combined vertex storage '+id+':'+k+':'+slot)
      }
      for(let j=a;j<b;j++){if(ix[index++]!==native.indices[j]-va+vertex)throw Error('combined index order '+id+':'+k+':'+slot)}
      vertex+=vb-va;stats.combinedCorners+=b-a
    }
    if(index!==ix.length||vertex!==g.attributes.position.count)throw Error('unrepresented combined geometry '+id+':'+k)
    // Include original source stance on the four independent wheels; never
    // alter physical axle width. Native visual offset in integer mm.
    const mm=[0,28,67,73,67][parts[2]]
    for(const wheel of car.userData.wheels){
      const x=Math.abs(wheel.position.x)-(wheel.position.z<0?.849:.87)
      if(Math.abs(x-mm*.001)>1e-12)throw Error('wheel stance '+id+':'+k)
      stats.wheelOffsets++
    }
    const unique=new Set(parts.map((p,s)=>row.slots[s][p].digest).filter(Boolean))
    const payload=[...unique].reduce((n,h)=>n+cat.assets[h].byteCount,0)
    stats.maxActivePayload=Math.max(stats.maxActivePayload,payload)
    stats.maxAccessorySpans=Math.max(stats.maxAccessorySpans,spans.length)
    if(spans.some((s,j)=>j>0&&s.slot<spans[j-1].slot))stats.orderSensitiveKits++
    const tuple=[k,mm,ranges.length,...ranges.flat(),spans.length,...spans.flatMap(x=>[x.slot,x.a,x.b]),payload]
    hash.add(...tuple);writeWords(tuple)
    stats.combinedKits++
  }
  for(let a=0;a<=5;a++)for(let b=0;b<=4;b++)for(let c=0;c<=4;c++)for(let d=0;d<=5;d++)for(let e=0;e<=5;e++)verify([a,b,c,d,e])
  oracle.push({vehicleID:id,planHash:hash.hex()});stats.vehicles++
  car.userData.release()
}
assert.equal(stats.combinedKits,33*5400)
const invalid=[-1,0x100000,0x20000,0x1001,0x41000,0x100,0x800,0x200,0x403ff]
for(const raw of invalid)assert.equal(kitValue(raw),0)
writeFileSync(oraclePath+'.plans',words.subarray(0,writtenWords*4))
writeFileSync(oraclePath,JSON.stringify({vehicles:oracle,invalid,stats,words:writtenWords}))
console.log('FLEET_ACCESSORY_SOURCE_PASS',JSON.stringify({...stats,invalid:invalid.length}))
