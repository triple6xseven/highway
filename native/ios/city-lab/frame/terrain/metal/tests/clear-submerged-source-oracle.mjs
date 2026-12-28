// Qualify only the exact additional clear Helios source atmosphere rows.
// Input is the separately regenerated actual original physics, car, camera
// and makeAtmosphere witness, never native output or a synthetic palette.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'
const [sourcePath,output,metalProbe]=process.argv.slice(2);assert(sourcePath&&output&&metalProbe&&process.argv.length===5)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
const sourceBytes=await readFile(sourcePath);const source=JSON.parse(sourceBytes);assert.equal(source.pin,pin);assert.equal(source.tree,tree)
const glsl=await readFile(new URL('../../fixtures/TerrainFragment.glsl',import.meta.url),'utf8')
const metal=await readFile(new URL('../CityStockTerrain.metal',import.meta.url),'utf8')
const sha=s=>createHash('sha256').update(s).digest('hex')
assert.equal(sha(sourceBytes),'bd4bad3a660afabfaa84bc419b681ab0f46ad122097700fb3adb59e1bdda428f')
assert.equal(sha(glsl),'122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d')
assert.equal(sha(metal),'a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11')
// All active direct uses, including the independent shallow-caustic block,
// must remain exactly present. Comments and the uniform declaration are not
// material use. The only reachable direct use in this new interval is mix.
const uncomment=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'')
const g=uncomment(glsl),m=uncomment(metal)
assert.equal([...g.matchAll(/\bsubmerged\b/g)].length,5)
assert.equal([...m.matchAll(/\bsrcUniform\.time\.z\b/g)].length,4)
const gMix=g.match(/asphalt=mix\(vec3\(([^)]+)\),vec3\(([^)]+)\),submerged\);/)?.[0]
const mMix=m.match(/asphalt=mix\(float3\(([^)]+)\),float3\(([^)]+)\),srcUniform\.time\.z\);/)?.[0]
assert(gMix&&mMix);assert.equal(gMix,'asphalt=mix(vec3(.096,.071,.172),vec3(.025,.092,.146),submerged);')
assert.equal(mMix,'asphalt=mix(float3(.096f,.071f,.172f),float3(.025f,.092f,.146f),srcUniform.time.z);')
const gShallow=g.match(/if\((submerged>\.15&&abyss<shoreHandoff)\)/)?.[1],mShallow=m.match(/if\((srcUniform\.time\.z>\.15f&&srcUniform\.time\.w<shoreHandoff)\)/)?.[1]
const mHandoff=m.match(/const float shoreHandoff=\.38f;/)?.[0]
assert(gShallow&&mShallow&&mHandoff&&g.includes('const float shoreHandoff=.38;'))
for(const pair of [['smoothstep(.15,.24,submerged)','smoothstep(.15f,.24f,srcUniform.time.z)'],['pow(submerged,2.)','pow(srcUniform.time.z,2.f)']])assert(g.includes(pair[0])&&m.includes(pair[1]))
const literal=gMix.match(/vec3\(([^)]+)\),vec3\(([^)]+)\)/).slice(1).map(s=>s.split(',').map(Number))
const [dry,wet]=literal,base=t=>dry.map((a,i)=>Math.fround(a*(1-t)+wet[i]*t)) // exact source GLSL mix definition, stored Float32
const bits=n=>{const b=Buffer.alloc(4);b.writeFloatLE(n);return b.readUInt32LE()}
let total=0,legacyAccepted=0,max=0,min=1,maxRaw=source.maxSubmerged
const rows=[],spectrum=new Set(),byTrace={},low=Math.fround(.01),clampBase=base(low)
for(const trace of source.traces)for(const r of trace.rows){
 if(!r.permitted)continue
 const u=r.uniform;assert(u.length===16&&u.every(v=>v.length===4&&v.every(Number.isFinite)))
 assert.deepEqual(u[10],[0,0,0,0]);assert.deepEqual(u[11],[0,0,0,0]);assert.equal(u[12][3],0);assert.equal(u[13][3],0)
 assert.deepEqual(u[0],r.eye.map(Math.fround).concat(0));assert.equal(u[12][2],Math.fround(u[12][2]))
 const value=u[12][2],wasLegacy=value<=low
 assert.equal(wasLegacy,r.materialAllowed);total++
 if(wasLegacy){legacyAccepted++;continue}
 assert(value<.15);assert(value>low);assert(r.calls?.length>0)
 const expected=base(value),delta=expected.map((x,i)=>Math.fround(x-clampBase[i]))
 assert(delta[0]<0&&delta[1]>0&&delta[2]<0,'source asphalt blend must retain actual variation, not clamp')
 min=Math.min(min,value);max=Math.max(max,value);spectrum.add(bits(value));byTrace[trace.name]=(byTrace[trace.name]??0)+1
 rows.push({trace:trace.name,tick:r.tick,width:r.width,height:r.height,near:[r.calls[0].ray.x,r.calls[0].ray.z],clip:r.clip.map(Math.fround),uniform:u,expected,clampBase,delta,shallow:false})
}
assert.equal(total,source.views);assert.equal(total,2712);assert.equal(legacyAccepted,2587);assert.equal(rows.length,125);assert.equal(source.unsupportedSubmerged,125);assert.equal(source.unsupportedAbyss,0);assert.equal(source.maxAbyss,0)
assert.equal(spectrum.size,35);assert.equal(bits(max),0x3c8f61fb);assert.equal(Math.fround(maxRaw),max)
const result={pin,tree,glslSHA256:sha(glsl),metalSHA256:sha(metal),sourceDigest:sha(sourceBytes),total,legacyAccepted,min,max,maxRaw,distinct:spectrum.size,byTrace,rows}
await writeFile(output,JSON.stringify(result))
// Append an independent test-only kernel constructed FROM the exact real
// generated production expression and branch, preserving all production
// entrypoint bytes. Actual Apple compute uses the full existing 256B ABI.
// This is not a renderer or a substitute real fragment; the Apple gate
// also submits the unchanged native terrain's actual indexed fragment draws.
const probe=`\n// Qualification-only extract of byte-verified production expression.\nkernel void cityClearSubmergedSourceProbe(device const CityStockTerrainUniforms* inputs [[buffer(0)]],device float4* output [[buffer(1)]],constant uint& count [[buffer(2)]],uint id [[thread_position_in_grid]]) {\n  if(id>=count)return;\n  device const CityStockTerrainUniforms& srcUniform=inputs[id];\n  float3 asphalt=float3(0.f);\n  ${mMix}\n  ${mHandoff}\n  output[id]=float4(asphalt,(${mShallow})?1.f:0.f);\n}\n`
await writeFile(metalProbe,metal+probe)
console.log('CITY_CLEAR_SUBMERGED_ORIGINAL',JSON.stringify({total,legacyAccepted,newRows:rows.length,min,max,maxRaw,maxWord:'0x'+bits(max).toString(16),distinct:spectrum.size,byTrace,source:pin,sourceDigest:result.sourceDigest,glslSHA256:result.glslSHA256,metalSHA256:result.metalSHA256,shallowActive:0,abyss:0,storm:0,squall:0}))
