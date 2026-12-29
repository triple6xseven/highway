// Authentic game-authored accessory slices. One source factory and one compact
// opaque ABI, no converted/generated substitute model, private off-line output.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync,mkdtempSync,renameSync,rmSync,existsSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {makeCar} from '../../../../../../src/cars.js'
import {fitPart,partAt,signaturePart} from '../../../../../../src/body-kit-code.js'
import {models} from '../../../../../../src/garage.js'
import {geometry,stock,srcTree} from '../bake-fleet.mjs'

const root=fileURLToPath(new URL('../../../../../../',import.meta.url))
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim()
const sha=b=>createHash('sha256').update(b).digest('hex')
const slots=['front','skirts','arches','rear','wing'], maxima=[5,4,4,5,5]
const raw=(array)=>Buffer.from(array.buffer,array.byteOffset,array.byteLength)
const sourceAttributes=['position','normal','finish']
const exact=(a,b)=>assert(raw(a).equals(raw(b)),'source bytes differ')

function getSlice(g,base,cuts,wing) {
  const offset=base.attributes.position.count, indexOffset=base.index.count-(wing?cuts.reduce((n,x,i)=>n+(i%2?x:-x),0):0)
  assert.deepEqual(Object.keys(g.attributes).sort(),sourceAttributes.slice().sort())
  for(const name of sourceAttributes){
    const from=base.attributes[name].array
    exact(g.attributes[name].array.subarray(0,from.length),from)
  }
  let write=0,read=0
  if(wing)for(let i=0;i<cuts.length;i+=2){
    exact(g.index.array.subarray(write,write+cuts[i]-read),base.index.array.subarray(read,cuts[i]))
    write+=cuts[i]-read;read=cuts[i+1]
  }
  exact(g.index.array.subarray(write,indexOffset),base.index.array.subarray(read))
  const n=g.attributes.position.count-offset,i=g.index.count-indexOffset
  assert(n>=0 && i>=0 && i%3===0 && g.index.array instanceof Uint16Array)
  if(i===0){assert.equal(n,0);return null} // Wing None, no meshes created.
  assert(n>0)
  const packet=new T.BufferGeometry()
  for(const name of sourceAttributes){
    const a=g.attributes[name]
    packet.setAttribute(name,new a.constructor(a.array.slice(offset*a.itemSize),a.itemSize,a.normalized))
  }
  const indices=g.index.array.slice(indexOffset)
  for(let k=0;k<indices.length;k++){assert(indices[k]>=offset&&indices[k]<offset+n);indices[k]-=offset}
  packet.setIndex(new T.Uint16BufferAttribute(indices,1))
  assert.equal(packet.attributes.position.count,n)
  return packet
}

// Original legacy style emits all negative-X faces and then all positive-X
// faces, interleaved by slot. Both vertex and index spans are disjoint.
function splitPacket(g,slot,part){
  if(slot===4||part>=signaturePart(slot))return {splitIndex:0,splitVertex:0}
  const indices=g.index.array,pos=g.attributes.position
  let splitIndex=-1
  for(let j=0;j<indices.length;j+=3){
    const x=pos.getX(indices[j])+pos.getX(indices[j+1])+pos.getX(indices[j+2])
    if(x>0 && splitIndex<0)splitIndex=j
    assert(splitIndex<0 ? x<=0 : x>=0,'legacy sided order')
  }
  assert(splitIndex>0&&splitIndex<indices.length)
  let splitVertex=pos.count
  for(let j=splitIndex;j<indices.length;j++)splitVertex=Math.min(splitVertex,indices[j])
  assert(splitVertex>0&&splitVertex<pos.count)
  for(let j=0;j<splitIndex;j++)assert(indices[j]<splitVertex,'negative side references positive vertex')
  return {splitIndex,splitVertex}
}
function verifyCuts(cuts,indexCount){
  assert(cuts.length<=32&&cuts.length%2===0&&cuts.every((x,j)=>Number.isInteger(x)&&x%3===0&&x>=0&&x<=indexCount&&(!j||x>cuts[j-1])))
}
const out=process.argv[2];assert(out&&process.argv.length===3,'usage: bake-fleet-accessories.mjs <new-output-directory>')
assert.equal(git('rev-parse','HEAD:src'),srcTree)
assert.equal(git('status','--porcelain','--','src','package.json','package-lock.json'),'')
assert.equal(T.REVISION,'187');assert.equal(models.length,33)
assert.equal(new Uint8Array(new Uint16Array([1]).buffer)[0],1)
const target=resolve(out);assert(!existsSync(target))
const tmp=mkdtempSync(join(dirname(target),'.fleet-accessories-'))
let done=false
try {
  const blobs=join(tmp,'meshes');mkdirSync(blobs)
  const assets={},vehicles=[]
  let total=0,assetRows=0,noneRows=0
  function retain(result){
    const {digest,...row}=result.meta
    if(!(digest in assets)){
      assets[digest]=row;total+=result.bytes.length
      assert(total<=64*1024*1024)
      writeFileSync(join(blobs,digest+'.bin'),result.bytes,{flag:'wx'})
    }else assert.deepEqual(assets[digest],row)
    return digest
  }
  for(let id=0;id<models.length;id++){
    const [paint,rim]=stock(id), car=makeCar(paint,'hero',id,{},true)
    const body=()=>car.children[0].children[0]
    const base=body().geometry,cuts=Array.from(base.userData.wingCuts??[])
    verifyCuts(cuts,base.index.count)
    const stockBody=geometry(body(),1).meta.digest
    const row={vehicleID:id,name:models[id][0],stockBody,stockVertexCount:base.attributes.position.count,stockIndexCount:base.index.count,wingCuts:cuts,slots:[]}
    try{
      for(let s=0;s<slots.length;s++){
        const entries=[]
        for(let part=0;part<=maxima[s];part++){
          const code=fitPart(0,s,part)
          assert.equal(partAt(code,s),part);assert.deepEqual(slots.map((_,j)=>partAt(code,j)),slots.map((_,j)=>s===j?part:0))
          const fs={id:'vehicle.'+id+'.'+slots[s]+'.part-'+part,part,code}
          car.userData.customize(paint,false,rim,'',code)
          const packet=getSlice(body().geometry,base,cuts,s===4&&part!==0)
          if(part===0||s===4&&part===1){
            assert.equal(packet,null);noneRows++
            entries.push({...fs,digest:null,splitIndex:0,splitVertex:0})
          }else{
            try{
              const digest=retain(geometry({geometry:packet},1)),split=splitPacket(packet,s,part)
              entries.push({...fs,digest,...split});assetRows++
            }finally{packet.dispose()}
          }
        }
        row.slots.push(entries)
      }
      vehicles.push(row)
    }finally{car.userData.release()}
  }
  assert.equal(assetRows,33*22)
  assert.equal(noneRows,33*6)
  const manifest={format:'HighwayAccessoryFleet',version:1,sourceTree:srcTree,threeRevision:187,vehicles,assets}
  const bytes=Buffer.from(JSON.stringify(manifest))
  assert(bytes.length<=512*1024,'manifest exceeds budget')
  writeFileSync(join(tmp,'accessories.json'),bytes,{flag:'wx'})
  renameSync(tmp,target);done=true
  console.log('FLEET_ACCESSORY_BAKE_PASS',JSON.stringify({vehicles:vehicles.length,assetRows,noneRows,uniqueAssets:Object.keys(assets).length,packBytes:total,manifestBytes:bytes.length,manifestSHA256:sha(bytes)}))
}finally{if(!done)rmSync(tmp,{recursive:true,force:true})}
