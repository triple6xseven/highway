import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {stampBasslineAsset,basslineAssetSignal} from '../src/course-design/bassline-highway-assets.js'
import atlas from '../src/course-design/bassline-highway-assets.json' with {type:'json'}

function sample(kind,lod){
  const vs=[],faces=[],anchors=[]
  stampBasslineAsset(kind,{v(x,y,z,c,t){vs.push({x,y,z,c,t});return vs.length-1},
    tri(a,b,c){faces.push([a,b,c])},tag(i,s){vs[i].signal=s},glow(...args){anchors.push(args)}},{lod})
  return {vs,faces,anchors}
}

test('six named Blender installations add real open, indexed, palette-baked relief without moving the base, anchors or road envelope',()=>{
  let extra=0,bytes=0
  for(const name of Object.keys(atlas).filter(k=>!k.endsWith('-lod'))){
    const base=sample(name,'close'),fine=sample(name,'hero'),far=sample(name,'far')
    assert.deepEqual(fine.vs.slice(0,base.vs.length),base.vs)
    assert.deepEqual(fine.faces.slice(0,base.faces.length),base.faces)
    assert.deepEqual(fine.anchors,base.anchors);assert.deepEqual(fine.anchors,far.anchors)
    const v=fine.vs.slice(base.vs.length),tri=fine.faces.slice(base.faces.length)
    assert(v.length>500&&tri.length>=850&&tri.length<=4100)
    assert(far.faces.length<fine.faces.length*.25,'far silhouettes are capped independently')
    const inks=new Set(v.map(p=>p.c)),bright=v.filter(p=>p.signal>=240)
    assert(inks.size>=8&&bright.length>=40)
    const bounds=atlas[name].bounds
    for(const p of v){
      assert([p.x,p.y,p.z].every((x,i)=>x>=bounds[i][0]-.00001&&x<=bounds[i][1]+.00001))
      assert(p.t>=.5&&p.t<=1.1&&p.signal>=64&&p.signal<256)
      if(name==='cassette')assert(!(Math.abs(p.x)<8.6&&p.y<7.5))
    }
    for(const ids of tri){
      assert(ids.every(i=>i>=base.vs.length&&i<fine.vs.length),'no accidental bridges to core')
      const [a,b,c]=ids.map(i=>fine.vs[i]),x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,u=c.x-a.x,w=c.y-a.y,t=c.z-a.z
      assert(Math.hypot(y*t-z*w,z*u-x*t,x*w-y*u)>1e-8)
      if(name==='cassette'&&Math.min(a.x,b.x,c.x)<0&&Math.max(a.x,b.x,c.x)>0)
        assert(Math.min(a.y,b.y,c.y)>=7.5)
    }
    const b=Buffer.byteLength(JSON.stringify(atlas[name].detail));bytes+=b;extra+=tri.length
  }
  assert(extra>14000&&extra<15000)
  assert(bytes<185000&&gzipSync(JSON.stringify(atlas)).byteLength<180000)
})

test('three machined optical finishes stay in their authored frequency ranges across all six installations',()=>{
  for(const name of Object.keys(atlas).filter(k=>!k.endsWith('-lod')))
    for(const x of [-14,-3,0,1.2,15])for(const y of [0,2,7.23,21]){
      for(const [color,lo,hi] of [[0xff765d,0,3],[0x61efd3,4,9],[0xfcecaa,10,15]]){
        const tag=basslineAssetSignal(name,x,y,color)
        assert(tag>=240&&tag%16>=lo&&tag%16<=hi)
      }
    }
})
