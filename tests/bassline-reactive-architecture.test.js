import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {makeTouge} from '../src/touge-scenery.js'
import {stampBasslineAsset,basslineAssetBounds,basslineAssetSignal} from '../src/course-design/bassline-highway-assets.js'
import {tougeCourse} from '../src/touge-track.js'
import {roadCorridor,auditProps} from './road-corridor.js'

// Light bins come from the physical subwoofer / midrange / driver layer
// and registered façade positions. They are not each a generic spectrum
// rectangle nor a per-frame random value.
test('Bassline Blender assets have physical spectrum registration on their original geometry',()=>{
  const counts={}
  for(const name of Object.keys(basslineAssetBounds)){
    for(const lod of ['close','far']){
      let n=0;const tags=[]
      stampBasslineAsset(name,{v(){return n++},tri(a,b,c){assert(a<n&&b<n&&c<n)},tag(i,code){tags[i]=code}},{lod})
      assert.equal(tags.length,n)
      assert(tags.every(v=>Number.isInteger(v)&&v>=64&&v<=255))
      const local=tags.filter(v=>v>=240).length
      assert(local>=8,name+' missing physical lights')
      counts[name+lod]={n,local,bins:new Set(tags.map(v=>v%16)).size}
    }
  }
  assert(basslineAssetSignal('stack',-2,3,0xff4cbd)%16<4)
  assert(basslineAssetSignal('stack',-2,9,0xff4cbd)%16>=6)
  assert(basslineAssetSignal('stack',2,14,0xff4cbd)%16>=11)
  assert.equal(basslineAssetSignal('relay',0,2,0x170e35)>>4,4) // quiet masonry
  assert.equal(basslineAssetSignal('relay',0,2,0x47f3ff)>>4,15) // actual light
  console.log(counts)
})
test('route16 occupies old opaque batches with immutable one-byte music tags, remains outside every driving volume',()=>{
  const route=16,course=tougeCourse(1,route),scene=new Scene(),u={valleyRange:{value:300}}
  const draw=makeTouge(scene,u,null,route),groups=[],tags=[],bins=new Set()
  let faces=0,bytes=0,luminous=0
  try{
    for(let s=60;s<course.length;s+=120){
      const part=draw.prepare(s,0,route)
      assert.equal(part.children.length,2,'no new scene objects per tile')
      const g=part.children[0].geometry,lights=g.attributes.bassSignal
      assert(lights&&lights.array instanceof Uint8Array&&lights.count===g.attributes.position.count)
      assert(g.attributes.position.count<13000 && g.index.count/3<12000,'bounded individual streamed tile')
      const {start,count}=g.userData.lookouts
      groups.push({name:'Bassline/'+s,positions:g.attributes.position.array,indices:g.index.array.subarray(start,start+count)})
      tags.push(lights);faces+=g.index.count/3
      const tileBytes=g.index.array.byteLength+Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)
      assert(tileBytes<380000,JSON.stringify({s,tileBytes}));bytes+=tileBytes
      for(const v of lights.array)if(v>=16){bins.add(v%16);if(v>=192)luminous++}
    }
    assert.equal(bins.size,16)
    assert(luminous>6000,'continuous actual rails, fascia, architecture lights should respond')
    // Blender hero LOD raises total authored detail without extra tile draw calls.
    assert(faces<106000&&bytes<3400000,JSON.stringify({faces,bytes}))
    const envelope=roadCorridor({min:-180,max:course.length+180,step:.25,width:course.halfWidth,margin:0,
      point:(s,x)=>course.point(s,x,{})})
    const {hits,examples}=auditProps(envelope,groups,{bottom:-.05,top:4.4})
    assert.equal(hits,0,JSON.stringify(examples))
    console.log({faces,bytes,luminous})
  }finally{draw.release()}
  const old=makeTouge(new Scene(),{valleyRange:{value:300}},null,11)
  try{assert.equal(old.prepare(60,0,11).children[0].geometry.attributes.bassSignal,undefined)}
  finally{old.release()}
})
