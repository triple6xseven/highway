// Lower the exact stock source's derivative evaluation to joined fragment
// control flow. This is native MSL scheduling, not a change to GLSL art,
// AA constants, texture filtering, geometry, material uniforms or coverage.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const sha=s=>createHash('sha256').update(s).digest('hex')
const once=(s,a,b)=>{assert.equal(s.split(a).length,2,'exact derivative source transform '+a);return s.replace(a,b)}
export const legacySHA256='a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11'
const start='fragment float4 cityTerrainStockFragment(',end='// Numeric probe shared-source contract'
// All source line/stripe calls have scalar operands and no nested call to
// either helper. Parse the real translated expressions, including nested
// abs/floor/etc, rather than deriving a replacement from coordinate a.
export function materialCalls(s){
 const calls=[];for(const m of s.matchAll(/\b(line|stripe)\(/g)){
   const start=m.index+m[0].length;let depth=0,part=start,args=[],finish=-1
   for(let i=start;i<s.length;i++){
     const c=s[i];if(c==='(')depth++;else if(c===')'){if(depth===0){args.push(s.slice(part,i));finish=i;break}depth--}else if(c===','&&depth===0){args.push(s.slice(part,i));part=i+1}
   }
   assert(finish>=0);calls.push({name:m[1],args,finish})
 }
 return calls
}
export function lowerStockQuadDerivatives(legacy){
 assert.equal(sha(legacy),legacySHA256,'exact original stock translated shader receipt')
 let shader=once(legacy,'float line(float d,float w){return edgeInk(d,w,.001f+.62f*fwidth(d));}','float line(float d,float w,float dw){return edgeInk(d,w,.001f+.62f*dw);}')
 shader=once(shader,'float stripe(float a,float period,float width){return dashInk(a,period,width,.001f+.51f*fwidth(a));}','float stripe(float a,float period,float width,float dw){return dashInk(a,period,width,.001f+.51f*dw);}')
 const a=shader.indexOf(start),b=shader.indexOf(end,a);assert(a>=0&&b>a)
 let body=shader.slice(a,b)
 const extract=line=>{body=once(body,line+'\n','');return line.trim()}
 // Preserve actual source paving-floor offsets, including discontinuities.
 const paving=[extract('          float row=floor((a-10.87f)*1.5f);'),extract('          float u=s+row*.742f;')]
 // Source `hasDistrictFinish` is a flat varying established solely from
 // the draw-uniform tile origin. Keep expensive district operand math
 // gated on this same flag, initialize every value on other lanes, then
 // evaluate ALL derivatives below after reconvergence. No fwidth or mip
 // sample remains inside this scalar input-preparation branch.
 const district=[
   extract('        float arc=atan2(coord.y,coord.x);'),extract('        float dy=abs(focus-44.f);'),
   extract('      float x=cathedral.x+.18f*fleck+.16f*wet;'),extract('      float z=cathedral.y+.48f*fleck;'),
   extract('      float2 block=float2(x+2.f*floor(z/2.f),z);'),
   extract('      float chain=abs(1.f-abs(path-8.98f)-abs(cityMod(cathedral.y+1.6f,3.2f)-1.6f));'),
   extract('      float mid=abs(cityMod(cathedral.y+16.f,32.f)-16.f);'),extract('      float orb=length(float2(path,mid));'),
   extract('      float fold=abs(atan2(path,mid+.001f));'),extract('      float petal=2.62f+.51f*cos(12.f*fold);')
 ]
 const definitions=[],assignments=[]
 for(const row of district){const match=row.match(/^(float2|float) (\w+)=(.*);$/);assert(match);const [,type,name,value]=match;definitions.push(`${type} ${name}=${type==='float2'?'float2(0.f)':'0.f'};`);assignments.push(`${name}=${value};`)}
 const oldFootprint=`      // Compute footprints before branching. The broad pixel footprint
      // at a grazing angle may still srcUniform.atmosphere.x a stripe outside the road.
      float da=fwidth(a);
      float ds=.001f+.51f*fwidth(s);
      float aa=.001f+.62f*da;
      float repeatAA=.001f+.51f*da;
      float across=lane.x<lane.y?p.x:p.y;
      float acrossAA=.001f+.51f*fwidth(across);
      float crossAA=.001f+.62f*fwidth(max(lane.x,lane.y));\n`
 body=once(body,oldFootprint,'')
 // The only spatially divergent implicit mip read in the stock fragment.
 // Exact same source UV evaluated on all quad lanes, same linear/repeat/
 // mip sampler, no LOD clamp or approximation to the source noisy UV.
 const oldRipple='float ripple=rough.sample(terrainMipSampler,float2(x/24.f,z/94.f)+.047f*n.rg).b;'
 body=once(body,oldRipple,'float ripple=rough.sample(terrainMipSampler,courtRippleUV,gradient2d(courtRippleDX,courtRippleDY)).b;')
 // Every helper gets the derivative of its EXACT original first argument,
 // not e.g. da for abs(a-9.78), or ds for a paving offset/fold/chain.
 const operands=new Map(),calls=materialCalls(body)
 for(const c of calls){assert.equal(c.args.length,c.name==='line'?2:3);const expr=c.args[0];if(!operands.has(expr))operands.set(expr,`quadWidth${operands.size}`)}
 for(const c of calls.reverse()){body=body.slice(0,c.finish)+','+operands.get(c.args[0])+body.slice(c.finish)}
 const prelude=[
   '    // Evaluate the EXACT original fragment operands on joined quad lanes',
   '    // before any spatially varying court/seal/curb/road/marking branch.',
   '    // Derivatives under divergent flow have undefined MSL results.',
   ...paving.map(s=>'    '+s),...definitions.map(s=>'    '+s),
   '    if(hasDistrictFinish!=0){',...assignments.map(s=>'      '+s),'    }',
   '    // Original court texture UV includes the actual prior rough sample.',
   '    float2 courtRippleUV=float2(x/24.f,z/94.f)+.047f*n.rg;',
   '    float2 courtRippleDX=dfdx(courtRippleUV),courtRippleDY=dfdy(courtRippleUV);',
   ...[...operands].map(([expr,name])=>`    float ${name}=fwidth(${expr});`),
   '    // Source road-marking footprints were inside the outer court branch.',
   ...oldFootprint.trimEnd().split('\n').slice(2).map(s=>'    '+s.trim())
 ].join('\n')+'\n'
 body=once(body,'    if(court<1.f){\n',prelude+'    if(court<1.f){\n')
 return {shader:shader.slice(0,a)+body+shader.slice(b),calls:calls.length,operands:[...operands],districtInputs:district.length}
}
