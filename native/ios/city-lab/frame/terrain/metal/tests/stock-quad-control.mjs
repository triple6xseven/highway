// Independent structural proof of the actual original translated shader
// vs the native scheduling change. No CPU renderer or alternative shader.
import assert from 'node:assert/strict'
const marker='    // Evaluate the EXACT original fragment operands on joined quad lanes',cut='    if(court<1.f){\n'
const begin='fragment float4 cityTerrainStockFragment(',end='// Numeric probe shared-source contract'
const fragment=s=>{const a=s.indexOf(begin),b=s.indexOf(end,a);assert(a>=0&&b>a);return {a,b,body:s.slice(a,b)}}
const exact=(s,a,b='')=>{assert.equal(s.split(a).length,2,'exact source equivalence '+a);return s.replace(a,b)}
function calls(s){
 const found=[];const re=/\b(line|stripe)\(/g;let m
 while((m=re.exec(s))){let nesting=1,args=[],from=re.lastIndex,i=from
   for(;nesting&&i<s.length;i++){
     if(s[i]==='(')nesting++;else if(s[i]===')')nesting--
     if((s[i]===','&&nesting===1)||nesting===0){args.push({value:s.slice(from,i),start:from});from=i+1}
   }
   assert.equal(nesting,0);found.push({name:m[1],args,end:i-1})
 }
 return found
}
const moved=['row','u','arc','dy','x','z','block','chain','mid','orb','fold','petal']
const foot=['float da=fwidth(a);','float ds=.001f+.51f*fwidth(s);','float aa=.001f+.62f*da;','float repeatAA=.001f+.51f*da;','float across=lane.x<lane.y?p.x:p.y;','float acrossAA=.001f+.51f*fwidth(across);','float crossAA=.001f+.62f*fwidth(max(lane.x,lane.y));']
const oldFoot=`      // Compute footprints before branching. The broad pixel footprint\n      // at a grazing angle may still srcUniform.atmosphere.x a stripe outside the road.\n${foot.map(s=>'      '+s).join('\n')}\n`
const oldRipple='float ripple=rough.sample(terrainMipSampler,float2(x/24.f,z/94.f)+.047f*n.rg).b;',newRipple='float ripple=rough.sample(terrainMipSampler,courtRippleUV,gradient2d(courtRippleDX,courtRippleDY)).b;'
const oldLine='float line(float d,float w){return edgeInk(d,w,.001f+.62f*fwidth(d));}',newLine='float line(float d,float w,float dw){return edgeInk(d,w,.001f+.62f*dw);}'
const oldStripe='float stripe(float a,float period,float width){return dashInk(a,period,width,.001f+.51f*fwidth(a));}',newStripe='float stripe(float a,float period,float width,float dw){return dashInk(a,period,width,.001f+.51f*dw);}'
export function verifyStockQuadControl(legacy,candidate){
 const old=fragment(legacy),now=fragment(candidate),preStart=now.body.indexOf(marker),preEnd=now.body.indexOf(cut,preStart)
 assert(preStart>=0&&preEnd>preStart,'common derivative prelude')
 const pre=now.body.slice(preStart,preEnd),oldCalls=calls(old.body),newCalls=calls(now.body)
 assert.equal(oldCalls.length,42);assert.equal(newCalls.length,42)
 const widths=new Map([...pre.matchAll(/float (quadWidth\d+)=fwidth\(([^\n]+)\);/g)].map(m=>[m[1],m[2]]));assert.equal(widths.size,41)
 const used=new Set()
 for(let i=0;i<42;i++){
   const a=oldCalls[i],b=newCalls[i];assert.equal(a.name,b.name)
   assert.deepEqual(b.args.slice(0,-1).map(x=>x.value),a.args.map(x=>x.value),'authored helper operands/width/period')
   assert.equal(b.args.length,a.args.length+1);const w=b.args.at(-1).value;assert.equal(widths.get(w),a.args[0].value,'exact original fwidth argument');used.add(w)
 }
 assert.equal(used.size,widths.size)
 // Independent source-body reconstruction modulo only moved declarations,
 // the exact AA arguments, and the original court sample's gradient form.
 let expected=old.body
 for(const name of moved){const definition=expected.match(new RegExp(`^\\s*float2? ${name}=([^;]+);$`,'m'))
   assert(definition,`original derived input ${name}`)
   const rhs=definition[1]
   if(name==='row'||name==='u')assert(pre.includes(`float ${name}=${rhs};`))
   else assert(pre.includes(`      ${name}=${rhs};`)&&pre.includes(` ${name}=${name==='block'?'float2(0.f)':'0.f'};`),'district input exact expression and initialized inactive input')
   expected=exact(expected,definition[0]+'\n')
 }
 expected=exact(expected,oldFoot)
 for(const field of foot)assert(pre.includes('    '+field))
 assert(pre.includes('    float2 courtRippleUV=float2(x/24.f,z/94.f)+.047f*n.rg;'))
 assert(pre.includes('    float2 courtRippleDX=dfdx(courtRippleUV),courtRippleDY=dfdy(courtRippleUV);'))
 let reconstructed=now.body
 for(const c of newCalls.reverse())reconstructed=reconstructed.slice(0,c.args.at(-1).start-1)+reconstructed.slice(c.end)
 reconstructed=exact(reconstructed,pre)
 reconstructed=exact(reconstructed,newRipple,oldRipple)
 assert.equal(reconstructed,expected,'all source non-AA fragment math, branches, texture operations and color/coverage untouched')
 // The complete vertex/probe/helper code is unchanged except two helpers
 // accepting exact precomputed fwidth. Nothing else can synthesize a draw.
 assert.equal(exact(exact(candidate.slice(0,now.a),newLine,oldLine),newStripe,oldStripe),legacy.slice(0,old.a))
 assert.equal(candidate.slice(now.b),legacy.slice(old.b))
 // Lexical control-depth check after removing comments: each derivative
 // must be a fragment-top-level declaration, beyond any varying branch.
 // Exact prelude reconstruction also excludes a hidden unbraced if.
 const code=now.body.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'')
 let count=0,depth=0,prior=0
 for(const m of code.matchAll(/\b(fwidth|dfdx|dfdy)\(/g)){
   for(const c of code.slice(prior,m.index)){if(c==='{')depth++;else if(c==='}')depth--}
   assert.equal(depth,1,'derivative reached spatially conditional control');prior=m.index;count++
 }
 assert.equal(count,47);assert(!/\b(fwidth|dfdx|dfdy)\(/.test((candidate.slice(0,now.a)+candidate.slice(now.b)).replace(/\/\/[^\n]*/g,'')),'derivatives outside fragment')
 assert.equal([...now.body.matchAll(/\b(?:rough|cityInk)\.sample\(terrainMipSampler,/g)].length,7)
 // Source pool, liquid, shallow and waterPattern samples remain draw-
 // uniform paths: conditions use only `constant` srcUniform fields, not
 // any surface/camera-position varying. Actual source shader otherwise
 // compares byte-for-byte above, including the reachable helper calls.
 for(const clause of ['srcUniform.effects.x>.5f?rough.sample(terrainMipSampler,farUV+float2(.035f*n.g,0.f))','if(srcUniform.time.w>.006f){','float ripple=filteredSun(v,srcUniform,tideMap);','if(srcUniform.time.w>shoreHandoff)\n        liquid=mix(liquid,rough.sample(terrainMipSampler,','if(srcUniform.time.z>.15f&&srcUniform.time.w<shoreHandoff){'])assert(now.body.includes(clause),'uniform sample path')
 assert(now.body.includes(newRipple));assert(!now.body.includes(oldRipple))
 return {calls:42,operands:41,topLevelDerivatives:count,spatialMip:1,uniformMipPaths:3}
}
export function testStockQuadControl(legacy,candidate){
 const result=verifyStockQuadControl(legacy,candidate)
 const negatives=[
   ['legacy divergent shader',legacy],
   ['incorrect folded operand',exact(candidate,'float quadWidth13=fwidth(abs(a-9.78f));','float quadWidth13=fwidth(a);')],
   ['swapped paving operand',exact(candidate,'stripe(u,1.484f,.012f,quadWidth4)','stripe(u,1.484f,.012f,quadWidth9)')],
   ['branch-local derivative',exact(exact(candidate,'    float quadWidth13=fwidth(abs(a-9.78f));\n'),'      if(seal>0.f){','      if(seal>0.f){\n        float quadWidth13=fwidth(abs(a-9.78f));')],
   ['implicit court mip',exact(candidate,newRipple,oldRipple)],
   ['LOD0 substitute',exact(candidate,'gradient2d(courtRippleDX,courtRippleDY)','level(0.f)')],
   ['wrong AA coefficient',exact(candidate,newLine,newLine.replace('.62f','.5f'))],
   ['authored color changed',exact(candidate,'asphalt=mix(float3(.096f,.071f,.172f),','asphalt=mix(float3(.097f,.071f,.172f),')],
   ['missing cross footprint',exact(candidate,'    float crossAA=.001f+.62f*fwidth(max(lane.x,lane.y));\n','')]
 ]
 for(const [name,mutant] of negatives){assert.notEqual(mutant,candidate);assert.throws(()=>verifyStockQuadControl(legacy,mutant),`source quad control accepted mutant ${name}`)}
 return {...result,negatives:negatives.length}
}
