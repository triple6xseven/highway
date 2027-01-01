"""One-packet tag ownership diagnostics. Original material shader unchanged."""
from pathlib import Path
import hashlib,importlib.util,sys
sys.dont_write_bytecode=True
def sha(x):return hashlib.sha256(x).hexdigest()
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def variants(original,merged,out,prior_path,primitive):
 assert sha(Path(prior_path).read_bytes())=='2551192c5d444038849d8ab62c8cf762adb21284d0583e7297fb3f7194e97335'
 spec=importlib.util.spec_from_file_location('prior_gradient_shader',prior_path)
 prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
 prev=prior.variants(original,merged,out)
 names=('BuildingsGradient','BuildingsTagOriginal','BuildingsTagGradient')
 result={n:prev[n] for n in names}
 expected={'BuildingsGradient':'691f223a266695de7e5067918e9b00325f7c0f03c95428a7488add7da8983327','BuildingsTagOriginal':'6283f66dfb48eba0b71ccd3c02b4020923132efc108e6d0a8c5e273397fd3e2f','BuildingsTagGradient':'09f9d8c1fee86bfc6fa0552530c4a263a9eda433d993e611fbe8351356e8c880'}
 assert all(sha(result[n][0].read_bytes())==expected[n] for n in names)
 base=Path(merged).read_text()
 grad=prev['BuildingsGradient'][0].read_text()
 def new_marker(s,tri):
  # This is isolated marker output, not an actual color shader.
  # The private Swift test graph binds the real row ordinal + source index
  # range only for libraries with the explicit marker kernel below.
  lead='fragment float4 cityX34BuildingFragment(X34BuildingVary in [[stage_in]],constant X34BuildingUniform& u [[buffer(1)]],constant float4& draw [[buffer(2)]],'
  debug='fragment float4 cityX34BuildingFragment(X34BuildingVary in [[stage_in]],constant X34BuildingUniform& u [[buffer(1)]],constant float4& draw [[buffer(2)]],constant uint2& debugDraw [[buffer(3)]],'
  if tri:debug+='uint primitiveID [[primitive_id]],'
  s=once(s,lead,debug)
  if tri:
   # 6 bits row+1, 18 bits absolute triangle offset within mesh. The
   # encoder validates bound and source run; alpha remains 1.
   color='''    uint triangle=debugDraw.y+primitiveID;
    uint value=((debugDraw.x+1u)<<18u)|triangle;
    return float4(x34EOTF(float(value&255u)/255.f),x34EOTF(float((value>>8u)&255u)/255.f),x34EOTF(float((value>>16u)&255u)/255.f),1.f);'''
  else:
   color='''    return float4(x34EOTF(float(debugDraw.x+1u)/255.f),x34EOTF(kind/255.f),x34EOTF(229.f/255.f),1.f);'''
  s=once(s,'return float4(x34EOTF(lit.x),x34EOTF(lit.y),x34EOTF(lit.z),1.f);',color)
  s+='\n// Uncalled test-library capability marker; no material behavior.\nkernel void cityFacadeTagIdentityMarker(device uint* out [[buffer(0)]],uint id [[thread_position_in_grid]]){if(id==0u)out[0]=0x544147u;}\n'
  return s
 for n,body in [('BuildingsRowOriginal',new_marker(base,False)),('BuildingsRowGradient',new_marker(grad,False))]+([('BuildingsPrimitiveOriginal',new_marker(base,True)),('BuildingsPrimitiveGradient',new_marker(grad,True))] if primitive else []):
  p=Path(out)/(n+'.metal');p.write_text(body);result[n]=[p]
  print('FACADE_TAG_SHADER_PLAN',n,sha(p.read_bytes()),flush=True)
 return result
