// Run the EXACT existing source-oracle generator, adding only an output
// observer of the genuine binary64 values BEFORE JSON serialization. No
// original game/source/solver/trace/generator file is modified.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../../../../../',import.meta.url))
const base='f0304aa7234b2401560706f7f3327a3cd17d6f70'
const generatorPath='native/ios/city-lab/world/vehicle-controls/tests/generate-controls-oracle.mjs'
const generatorBlob='6b61687aa124261ec15898bae8cf9aa666ecabc3'
const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim()
assert.equal(process.version,'v24.24.0')
assert.equal(process.versions.v8,'13.6.233.17-node.66')
assert.equal(git('rev-parse',base+':'+generatorPath),generatorBlob)
assert.equal(git('rev-parse','HEAD:'+generatorPath),generatorBlob)
assert.equal(git('hash-object',join(root,generatorPath)),generatorBlob)
const head=git('rev-parse','HEAD')
const source=await readFile(join(root,generatorPath),'utf8')
const originalRoot="const root=fileURLToPath(new URL('../../../../../../',import.meta.url))"
const originalOutput='await writeFile(output,JSON.stringify({setup:setupWire,gains,traces}))'
for(const anchor of [originalRoot,originalOutput])assert.equal(source.split(anchor).length,2,'exact isolated output-observer anchor')
// Save original numeric leaves as 16-hex IEEE words. The additional Math
// calls are performed AFTER the source traces and their unobserved twins
// have finished; they cannot influence the source trajectories or timing.
const observer=`
 const wordBuffer=new DataView(new ArrayBuffer(8));
 function asWord(v){assert(Number.isFinite(v));wordBuffer.setFloat64(0,v);return wordBuffer.getBigUint64(0).toString(16).padStart(16,'0')}
 function words(value,path='',out={}){
   if(typeof value==='number')out[path]=asWord(value)
   else if(value!==null&&typeof value==='object')for(const [k,v] of Object.entries(value))words(v,path?path+'.'+k:k,out)
   return out
 }
 const probeTraces=traces.filter(t=>t.kind==='live-city').map(t=>({name:t.name,rows:t.rows.map((r,i)=>{
   const {azimuth:a,mx,mz}=r.world.body,s=Math.sin(a),c=Math.cos(a)
   const observed={world:r.world,prior:r.prior,raw:r.raw,input:r.input,math:{s,c,u:mx*s-mz*c,w:mx*c+mz*s}}
   return {index:i+1,...observed,words:words(observed)}
 })}))
 assert(probeTraces.find(t=>t.name==='curb-and-slope').rows.length>=43)
 const count=probeTraces.reduce((n,t)=>n+t.rows.length,0);assert(count>1500)
 await writeFile(output,JSON.stringify({schema:1,head:${JSON.stringify(head)},base:${JSON.stringify(base)},generatorBlob:${JSON.stringify(generatorBlob)},sourceRevision:pin,sourceTree:tree,
   runtime:{platform:process.platform,arch:process.arch,version:process.version,v8:process.versions.v8},traces:probeTraces}))
 console.log('CITY_X11_SEAM_SOURCE_WORDS',JSON.stringify({head:${JSON.stringify(head)},platform:process.platform,arch:process.arch,version:process.version,v8:process.versions.v8,liveRows:count}))
`
const injected=source.replace(originalRoot,'const root='+JSON.stringify(root)).replace(originalOutput,observer)
// Only the checkout-root locator changes because a data: module has no file
// location. The existing original archived-source imports and actual JS
// observer/twin comparisons execute intact.
await import('data:text/javascript;base64,'+Buffer.from(injected,'utf8').toString('base64'))
