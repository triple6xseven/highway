// Actual stock opaque City facade specialization for the only four modes
// proved by the WEST Helios pool's authenticated original TileWriter pack.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {lockedSource,SOURCE,SRC_TREE,sha} from '../source-fixture.mjs'
const [mode,source]=process.argv.slice(2);assert(['--write','--check'].includes(mode)&&source)
const src=await lockedSource(source),load=p=>import(pathToFileURL(join(src.root,p)).href)
const [T,{facadeMaterial},{asphalt}]=await Promise.all([load('node_modules/three/build/three.module.js'),load('src/city/blocks-view.js'),load('src/asphalt.js')])
const m=facadeMaterial({},true,false),v=m.vertexShader,f=m.fragmentShader,rough=asphalt()
assert.deepEqual(m.defines,{INSIDE_FACADE:1});assert.equal(m.side,T.DoubleSide);assert.equal(m.transparent,false);assert.equal(m.opacity,1);assert.equal(m.depthWrite,true);assert.equal(m.depthTest,true)
const materialBytes=Buffer.from(rough.image.data.buffer,rough.image.data.byteOffset,rough.image.data.byteLength)
assert.equal(sha(materialBytes),'23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3')
for(const clause of ['kind=tint.w;','v=(modelMatrix*local).xyz;','streetUV=local.xz;','int corner=gl_VertexID%4;','paint=tint.rgb/255.;'])assert(v.includes(clause),'source vertex '+clause)
const clauses=[
 'float dist=length(v-cameraPosition);','vec3 n=normalize(cross(dFdx(v),dFdy(v)));','bool solidFace=kind<1.5||kind==4.||kind==5.;','float cutoff=solidFace?reach:.88*reach;',
 'vec3 color=paint;','float light=.54+.3*n.y+.18*n.z-.12*n.x;','vec2 wall=vec2(abs(n.z)>.5?streetUV.x:streetUV.y,v.y);','float rim=1.-abs(dot(n,cameraPosition-v))/max(.001,dist);',
 'if(kind<.5)color*=light;','}else if(kind<2.5)color*=1.22;','color*=light+.19*texture2D(rough,wall/24.).g;','float flash=.14*sin(2.7*clock+.31*v.y);','color*=(.65+rim*.54+abs(n.x)*.22+flash);','color+=vec3(.22,.2,.26)*pow(rim,2.);',
 'vec3 silhouette=solidFace?skylinePaint(n,dist):haze;','vec3 lit=mix(color,silhouette,smoothstep(reach*.22,cutoff*.94,dist));','float bright=smoothstep(.64,1.07,max(lit.x,max(lit.y,lit.z)));','lit=mix(lit,haze,storm.z*smoothstep(26.,.55*reach,dist)*(.87-.39*bright));','lit=veil(lit,dist,v);','gl_FragColor=sRGBTransferEOTF(vec4(lit,1.));']
for(const clause of clauses)assert(f.includes(clause),'source facade '+clause)
const cs=T.ShaderChunk.colorspace_pars_fragment
for(const constant of ['0.9478672986','0.0521327014','0.0773993808','0.04045'])assert(cs.includes(constant))
function fn(s,signature){const start=s.indexOf(signature);assert(start>=0,signature);const begin=s.indexOf('{',start);let level=1,i=begin+1;for(;level&&i<s.length;i++){if(s[i]==='{')level++;if(s[i]==='}')level--}assert.equal(level,0);return s.slice(start,i)}
const fields={cameraPosition:'srcUniform.eyeReach.xyz',reach:'srcUniform.eyeReach.w',haze:'srcUniform.haze.xyz',zenith:'srcUniform.zenith.xyz',accent:'srcUniform.accent.xyz',clock:'srcUniform.state.x',horizonRange:'srcUniform.state.y',abyss:'srcUniform.state.z',storm:'srcUniform.storm'}
function convert(s){return s.replace(/\bvec([234])\b/g,'float$1').replace(new RegExp('\\b('+Object.keys(fields).join('|')+')\\b','g'),w=>fields[w]).replace(/(?<![\w.])(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?(?![\w.])/g,'$&f').replace(/srcUniform\.(\w+)\.xyz\.([xyz])/g,'srcUniform.$1.$2')}
const skyline=convert(fn(f,'vec3 skylinePaint(vec3 n,float d)').replace('float d)','float d,constant PoolMaterialUniforms& srcUniform)'))
const veil=convert(fn(f,'vec3 veil(vec3 c, float range, vec3 world)').replace('vec3 world)','vec3 world,constant PoolMaterialUniforms& srcUniform)'))
// Only unreachable branches are omitted. Pack admission guarantees kind
// in {0,2,4,7}; renderer refuses abyss/squall/desktop/outer-dissolve modes.
const shade=convert(`${clauses[0]}
${clauses[2]}
${clauses[3]}
${clauses[4]}
${clauses[5]}
${clauses[7]}
${clauses[8]}
else if(kind==2.)color*=1.22;
else if(kind==4.){color*=light+.19*roughGreen;}
else if(kind==7.){
${clauses[11]}
${clauses[12]}
${clauses[13]}
}
${clauses[14].replace('skylinePaint(n,dist)','skylinePaint(n,dist,srcUniform)')}
${clauses[15]}
if(storm.z>.001){
${clauses[16]}
${clauses[17]}
${clauses[18].replace('veil(lit,dist,v)','veil(lit,dist,v,srcUniform)')}
}
return poolSRGBToLinear(vec4(lit,1.));`)
const receipt={sourceRevision:SOURCE,sourceTree:SRC_TREE,three:T.REVISION,material:'city.facade.tile-tint-mode',vertexShaderSHA256:sha(Buffer.from(v)),fragmentShaderSHA256:sha(Buffer.from(f)),colorTransferSHA256:sha(Buffer.from(cs)),modes:[0,2,4,7],stockDefine:'INSIDE_FACADE=1',side:'DoubleSide',transparent:false,opacity:1,depthWrite:true,depthTest:true,rough:{sha256:sha(materialBytes),width:512,height:512,bytes:materialBytes.length,format:'rgba8-linear',wrap:'repeat',mipmaps:true},unsupported:['outer dissolve','PC/desktop','global abyss','squall','separate glow points/ground brush rendering','other facade modes']}
const shader=`// Generated from original stock opaque City facade ${SOURCE}.
// Original vertex ${receipt.vertexShaderSHA256}; fragment ${receipt.fragmentShaderSHA256}.
// Only authenticated pack modes 0/2/4/7. This is not an Apple compile receipt.
#include <metal_stdlib>
using namespace metal;
struct PoolMaterialUniforms {float4 eyeReach,haze,zenith,accent,state,storm;};
struct PoolDrawUniforms {float4x4 clipFromWorld;float4 translation;};
struct PoolVertex {float3 position [[attribute(0)]];float4 tint [[attribute(1)]];float2 corner [[attribute(2)]];};
struct PoolVarying {float4 clip [[position]];float3 world;float3 paint;float2 streetUV;float2 tile;float kind [[flat]];};
constexpr sampler poolSampler(coord::normalized,address::repeat,filter::linear,mip_filter::linear);
inline float poolSRGBChannel(float x){return x<=0.04045f?x*0.0773993808f:pow(x*0.9478672986f+0.0521327014f,2.4f);}
inline float4 poolSRGBToLinear(float4 value){return float4(poolSRGBChannel(value.x),poolSRGBChannel(value.y),poolSRGBChannel(value.z),value.w);}
vertex PoolVarying heliosWestPoolVertex(PoolVertex vertex [[stage_in]],constant PoolDrawUniforms& draw [[buffer(1)]]) {
    PoolVarying out;
    out.kind=round(vertex.tint.w*255.0f); // raw source tint.w is integer kind, NOT alpha opacity
    float4 local=float4(vertex.position,1.0f);
    out.world=local.xyz+draw.translation.xyz; // positions already canonical world; no added canonicalRoot
    out.streetUV=local.xz;
    out.tile=vertex.corner; // exact gl_VertexID % 4 from pre-remap source
    out.paint=vertex.tint.rgb; // UInt8 normalized input = source tint.rgb/255
    out.clip=draw.clipFromWorld*float4(out.world,1.0f);
    return out;
}
${skyline}
${veil}
inline bool poolMode(float kind){return kind==0.0f||kind==2.0f||kind==4.0f||kind==7.0f;}
float4 heliosPoolShade(float3 v,float3 paint,float kind,float3 n,float roughGreen,constant PoolMaterialUniforms& srcUniform) {
${shade}
}
fragment float4 heliosWestPoolFragment(PoolVarying in [[stage_in]],constant PoolMaterialUniforms& srcUniform [[buffer(0)]],texture2d<float> rough [[texture(0)]]) {
    // GL dFdy is lower-left; Metal dfdy is upper-left. Preserve original
    // source derivative-facing normal, double sided, not a guessed normal.
    float3 face=cross(dfdx(in.world),-dfdy(in.world));
    float len2=dot(face,face);
    if(!poolMode(in.kind)||len2<=0.0f)discard_fragment();
    float3 n=normalize(face);
    float2 wall=float2(abs(n.z)>.5f?in.streetUV.x:in.streetUV.y,in.world.y);
    float roughGreen=in.kind==4.0f?rough.sample(poolSampler,wall/24.0f).g:0.0f;
    return heliosPoolShade(in.world,in.paint,in.kind,n,roughGreen,srcUniform);
}
struct PoolProbe {float4 worldKind,canonicalUV,normal,paint;};
kernel void heliosWestPoolProbe(device const PoolProbe* probe [[buffer(0)]],device float4* color [[buffer(1)]],constant PoolMaterialUniforms& srcUniform [[buffer(2)]],constant uint& count [[buffer(3)]],texture2d<float> rough [[texture(0)]],uint id [[thread_position_in_grid]]) {
    if(id>=count)return;
    PoolProbe p=probe[id];
    float2 wall=float2(abs(p.normal.z)>.5f?p.canonicalUV.x:p.canonicalUV.y,p.worldKind.y);
    float roughGreen=p.worldKind.w==4.0f?rough.sample(poolSampler,wall/24.0f,level(0.0f)).g:0.0f;
    color[id]=heliosPoolShade(p.worldKind.xyz,p.paint.xyz,p.worldKind.w,p.normal.xyz,roughGreen,srcUniform);
}
`.split('\n').map(l=>l.trimEnd()).join('\n')
const outputs={'HeliosPoolMaterial.metal':shader,'source-material.json':JSON.stringify(receipt,null,2)+'\n'}
for(const [name,value] of Object.entries(outputs)){const dest=new URL(name,import.meta.url);if(mode==='--write')await writeFile(dest,value);else assert.equal(await readFile(dest,'utf8'),value)}
console.log('HELIOS_POOL_ACTUAL_FACADE_SOURCE',JSON.stringify({modes:receipt.modes,opaque:true,vertex:receipt.vertexShaderSHA256,fragment:receipt.fragmentShaderSHA256,metal:sha(Buffer.from(shader)),rough:receipt.rough.sha256}))
