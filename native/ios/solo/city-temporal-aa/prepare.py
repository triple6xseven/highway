"""One bounded analytic antialias candidate; no production shader change."""
import hashlib,sys,math,statistics
from pathlib import Path
owner,out=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not out.exists();out.mkdir()
terrain=owner/'native/ios/city-lab/frame/terrain/metal/CityStockTerrain.metal'
facade=owner/'native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal'
def pinned(p,h):
 b=p.read_bytes()
 assert hashlib.sha256(b).hexdigest()==h
 return b.decode()
t=pinned(terrain,'a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11')
f=pinned(facade,'267eb79fca5ad6de79eebae529e093f72321860e20cfaebfcf71cf1c5224a49d')
old_t='''  float dashInk(float a,float period,float width,float aa){
    float c=abs(cityMod(a+.5f*period,period)-.5f*period);
    return (1.f-smoothstep(width-aa,width+aa,c))*min(1.f,width*2.f/aa);
  }'''
old_f='inline float x34ink(float a,float period,float width,float aa){float c=abs(x34mod(a+.5f*period,period)-.5f*period);return (1.f-smoothstep(width-aa,width+aa,c))*min(1.f,width*2.f/aa);}'
body='''{
    // At a footprint covering a period, retain the correct mean energy
    // instead of dimming toward zero and modulating with camera phase.
    // Nearby markings remain precisely the authored original.
    if(aa>=.5f*period)return min(1.f,2.f*width/period);
    float c=abs(MOD(a+.5f*period,period)-.5f*period);
    float ink=(1.f-smoothstep(width-aa,width+aa,c))*min(1.f,width*2.f/aa);
    if(aa<=.25f*period)return ink;
    return mix(ink,min(1.f,2.f*width/period),smoothstep(.25f*period,.5f*period,aa));
  }'''
new_t='  float dashInk(float a,float period,float width,float aa)'+body.replace('MOD','cityMod')
new_f='inline float x34ink(float a,float period,float width,float aa)'+body.replace('MOD','x34mod')
for s,a in [(t,old_t),(f,old_f)]:assert s.count(a)==1
(out/'TerrainCandidate.metal').write_text(t.replace(old_t,new_t,1))
(out/'BuildingsCandidate.metal').write_text(f.replace(old_f,new_f,1))
# Actual old terrain helper extracted verbatim except symbol, same candidate
# helper as in the entire patched authored shader. No extra texture/target.
probe='''#include <metal_stdlib>
using namespace metal;
inline float cityMod(float x,float y){return x-y*floor(x/y);}
'''+old_t.replace('dashInk','oldInk',1)+'\n'+new_t.replace('dashInk','newInk',1)+'''
kernel void oldStripe(device const float4 *input [[buffer(0)]],device float *output [[buffer(1)]],uint id [[thread_position_in_grid]]){
    float4 v=input[id];output[id]=oldInk(v.x,v.y,v.z,v.w);
}
kernel void newStripe(device const float4 *input [[buffer(0)]],device float *output [[buffer(1)]],uint id [[thread_position_in_grid]]){
    float4 v=input[id];output[id]=newInk(v.x,v.y,v.z,v.w);
}
'''
(out/'StripeBenchmark.metal').write_text(probe)
# Real authored marking frequencies (metres), not arbitrary stripes.
pairs=[(3.2,.43),(6.4,.74),(45,.33),(1.1,.29),(11,2.15),(1.3,.34),(.091,.014),(.66667,.014)]
ratios=[.02,.1,.25,.33,.4,.5,.75,1,1.5,2,4,8]
def smooth(a,b,x):
 q=max(0,min(1,(x-a)/(b-a)));return q*q*(3-2*q)
def old(x,p,w,a):
 c=abs((x+.5*p)%p-.5*p);return (1-smooth(w-a,w+a,c))*min(1,w*2/a)
def new(x,p,w,a):
 if a>=.5*p:return min(1,2*w/p)
 v=old(x,p,w,a)
 if a<=.25*p:return v
 return v+(min(1,2*w/p)-v)*smooth(.25*p,.5*p,a)
def truth(x,p,w,a):
 def F(t):
  y=(t+w)/p;k=math.floor(y);return k*2*w+min(max((y-k)*p,0),2*w)
 return (F(x+a)-F(x-a))/(2*a)
near=broad=0;oe=[];ne=[];worst_mean_error=0.;worst_period_error=0.
for p,w in pairs:
 assert 0<2*w<p
 for r in ratios:
  a=r*p
  vals=[]
  for i in range(256):
   phase=p*i/256;o=old(phase,p,w,a);n=new(phase,p,w,a);e=truth(phase,p,w,a)
   assert 0<=n<=1 and math.isfinite(n)
   worst_period_error=max(worst_period_error,abs(n-new(phase+p,p,w,a)))
   if r<=.25:
    assert n==o;near+=1
   else:
    broad+=1;oe.append((o-e)**2);ne.append((n-e)**2)
   vals.append(n)
  if r>=.5:
   assert max(vals)==min(vals)
   worst_mean_error=max(worst_mean_error,abs(statistics.mean(vals)-2*w/p))
rmse_old=math.sqrt(statistics.mean(oe));rmse_new=math.sqrt(statistics.mean(ne))
assert near==6144 and broad==18432 and rmse_new<.3*rmse_old and worst_period_error<1e-12 and worst_mean_error<1e-12
print(f'ASHLEY_CITY_TEMPORAL_AA_SOURCE_PASS nearExact={near} broadSamples={broad} oldRMSE={rmse_old:.9f} candidateRMSE={rmse_new:.9f} broadPhaseConstant=true periodicError={worst_period_error:.3g} productionActivation=false')
for n in ('TerrainCandidate.metal','BuildingsCandidate.metal','StripeBenchmark.metal'):
 print(n,hashlib.sha256((out/n).read_bytes()).hexdigest())
