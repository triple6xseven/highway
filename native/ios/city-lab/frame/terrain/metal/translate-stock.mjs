// Deterministic stock-opaque GLSL -> MSL adaptation of pinned original
// shader receipt. No new lane palette, substitute texture or fragment art.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {lowerStockQuadDerivatives} from './quad-derivatives.mjs'
import {testStockQuadControl} from './tests/stock-quad-control.mjs'
const base=new URL('../fixtures/',import.meta.url),out=new URL('./CityStockTerrain.metal',import.meta.url)
const vb=await readFile(new URL('TerrainVertex.glsl',base)),fb=await readFile(new URL('TerrainFragment.glsl',base))
const sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(vb),'f92a0e2dc10879917a6a993d65027287fa06ea006d097dc68241ea4639b65cf5')
assert.equal(sha(fb),'122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d')
function once(s,a,b){assert.equal(s.split(a).length,2,'source transform '+a);return s.replace(a,b)}
// Resolve exactly the source stock inside-opaque define, not arbitrary
// feature exclusions: DESKTOP_CITY_SURFACE absent, INSIDE_ROAD present.
function stock(s){const stack=[],out=[];let active=true;for(const line of s.split('\n')){
  const t=line.trim()
  if(t==='#ifdef DESKTOP_CITY_SURFACE'||t==='#ifndef INSIDE_ROAD'){stack.push(active);active=false}
  else if(t==='#else'){assert(stack.length);active=stack.at(-1)&&!active}
  else if(t==='#endif'){assert(stack.length);active=stack.pop()}
  else{assert(!t.startsWith('#'),'unexpected source preprocessor');if(active)out.push(line)}
}assert.equal(stack.length,0);return out.join('\n')}
const uniform={cameraPosition:'srcUniform.camera.xyz',zenith:'srcUniform.zenith.xyz',haze:'srcUniform.haze.xyz',accent:'srcUniform.accent.xyz',marker:'srcUniform.marker.xyz',groundTint:'srcUniform.groundTint.xyz',lampOrigin:'srcUniform.lampOrigin',lampSpread:'srcUniform.lampSpread.xyz',sonar:'srcUniform.sonar',carEye:'srcUniform.carEye.xyz',storm:'srcUniform.storm',squall:'srcUniform.squall',clock:'srcUniform.time.x',tideTime:'srcUniform.time.y',submerged:'srcUniform.time.z',abyss:'srcUniform.time.w',reach:'srcUniform.atmosphere.x',horizonRange:'srcUniform.atmosphere.y',twilight:'srcUniform.atmosphere.z',detail:'srcUniform.atmosphere.w',fullMirror:'srcUniform.effects.x',lift:'srcUniform.effects.y',courtPulse:'srcUniform.effects.z',shadowRange:'srcUniform.effects.w',playerShadow:'srcUniform.extra.x',choirChord:'srcUniform.extra.y'}
function mapUniform(s,skip=[]){return s.replace(new RegExp('\\b('+Object.keys(uniform).filter(k=>!skip.includes(k)).join('|')+')\\b','g'),k=>uniform[k])}
function syntax(s){return s.replace(/\bvec([234])\b/g,'float$1').replace(/\bmod\(/g,'cityMod(').replace(/\batan\(/g,'atan2(').replace(/texture2D\((rough|cityInk|tideMap),/g,'$1.sample(terrainMipSampler,').replace(/(?<![\w.])(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?(?![\w.])/g,'$&f')}
let f=stock(fb.toString())
assert(!f.includes('discard;')) // explicit stock opaque lane only
// The original coverage helper is unused in the original opaque program;
// it depends on WebGL's lower-left screen coordinates, so do not qualify it
// until the native outer dissolve viewport convention is tested.
const a=f.indexOf('  float coverageThreshold()'),b=f.indexOf('  uniform float abyss,tideTime;');assert(a>=0&&b>a);f=f.slice(0,a)+f.slice(b)
f=f.replace(/^\s*(?:uniform|(?:flat )?varying) [^;]+;[ \t]*$/gm,'')
assert(!/\buniform\s+(float|vec|sampler)/.test(f), 'GLSL uniforms remain')
const bodyAt=f.indexOf('  void main(){');assert(bodyAt>=0)
let helpers=f.slice(0,bodyAt),body=f.slice(bodyAt+'  void main(){'.length).trimEnd();assert(body.endsWith('}'));body=body.slice(0,-1)
helpers=once(helpers,'vec3 waterPattern(vec2 point){','vec3 waterPattern(vec2 point,constant CityStockTerrainUniforms& srcUniform,texture2d<float> tideMap){')
helpers=once(helpers,'float filteredSun(vec3 world){','float filteredSun(vec3 world,constant CityStockTerrainUniforms& srcUniform,texture2d<float> tideMap){')
helpers=once(helpers,'waterPattern(world.xz-world.y*vec2(.52,-.22))','waterPattern(world.xz-world.y*vec2(.52,-.22),srcUniform,tideMap)')
helpers=once(helpers,'vec3 veil(vec3 c, float range, vec3 world){','vec3 veil(vec3 c, float range, vec3 world,constant CityStockTerrainUniforms& srcUniform){')
helpers=once(helpers,'vec3 fogCity(vec3 c, float range){','vec3 fogCity(vec3 c, float range,constant CityStockTerrainUniforms& srcUniform){')
helpers=once(helpers,'vec3 rearLight(vec2 surfacePoint, float fleck, float wet, float brake, float lift){','vec3 rearLight(vec2 surfacePoint, float fleck, float wet, float brake, float lift,constant CityStockTerrainUniforms& srcUniform){')
helpers=syntax(mapUniform(helpers,['lift']))
body=once(body,'filteredSun(v)','filteredSun(v,srcUniform,tideMap)')
body=once(body,'rearLight(coord,fleck,wet,carEye.x,lift)','rearLight(coord,fleck,wet,carEye.x,lift,srcUniform)')
body=once(body,'gl_FragColor=sRGBTransferEOTF(vec4(veil(fogCity(color,dist),dist,v),1.));','return citySRGBToLinear(vec4(veil(fogCity(color,dist,srcUniform),dist,v,srcUniform),1.));')
body=syntax(mapUniform(body))
const originalV=vb.toString(),dirtStart=originalV.indexOf('  vec2 dirtRoute('),dirtEnd=originalV.indexOf('  attribute vec2 tileOrigin;');assert(dirtStart>=0&&dirtEnd>dirtStart)
const dirt=syntax(originalV.slice(dirtStart,dirtEnd))
for(const clause of ['p.xz+=tileOrigin','p.y=texture2D(heightField,uv).r','trailMark=dirtRoute(p.xz)','localInk=texture2D(gardens,p.xz/extent+.5)','laneShift=texture2D(bendField,vec2(uv.y,.5)).r','hasDistrictFinish=int'])assert(originalV.includes(clause))
const header=`// Generated from exact City source 9c9b6057 (stock inside-opaque).
// Fragment SHA-256 ${sha(fb)}; vertex SHA-256 ${sha(vb)}.
// This source is not an Apple compile/Metal execution receipt.
#include <metal_stdlib>
using namespace metal;
struct CityStockTerrainUniforms {
    float4 camera,zenith,haze,accent,marker,groundTint,lampOrigin,lampSpread,sonar,carEye,storm,squall;
    float4 time;        // clock,tideTime,submerged,abyss
    float4 atmosphere;  // reach,horizonRange,twilight,detail
    float4 effects;     // fullMirror,lift,courtPulse,shadowRange
    float4 extra;       // playerShadow,choirChord,unused,unused
};
struct CityTerrainDrawUniforms { float4x4 clipFromWorld; float4 tile; };
struct CityTerrainVarying {
    float4 position [[position]];
    float3 world;
    float laneShift;
    float4 localInk;
    float2 trailMark;
    uint hasDistrictFinish [[flat]];
};
constexpr sampler terrainMipSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
constexpr sampler terrainGardenSampler(coord::normalized,address::repeat,filter::linear);
constexpr sampler terrainNearestSampler(coord::normalized,address::repeat,filter::nearest);
inline float cityMod(float x,float y){return x-y*floor(x/y);}
inline float2 cityMod(float2 x,float y){return x-y*floor(x/y);}
// Three r187 colorspace_pars_fragment.glsl.js exact transfer constants.
inline float citySRGBChannel(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
inline float4 citySRGBToLinear(float4 value){return float4(citySRGBChannel(value.x),citySRGBChannel(value.y),citySRGBChannel(value.z),value.w);}
${dirt}
vertex CityTerrainVarying cityTerrainStockVertex(uint vertexID [[vertex_id]],device const packed_float3* packedVertices [[buffer(0)]],constant CityTerrainDrawUniforms& draw [[buffer(1)]],texture2d<float> bendField [[texture(0)]],texture2d<float> gardens [[texture(1)]]) {
    CityTerrainVarying out;
    float2 tileOrigin=draw.tile.xy;
    float2 central=cityMod(tileOrigin+1080.0f,2160.0f)-1080.0f;
    const float pad=31.0f;
    float2 court=central-480.0f;
    float temple=central.x+480.0f;
    out.hasDistrictFinish=uint((abs(central.x)<73.0f+pad&&abs(central.y)<73.0f+pad)||(abs(court.x)<218.0f+pad&&abs(court.y)<249.0f+pad)||(abs(temple)<19.43f+pad&&abs(central.y)<247.0f+pad));
    float4 p=float4(float3(packedVertices[vertexID]),1.0f);
    p.xz+=tileOrigin; // source heightField already baked into position.y
    float2 uv=(p.xz+1080.0f+1.5f)/2160.0f;
    out.world=p.xyz;
    out.trailMark=dirtRoute(p.xz);
    out.localInk=gardens.sample(terrainGardenSampler,p.xz/2160.0f+0.5f,level(0.0f));
    out.laneShift=bendField.sample(terrainNearestSampler,float2(uv.y,0.5f),level(0.0f)).r;
    out.position=draw.clipFromWorld*p;
    return out;
}
${helpers}
fragment float4 cityTerrainStockFragment(CityTerrainVarying stageIn [[stage_in]],constant CityStockTerrainUniforms& srcUniform [[buffer(0)]],texture2d<float> rough [[texture(0)]],texture2d<float> cityInk [[texture(1)]],texture2d<float> tideMap [[texture(2)]]) {
    float3 v=stageIn.world;
    float laneShift=stageIn.laneShift;
    uint hasDistrictFinish=stageIn.hasDistrictFinish;
    float4 localInk=stageIn.localInk;
    float2 trailMark=stageIn.trailMark;
${body}
}
// Numeric probe shared-source contract, not a substitute drawing shader:
// returns original road/plaza/neon/one-metre texture inputs at fixed LOD0.
struct CityMaterialProbe {float4 coordinate;};
struct CityMaterialProbeValue {float4 a,b,c,d;};
kernel void cityTerrainMaterialProbe(device const CityMaterialProbe* probes [[buffer(0)]],device CityMaterialProbeValue* result [[buffer(1)]],constant CityStockTerrainUniforms& srcUniform [[buffer(2)]],constant uint& count [[buffer(3)]],texture2d<float> rough [[texture(0)]],texture2d<float> cityInk [[texture(1)]],uint id [[thread_position_in_grid]]) {
    if(id>=count)return;
    float3 p=probes[id].coordinate.xyz;
    float2 coord=p.xz;
    float2 lane=abs(cityMod(coord+60.0f,120.0f)-60.0f);
    float a=min(lane.x,lane.y);
    float road=1.0f-smoothstep(10.47f,10.64f,a);
    float plaza=1.0f-smoothstep(72.0f,73.0f,length(cityMod(coord+1080.0f,2160.0f)-1080.0f));
    float3 neon=mix(float3(.98f,.093f,.48f),float3(.078f,.93f,1.0f),step(60.0f,cityMod(lane.x<lane.y?coord.x:coord.y,120.0f)));
    float3 n=rough.sample(terrainMipSampler,coord/30.0f,level(0.0f)).rgb;
    float wet=rough.sample(terrainMipSampler,coord/float2(80.0f,160.0f)+float2(.003f*srcUniform.time.x,0.0f),level(0.0f)).g;
    float4 ink=cityInk.sample(terrainMipSampler,coord/2160.0f+.5f,level(0.0f));
    float range=length(p-srcUniform.camera.xyz);
    float3 fogged=fogCity(neon,range,srcUniform);
    result[id].a=float4(a,road,plaza,wet);
    result[id].b=float4(neon,range);
    result[id].c=float4(n,ink.r);
    result[id].d=citySRGBToLinear(float4(fogged,1.0f));
}
`;
const legacyResult=header.replace(/srcUniform\.(\w+)\.xyz\.([xyz])/g,'srcUniform.$1.$2').split('\n').map(l=>l.trimEnd()).join('\n')
const quad=lowerStockQuadDerivatives(legacyResult),result=quad.shader
const proof=testStockQuadControl(legacyResult,result)
assert(!/\b(?:vec[234]|texture2D|gl_FragColor|varying|uniform)\b/.test(result.split('\n').filter(l=>!l.trim().startsWith('//')).join('\n')),'untranslated GLSL')
if(process.argv[2]==='--write')await writeFile(out,result)
else {assert.equal(process.argv[2],'--check');assert.equal(await readFile(out,'utf8'),result)}
console.log('CITY_STOCK_QUAD_CONTROL_PASS',JSON.stringify(proof))
console.log('CITY_STOCK_SOURCE_TRANSLATION',JSON.stringify({vertex:sha(vb),fragment:sha(fb),metalSHA256:sha(Buffer.from(result)),bytes:Buffer.byteLength(result),mode:'stock-opaque',quadAA:quad.calls,quadOperands:quad.operands.length,quadDistrictInputs:quad.districtInputs}))
