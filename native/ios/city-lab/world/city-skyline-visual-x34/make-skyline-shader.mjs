// Build the actual active original distantCity source shader translation.
// Pinned GLSL function bodies below are extracted, not palette substitutes.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const base=fileURLToPath(new URL('.',import.meta.url)),sha=b=>createHash('sha256').update(b).digest('hex')
const out=process.argv[2];assert(out&&process.argv.length===3)
const vertex=await readFile(join(base,'source/SkylineVertex.glsl'),'utf8'),fragment=await readFile(join(base,'source/SkylineFragment.glsl'),'utf8')
assert.equal(sha(vertex),'1d5354bafa81758f374ef6d493191a382a01d4679efda2fab4df439264e6b455')
assert.equal(sha(fragment),'51f40f5de8ff51a99ac79c0a42309e085c805a562d48e80f63a3e0dd1861c9bf')
const fn=(source,signature)=>{const a=source.indexOf(signature);assert(a>=0,signature);const open=source.indexOf('{',a);let depth=0;for(let i=open;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0)return source.slice(a,i+1)}throw Error(signature)}
const types=s=>s.replace(/\bvec([234])\b/g,'float$1').replace(/(?<![\w.])(?:\d+\.\d*|\.\d+)(?![\w.])/g,x=>x+'f')
let threshold=types(fn(fragment,'float coverageThreshold()')).replace('coverageThreshold()','coverageThreshold(float2 glFragCoord)').replace('gl_FragCoord.xy','glFragCoord')
let dissolve=types(fn(fragment,'bool dissolve(')).replace('float end)','float end,float2 glFragCoord)').replace('coverageThreshold()','coverageThreshold(glFragCoord)')
let paint=types(fn(fragment,'vec3 skylinePaint(')).replace('float d)','float d,constant CitySkylineUniforms& u)').replace(/\b(zenith|haze|accent)\b/g,'u.$1.xyz').replace(/\breach\b/g,'u.range.x').replace(/\bhorizonRange\b/g,'u.range.y')
// Original shader's full instance matrix has zero off-diagonal entries;
// compact scale/translation words are mathematically identical. Keep its
// actual unwrapped camera torus shift in float space in the vertex stage.
assert(vertex.includes('v=(instanceMatrix*vec4(position,1.)).xyz;'))
assert(vertex.includes('v.xz+=2160.*floor((cameraPosition.xz-instanceMatrix[3].xz)/2160.+.5);'))
assert(vertex.includes('n=normal;'));assert(vertex.includes('gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);'))
assert(fragment.includes('float dist=length(v-cameraPosition);'))
assert(fragment.includes('if(dist<reach*.55||dissolve(dist,.76*horizonRange,horizonRange))discard;'))
assert(fragment.includes('gl_FragColor=sRGBTransferEOTF(vec4(mix(skylinePaint(n,dist),haze,.88*storm.z),1.));'))
const msl=`// Original City distantCity, source 9c9b6057/Three r187.
// GLSL ${sha(vertex)} / ${sha(fragment)}. CPU/source proof, no Apple driver claim.
#include <metal_stdlib>
using namespace metal;
struct CitySkylineUniforms {float4x4 projection,view;float4 eye,zenith,haze,accent,range;};
struct CitySkylineInstance {float4 scale,center;};
struct CitySkylineVarying {float4 position [[position]];float3 world,normal;};
inline float skylineSRGB(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
${threshold}
${dissolve}
${paint}
vertex CitySkylineVarying citySkylineVertex(uint id [[vertex_id]],uint instanceID [[instance_id]],
        device const packed_float3* positions [[buffer(0)]],device const packed_float3* normals [[buffer(1)]],
        constant CitySkylineUniforms& u [[buffer(2)]],constant CitySkylineInstance* instances [[buffer(3)]]){
    CitySkylineVarying out;const CitySkylineInstance b=instances[instanceID];
    out.world=float3(positions[id])*b.scale.xyz+b.center.xyz;
    out.world.xz+=2160.f*floor((u.eye.xz-b.center.xz)/2160.f+0.5f);
    out.normal=float3(normals[id]);
    out.position=u.projection*u.view*float4(out.world,1.f);
    // Original WebGL clip converted to Metal's depth convention only.
    out.position.z=(out.position.z+out.position.w)*0.5f;return out;
}
fragment float4 citySkylineFragment(CitySkylineVarying in [[stage_in]],constant CitySkylineUniforms& u [[buffer(0)]]){
    float dist=length(in.world-u.eye.xyz);
    // OpenGL gl_FragCoord is lower left; Metal position is upper left.
    float2 glFragCoord=float2(in.position.x,u.range.w-in.position.y);
    if(dist<u.range.x*0.55f||dissolve(dist,0.76f*u.range.y,u.range.y,glFragCoord))discard_fragment();
    float3 c=mix(skylinePaint(in.normal,dist,u),u.haze.xyz,0.88f*u.range.z);
    return float4(skylineSRGB(c.x),skylineSRGB(c.y),skylineSRGB(c.z),1.f);
}
`
await writeFile(out,msl,{flag:'wx'});console.log('CITY_SKYLINE_SHADER_SOURCE_PASS',sha(msl))
