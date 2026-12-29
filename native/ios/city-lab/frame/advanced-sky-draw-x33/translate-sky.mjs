// Deterministic original City GLSL -> MSL adaptation. Every original
// sky fragment branch retained; runtime admission is stock clear Eco only.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'
const sha=d=>createHash('sha256').update(d).digest('hex')
const v=await readFile(new URL('fixtures/SkyVertex.glsl',import.meta.url)),f=await readFile(new URL('fixtures/SkyFragment.glsl',import.meta.url))
assert.equal(sha(v),'bd0aa8ae6794eebb48c120fbc4ce0c5a7dfca22e95b0a75252d53d908211c83e')
assert.equal(sha(f),'da6cf47ed14ddbcda9acd0cd3720e030ec118848fe4c016c5c72bfad93965b00')
assert(v.toString().includes('v=position;')&&v.toString().includes('gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);')&&v.toString().includes('gl_Position.z=gl_Position.w;'))
let s=f.toString()
const once=(a,b)=>{assert.equal(s.split(a).length,2,a);s=s.replace(a,b)}
// Add explicit source-uniform/sampler parameters to the actual functions;
// all call sites in the original shader are checked by exact anchors.
once('vec3 waterPattern(vec2 point){','vec3 waterPattern(vec2 point,constant CitySkyFragmentUniforms& src,texture2d<float> tideMap){')
once('float filteredSun(vec3 world){','float filteredSun(vec3 world,constant CitySkyFragmentUniforms& src,texture2d<float> tideMap){')
once('waterPattern(world.xz-world.y*vec2(.52,-.22))','waterPattern(world.xz-world.y*vec2(.52,-.22),src,tideMap)')
once('waterPattern(point*.64)','waterPattern(point*.64,src,tideMap)')
once('vec3 pcCloudCanopy(vec3 base,vec3 ray,vec3 sun,float time,float travel,float night,float weather){',
     'vec3 pcCloudCanopy(vec3 base,vec3 ray,vec3 sun,float time,float travel,float night,float weather,constant CitySkyFragmentUniforms& src,texture2d<float> rough){')
once('pcCloudCanopy(col,ray,axis,clock,0.,smoothstep(.45,.95,twilight),max(storm.z,.55*storm.x))',
     'pcCloudCanopy(col,ray,axis,clock,0.,smoothstep(.45,.95,twilight),max(storm.z,.55*storm.x),src,rough)')
once('textureLod(rough,h0*.0032,2.)','rough.sample(skyMipSampler,h0*.0032,level(2.))')
once('textureLod(rough,h1*.0021,2.)','rough.sample(skyMipSampler,h1*.0021,level(2.))')
once('float noise(vec2 p){return texture2D(rough,p).b;}','float skyNoise(vec2 p,texture2d<float> rough){return texture2D(rough,p).b;}')
for(const x of ['.36*uv+vec2(.001*t,0.)','.92*uv+vec2(.0017*t,0.)','vec2(phase*.158,.6*r-.024*t)','vec2(-phase*.32,.94*r-.017*t)',
 '.23*uv+.02*vec2(sin(t*.09),cos(t*.16))','top*.17+vec2(.006*t,0.)','point*.003+vec2(.01,-.007)*tideTime']){
 once('noise('+x+')','skyNoise('+x+',rough)')
}
once('vec3 weatherHaze(vec3 col,float h,float clouds){','vec3 weatherHaze(vec3 col,float h,float clouds,constant CitySkyFragmentUniforms& src){')
once('weatherHaze(haze,h,clouds)','weatherHaze(haze,h,clouds,src)')
once('weatherHaze(col,h,clouds)','weatherHaze(col,h,clouds,src)')
s=s.replace(/^\s*(?:uniform|varying) [^;]+;[ \t]*$/gm,'')
assert(!/\buniform\s+(float|vec|sampler)/.test(s))
once('const float hazeFloor=-.075;','constant float hazeFloor=-.075;')
once('  void main(){','fragment float4 cityAdvancedSkyFragment(CitySkyVarying in [[stage_in]],constant CitySkyFragmentUniforms& src [[buffer(0)]],texture2d<float> rough [[texture(0)]],texture2d<float> tideMap [[texture(1)]]) {\n    float3 v=in.world;')
const beforeReturn=s.match(/gl_FragColor=sRGBTransferEOTF\(/g);assert.equal(beforeReturn.length,3)
s=s.replace(/gl_FragColor=sRGBTransferEOTF\(([^\n]+)\);(?:\n\s*return;)?/g,'return skySRGBToLinear($1);')
const uniform={cameraPosition:'src.eye',clock:'src.time.x',tideTime:'src.time.y',submerged:'src.time.z',abyss:'src.time.w',twilight:'src.optics.x',magic:'src.optics.y',pcAerialFx:'src.optics.z',zenith:'src.zenith.xyz',haze:'src.haze.xyz',accent:'src.accent.xyz',storm:'src.storm',squall:'src.squall'}
s=s.replace(new RegExp('\\b('+Object.keys(uniform).join('|')+')\\b','g'),k=>uniform[k])
s=s.replace(/\bvec([234])\b/g,'float$1').replace(/\batan\(/g,'atan2(')
 .replace(/texture2D\((rough|tideMap),/g,'$1.sample(skyMipSampler,')
 .replace(/(?<![\w.])(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?(?![\w.])/g,'$&f')
assert(!/\b(?:texture2D|textureLod|gl_FragColor|noise)\s*\(/.test(s))
const header=`// Exact original City air.js sky translation (9c9b6057/Three r187).
// Shader source SHA ${sha(f)}. Not an Apple compile or GPU receipt.
#include <metal_stdlib>
using namespace metal;
struct CitySkyVertexUniforms {float4x4 projection,modelView;};
struct CitySkyFragmentUniforms {float4 eye,zenith,haze,accent,time,optics,storm,squall;};
struct CitySkyVarying {float4 position [[position]];float3 world;};
constexpr sampler skyMipSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float skySRGBChannel(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
inline float4 skySRGBToLinear(float4 x){return float4(skySRGBChannel(x.x),skySRGBChannel(x.y),skySRGBChannel(x.z),x.w);}
vertex CitySkyVarying cityAdvancedSkyVertex(uint id [[vertex_id]],device const packed_float3* positions [[buffer(0)]],constant CitySkyVertexUniforms& u [[buffer(1)]]) {
    CitySkyVarying out;out.world=float3(positions[id]);
    out.position=u.projection*u.modelView*float4(out.world,1.0f);
    out.position.z=out.position.w; // Original GL and Metal far depth = w.
    return out;
}
`
const output=header+s
if(process.argv[2]==='--check'){
 assert.equal(await readFile(new URL('./CityAdvancedSky.metal',import.meta.url),'utf8'),output,'checked-in translation differs')
}else{assert(process.argv.length===3&&process.argv[2]);await writeFile(process.argv[2],output,{flag:'wx'})}
console.log('X33_SKY_MSL',sha(output))
