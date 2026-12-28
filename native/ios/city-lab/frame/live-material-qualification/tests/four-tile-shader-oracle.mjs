// Actual pinned source scalar/GLSL -> original Metal expression witness.
// Real Chase rows and numeric palette lattice have distinct identities.
// The sole synthetic envelope sample is explicitly a numeric ABI control.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'
const [sourcePath,output,metalProbe]=process.argv.slice(2);assert(sourcePath&&output&&metalProbe&&process.argv.length===5)
const pin='9c9b6057e748332cb172de3b7a96a4158debb9c6',tree='b6ee798ba74c022ec92094864d083bbe56fb7cd1',sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=await readFile(sourcePath),source=JSON.parse(bytes)
assert.equal(sha(bytes),'b0062f1443f6eec46116e150405ae6ea66ee69177a7bcb777a096be224e59096');assert.equal(source.pin,pin);assert.equal(source.tree,tree)
const glsl=await readFile(new URL('../../terrain/fixtures/TerrainFragment.glsl',import.meta.url),'utf8')
const metal=await readFile(new URL('../../terrain/metal/CityStockTerrain.metal',import.meta.url),'utf8')
assert.equal(sha(glsl),'122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d');assert.equal(sha(metal),'a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11')
// Exhaustive direct real material use inventory. In this entire bounded
// clear sector only the original asphalt mix is reachable; the other
// three direct uses occur inside the separate >.15 shallow caustic block.
const uncomment=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'')
const g=uncomment(glsl),m=uncomment(metal)
assert.equal([...g.matchAll(/\bsubmerged\b/g)].length,5);assert.equal([...m.matchAll(/\bsrcUniform\.time\.z\b/g)].length,4)
const gMix=g.match(/asphalt=mix\(vec3\(([^)]+)\),vec3\(([^)]+)\),submerged\);/)?.[0],mMix=m.match(/asphalt=mix\(float3\(([^)]+)\),float3\(([^)]+)\),srcUniform\.time\.z\);/)?.[0]
assert.equal(gMix,'asphalt=mix(vec3(.096,.071,.172),vec3(.025,.092,.146),submerged);');assert.equal(mMix,'asphalt=mix(float3(.096f,.071f,.172f),float3(.025f,.092f,.146f),srcUniform.time.z);')
const gShallow=g.match(/if\((submerged>\.15&&abyss<shoreHandoff)\)/)?.[1],mShallow=m.match(/if\((srcUniform\.time\.z>\.15f&&srcUniform\.time\.w<shoreHandoff)\)/)?.[1],mHandoff=m.match(/const float shoreHandoff=\.38f;/)?.[0]
assert(gShallow&&mShallow&&mHandoff&&g.includes('const float shoreHandoff=.38;'))
for(const pair of [['smoothstep(.15,.24,submerged)','smoothstep(.15f,.24f,srcUniform.time.z)'],['pow(submerged,2.)','pow(srcUniform.time.z,2.f)']])assert(g.includes(pair[0])&&m.includes(pair[1]))
const [dry,wet]=gMix.match(/vec3\(([^)]+)\),vec3\(([^)]+)\)/).slice(1).map(s=>s.split(',').map(Number)),base=t=>dry.map((a,i)=>Math.fround(a*(1-t)+wet[i]*t))
const cap=Math.fround(.122),old=Math.fround(.017502776179873857),clampBase=base(old)
const verify=(u,near)=>{assert(u.length===16&&u.every(v=>v.length===4&&v.every(Number.isFinite)));assert(near[0]>=-120&&near[0]<120&&near[1]>=0&&near[1]<240);assert.equal(u[12][3],0);assert(u[12][2]>=0&&u[12][2]<=cap&&u[12][2]<.15);assert.deepEqual(u[10],[0,0,0,0]);assert.deepEqual(u[11],[0,0,0,0])}
const frames=[]
for(const t of source.traces)for(const r of t.rows){
 if(r.raw[12][2]<=old)continue
 verify(r.raw,r.near);assert(r.allowed&&t.name.startsWith('east-seam-four-tile/'))
 assert.deepEqual(r.raw[0],r.eye.map(Math.fround).concat(0));assert.equal(r.clip.length,16)
 frames.push({trace:t.name,tick:r.tick,width:r.width,height:r.height,near:r.near,clip:r.clip.map(Math.fround),uniform:r.raw,expected:base(r.raw[12][2]),clampBase})
}
assert.equal(frames.length,723)
const actual=source.traces[0].rows[0].raw,withPalette=(p)=>{
 const raw=actual.map(v=>v.slice()),word=p.expected;for(const [i,j] of [[1,0],[2,3],[3,6],[5,9]])raw[i]=word.slice(j,j+3).concat(0)
 raw[12][2]=word[12];raw[12][3]=word[13];raw[13][2]=word[14];return raw
}
const lattice=source.probes.map(p=>{const uniform=withPalette(p),near=[p.x,p.z];verify(uniform,near);assert.equal(uniform[12][2],Math.fround(p.rawSubmerged));return {near,uniform,expected:base(uniform[12][2])}})
assert.equal(lattice.length,6425);const maxGrid=Math.max(...lattice.map(p=>p.uniform[12][2]));assert.equal(maxGrid,Math.fround(source.gridMax))
const envelope=actual.map(v=>v.slice());envelope[12][2]=cap;verify(envelope,[0,0])
const result={pin,tree,sourceDigest:sha(bytes),glslSHA256:sha(glsl),metalSHA256:sha(metal),maxGrid,continuousUpper:source.fourTile.bound.continuousUpper,cap,old,frames,lattice,envelope:{near:[0,0],uniform:envelope,expected:base(cap)}}
await writeFile(output,JSON.stringify(result))
// Test-only appended kernel uses the verbatim verified production material
// expression, full real 256B ABI and original branch predicate. The real
// Apple test also executes unchanged production indexed fragment draws.
const probe=`\n// Qualification-only extract of byte-verified production expression.\nkernel void cityFourTileClearSourceProbe(device const CityStockTerrainUniforms* inputs [[buffer(0)]],device float4* output [[buffer(1)]],constant uint& count [[buffer(2)]],uint id [[thread_position_in_grid]]) {\n  if(id>=count)return;\n  device const CityStockTerrainUniforms& srcUniform=inputs[id];\n  float3 asphalt=float3(0.f);\n  ${mMix}\n  ${mHandoff}\n  output[id]=float4(asphalt,(${mShallow})?1.f:0.f);\n}\n`
await writeFile(metalProbe,metal+probe)
console.log('CITY_FOUR_TILE_SHADER_ORIGINAL',JSON.stringify({actualSourceRows:frames.length,lattice:lattice.length,syntheticEnvelope:1,maxGrid,cap,shallowActive:0,sourceDigest:result.sourceDigest,fixtureSHA256:sha(await readFile(output)),probeSHA256:sha(await readFile(metalProbe))}))
