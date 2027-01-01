import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
const [root,tapes,out]=process.argv.slice(2)
const hash=b=>createHash('sha256').update(b).digest('hex')
const load=p=>import(pathToFileURL(path.resolve(root,p)).href)
const [T,air,atlas]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/air.js'),load('src/city/atlas.js')])
assert.equal(T.REVISION,'187')
const specs=[
 ['north-spine','d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914',12582],
 ['east-glassline','5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b',22919],
 ['west-lateral','6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb',12783],
 ['west-bridge','b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4',14767]
]
const sv='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
let counts={dry:0,depth:0,reefAlpha:0,full:0,deep:0,shallow:0,exit:0},all=0,max=0
for(const [label,pin,n]of specs){
 const bytes=fs.readFileSync(path.join(tapes,label+'.json'));assert.equal(hash(bytes),pin)
 const t=JSON.parse(bytes);assert.equal(t.sourceRevision,sv);assert.equal(t.sourceTree,tree);assert.equal(t.rows.length,n)
 const scene=new T.Scene(),u={}
 for(const [key,value]of Object.entries({clock:0,tideTime:0,flow:0,abyss:0,magic:0,submerged:0,groundTint:new T.Vector3(),horizonColor:new T.Vector3(),storm:new T.Vector4(0,0,0,0),squall:new T.Vector4(0,0,0,0)}))u[key]={value}
 const sky=air.makeAtmosphere(scene,u),camera=new T.PerspectiveCamera()
 const data=new Uint32Array((n+1)*16),asFloat=new Float32Array(data.buffer)
 let nonzero=0,first=null,last=null,depthMax=0,prev=0;
 for(const [i,row]of [{state:{x:0,z:127,y:1,owner:189,time:0}}].concat(t.rows).entries()){
   const p={x:row.state.x,z:row.state.z,airY:0,nitro:0}
   const time=i/120
   u.clock.value=time;u.tideTime.value=time*.31
   camera.position.set(p.x,row.state.y+3,p.z)
   sky(p,camera,true)
   const words=[...u.zenith.value.toArray(),...u.haze.value.toArray(),...u.accent.value.toArray(),...u.groundTint.value.toArray(),u.submerged.value,u.abyss.value,u.twilight.value,u.magic.value]
   assert.equal(words.length,16);assert.equal(words[13],atlas.oceanDepth(p.x,p.z));assert(words.every(x=>Number.isFinite(x)&&x>=0&&x<=1));assert(words[12]>=words[13])
   asFloat.set(words,i*16)
   const d=words[13]
   if(d===0){counts.dry++;if(prev>0)counts.exit++}else{counts.depth++;nonzero++;if(first===null)first=i;last=i}
   if(d>.006&&d<.043)counts.reefAlpha++
   if(d===1)counts.full++
   if(d>.38)counts.deep++
   if(words[12]>.15&&d<.38)counts.shallow++
   prev=d;depthMax=Math.max(depthMax,d);max=Math.max(max,d);all++
 }
 const b=Buffer.from(data.buffer);fs.writeFileSync(path.join(out,label+'.palette.u32le'),b)
 console.log('ORIGINAL_REAL_PALETTE',label,'rows',n+1,'nonzero',nonzero,'first',first,'last',last,'maxdepth',depthMax,'sha',hash(b))
}
console.log('ORIGINAL_SOURCE_PALETTE_PASS',JSON.stringify({all,words:all*16,counts,max,sourceRevision:sv,air:hash(fs.readFileSync(path.join(root,'src/city/air.js'))),atlas:hash(fs.readFileSync(path.join(root,'src/city/atlas.js')))}))
