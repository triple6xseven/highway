// Build-time only, for a SEPARATE metallib. Reuse the pinned original stock
// translation instead of forking 400+ lines of paving color/lane/weather code.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'
const sha=b=>createHash('sha256').update(b).digest('hex')
const read=async(path,digest)=>{const bytes=await readFile(new URL(path,import.meta.url));assert.equal(sha(bytes),digest,path);return bytes.toString()}
const glv=await read('../fixtures/TerrainVertex.glsl','f92a0e2dc10879917a6a993d65027287fa06ea006d097dc68241ea4639b65cf5')
const glf=await read('../fixtures/TerrainFragment.glsl','122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d')
let metal=await read('../metal/CityStockTerrain.metal','a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11')
assert(glv.includes('p.y=texture2D(heightField,uv).r;'))
assert(glf.includes('return fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));'))
assert(glf.includes('distanceM>start && (distanceM>=end || smoothstep(start,end,distanceM)>coverageThreshold())'))
assert(glf.includes('if(dissolve(dist,.79*reach,reach))discard;'))
const replace=(a,b)=>{assert.equal(metal.split(a).length,2,a);metal=metal.replace(a,b)}
replace('(stock inside-opaque)','(stock shared context, inner and outer variants)')
replace('float4x4 clipFromWorld; float4 tile;','float4x4 glClipFromWorld;')
replace('cityTerrainStockVertex(uint vertexID [[vertex_id]],','cityTerrainContextVertex(uint vertexID [[vertex_id]],uint instanceID [[instance_id]],device const float2* origins [[buffer(2)]],')
replace('texture2d<float> gardens [[texture(1)]])','texture2d<float> gardens [[texture(1)]],texture2d<float> heights [[texture(2)]])')
replace('float2 tileOrigin=draw.tile.xy;','float2 tileOrigin=origins[instanceID];')
replace(' // source heightField already baked into position.y','')
replace('    out.world=p.xyz;', '    p.y=heights.sample(terrainNearestSampler,uv,level(0.0f)).r;\n    out.world=p.xyz;')
replace('out.position=draw.clipFromWorld*p;','out.position=draw.glClipFromWorld*p;\n    out.position.z=0.5f*(out.position.z+out.position.w); // OpenGL [-w,w] to Metal [0,w].')
replace('fragment float4 cityTerrainStockFragment(', 'constant bool contextOuter [[function_constant(0)]];\nfragment float4 cityTerrainContextFragment(constant float& targetHeight [[buffer(1)]],')
replace('    float dist=length(v-srcUniform.camera.xyz);',`    float dist=length(v-srcUniform.camera.xyz);
    if(contextOuter){
      // Original gl_FragCoord has its origin at the lower left. Metal's
      // stage position has its origin at the upper left. Both use pixel centres.
      float2 glPixel=float2(stageIn.position.x,targetHeight-stageIn.position.y);
      float threshold=fract(52.982f*fract(dot(glPixel,float2(.06711056f,.00583715f))));
      float end=srcUniform.atmosphere.x,start=.79f*end;
      if(dist>start && (dist>=end || smoothstep(start,end,dist)>threshold))discard_fragment();
    }`)
metal=metal.split('// Numeric probe shared-source contract,')[0]
assert(process.argv.length===3,'usage: node make-context-shader.mjs <new output.metal>')
await writeFile(process.argv[2],metal,{flag:'wx'})
console.log('CONTEXT_MSL_GENERATED',sha(metal))
