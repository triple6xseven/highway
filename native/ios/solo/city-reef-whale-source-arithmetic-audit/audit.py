#!/usr/bin/env python3
"""Portable exact source math audit of actual GL and previously actual Apple raw captures."""
from pathlib import Path
import base64,gzip,hashlib,json,math,statistics,struct,sys,zipfile
H=lambda b:hashlib.sha256(b).hexdigest()
KEYS=['north-spine-5691','west-lateral-12783']
def pin(p,h):b=p.read_bytes();assert H(b)==h,p;return b
def raw(p,h,n):b=gzip.decompress(p.read_bytes());assert len(b)==n and H(b)==h,p;return b
def f(v):return struct.unpack('<f',struct.pack('<f',v))[0]
def add(a,b):return f(a+b)
def mul(a,b):return f(a*b)
def sub(a,b):return f(a-b)
def div(a,b):return f(a/b)
def bits(v):return struct.unpack('<I',struct.pack('<f',v))[0]
def same(a,b):return bits(a)==bits(b)
def constants(*a):return [f(x) for x in a]
def maxabs(a,b):return max(abs(x-y) for x,y in zip(a,b))
def stats(a,b):
 return {'maxAbs':maxabs(a,b),'medianAbs':statistics.median(abs(x-y) for x,y in zip(a,b)),'exactFloat32Words':sum(same(x,y) for x,y in zip(a,b)),'samples':len(a)}
def vecstats(a,b):return [stats([x[j] for x in a],[x[j] for x in b]) for j in range(len(a[0]))]
def unpack(b,rows):return [tuple(tuple(struct.unpack_from('<4f',b,(i*rows+j)*16)) for j in range(rows)) for i in range(890)]
def frame_rows(t):return [x for x in t]
def smooth(z):
 q=min(1.,max(0.,div(sub(abs(z),f(1.75)),sub(f(6),f(1.75)))))
 return mul(mul(q,q),sub(f(3),mul(f(2),q)))
def deform(loc,t,sin1,cos1,sin2,sinY):
 x,y,z=loc[:3];t2=mul(t,t)
 xx=add(x,mul(mul(mul(t2,f(.6)),cos1),cos1));zz=add(z,mul(t2,add(mul(f(2.44),sin1),mul(f(.31),sin2))))
 yy=add(y,mul(mul(smooth(zz),f(.73)),sinY))
 return (xx,yy,zz)
def paint(base,sp):return tuple(add(x,mul(mul(f(.095),f(q)),sp)) for x,q in zip(base,(.2,.8,1.)))
def main():
 trig,gl,metal,comp,asset,out=map(Path,sys.argv[1:]);t=json.loads(pin(trig/'receipt.json','d14f6b1321e32b9a4a7d4d9ed846a9bb4effa7c0f6fa89bd2c9e459d054936cf'));g=json.loads(pin(gl/'gl-diag-receipt.json','51eadad2c936d400c22eb463a8f32c9dd4033f0dc1d12dd6e98774a67f4b8684'));m=json.loads(pin(metal/'metal-diag-receipt.json','9a0eecfba6f1f56ad8ae41f16fbb3c502ab3adff5055f2e70f86337275a0df39'));comparison=json.loads(pin(metal/'diagnostic-comparison.json','6b2ebc40f08b9d23ac66a8ff0af3a1867d41a5d7716a170ffdbca49f9a88d05d'));c=json.loads(pin(comp,'effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e'));a=json.loads(pin(asset,'2293bdae0bedc9ac33d2927adf2b2c5a453c08ee29720c097f390df8d312e110'))
 assert t['setup']['actualWebGL'] and 'SwiftShader' in t['setup']['renderer'] and m['actualAppleMetal'] and comparison['allTargetFinalDepthTagAttributionsTrusted'] and comparison['originalCrossAPIParityStillOpen'] and not m['physicalDevice']
 pin(trig/'trig-vertex.glsl',t['diagnosticVertexSHA']);assert t['sourceVertexSHA']=='6356b7a49e841ce3b6be572e45f8a736210026c9a02d7c6b1e6174059671d173'
 p=base64.b64decode(a['mesh']['pigment']['b64']);assert H(p)==a['mesh']['pigment']['sha256']=='c729fff37d3ce9106a55f1037b9101381d901694821420d0cdfe6ac6fb5fd294';pa=list(struct.iter_unpack('<3f',p));assert len(pa)==890
 rr={(r['key'],r['mode']):r for r in t['rows']};gr={(r['key'],r['mode']):r['hashes'] for r in g['rows']};mr={(r['key'],r['mode']):r['hashes'] for r in m['rows']};ss={s['label']+'-'+str(s['tick']):s for s in c['samples']};nativeSources={s['key']:s for s in m['sources']};results=[]
 for k in KEYS:
  x=rr[k,'A'];y=rr[k,'B'];ta=raw(trig/x['file'],x['rawSHA'],890*9*16);tb=raw(trig/y['file'],y['rawSHA'],890*9*16);assert ta==tb
  ga=raw(gl/k/'arithmetic.raw.gz',gr[k,'arithmetic']['vertex'],890*5*16);ma=raw(metal/k/'arithmetic-vertex.raw.gz',mr[k,'arithmetic']['vertex'],890*5*16)
  assert b''.join(ta[i*144:i*144+80] for i in range(890))==ga,'instrumented original GLSL all prior outputs exact'
  tg=unpack(ta,9);glRows=unpack(ga,5);mt=unpack(ma,5);s=ss[k];source=nativeSources[k];assert source['count']==s['count']==1
  assert source['view']==[bits(v) for v in s['originalModelView']] and source['projection']==[bits(v) for v in s['metalProjection']]
  assert all(struct.pack('<4f',*p[4])==struct.pack('<4f',*q[4]) for p,q in zip(glRows,mt)), 'actual original local/skin exact'
  clk=f(s['clockDepth'][0]);phaseChecks=0;recovered=[];accurate=[];paintRecovered=[];paintAccurate=[];phaseSourceDiff=[];trigs={n:[] for n in ('sinPhase','cosPhase','sinPhase1_7','sinClockY','sinPaint')}
  for i,tv in enumerate(tg):
   loc=tv[4];t0,phase,si,co=tv[5];phase2,si2,clockY,siy=tv[6];paintPhase,sp,t2,sm=tv[7];clock2,localPart,instPart,_=tv[8]
   assert same(phase,add(add(clock2,localPart),instPart)) and same(phase2,mul(phase,f(1.7))) and same(t2,mul(t0,t0)),'exact original GL phase/products and t²';phaseChecks+=3
   # Raw actual GL trig values, unchanged Float32 source arithmetic.
   d=deform(loc,t0,si,co,si2,siy);pr=paint(pa[i],sp)
   assert all(same(v,w) for v,w in zip(d,tv[2][:3])),'exact reconstructed GL deformed xyz'
   assert all(same(v,w) for v,w in zip(pr,tv[3][:3])),'exact reconstructed GL paint RGB'
   assert same(smooth(d[2]),sm),'exact original smoothstep output'
   assert same(add(add(mul(clk,f(1.32)),mul(d[0],f(1.14))),mul(d[2],f(2.1))),paintPhase),'exact measured GL paint phase'
   recovered.append(d);paintRecovered.append(pr)
   # Independent double-precision trig of exact *captured Float32* phase.
   # Hardware-specific approximate GL trig is never recreated in Metal.
   d2=deform(loc,t0,f(math.sin(phase)),f(math.cos(phase)),f(math.sin(phase2)),f(math.sin(clockY)))
   p2=add(add(mul(clk,f(1.32)),mul(d2[0],f(1.14))),mul(d2[2],f(2.1)));accurate.append(d2);paintAccurate.append(paint(pa[i],f(math.sin(p2))))
   for name,arg,v,fn in [('sinPhase',phase,si,math.sin),('cosPhase',phase,co,math.cos),('sinPhase1_7',phase2,si2,math.sin),('sinClockY',clockY,siy,math.sin),('sinPaint',paintPhase,sp,math.sin)]:trigs[name].append((arg,v,fn(arg)))
  trigStats={}
  for name,rows in trigs.items():
   er=[abs(v-r) for _,v,r in rows];j=max(range(len(er)),key=er.__getitem__);arg,v,r=rows[j];trigStats[name]={'maxAbsErrorFromDoubleTrig':er[j],'medianAbsError':statistics.median(er),'vertex':j,'capturedAngle':arg,'actualGLValue':v,'independentDoubleValue':r,'signedMeanError':statistics.mean(v-r for _,v,r in rows)}
  # Isolate existing clip-order choice using the very same actual native mv,
  # no substitution of GL geometry/deformation. Matrix words are validated.
  P=s['originalGLProjection'];Q=s['metalProjection'];a2,b2=P[10],P[14];ma2,mb2=Q[10],Q[14];assert P[11]==Q[11]==-1.
  preExact=glSepExact=postDifferent=postMaxULP=0;nowDepthExact=postDepthExact=0;nowMax=postMax=0.
  for p0,q0 in zip(glRows,mt):
   gz,gw=p0[1][2],p0[1][3];z,w=q0[1][2],q0[1][3];pre=add(mul(z,ma2),mul(w,mb2));native=q0[0][2];glSep=add(mul(gz,a2),mul(gw,b2));post=mul(add(add(mul(z,a2),mul(w,b2)),f(-z)),f(.5))
   preExact+=same(pre,native);glSepExact+=same(glSep,p0[0][2]);postDifferent+=not same(post,native);postMaxULP=max(postMaxULP,abs(bits(post)-bits(native)))
   depth=div(native,q0[0][3]);pd=div(post,q0[0][3]);gd=div(mul(add(p0[0][2],p0[0][3]),f(.5)),p0[0][3]);nowDepthExact+=same(depth,gd);postDepthExact+=same(pd,gd);nowMax=max(nowMax,abs(depth-gd));postMax=max(postMax,abs(pd-gd))
  assert preExact==glSepExact==890 and postMaxULP<=1
  row=next(x for x in comparison['cases'] if x['key']==k)
  results.append({'key':k,'actualSourceRepeatsExact':True,'instrumentedPriorOriginalGLWordsExact':890*5*4,'actualLocalAndSkinWordsExact':890*4,'sourcePhaseChecks':phaseChecks,'originalGLDeformationReconstructedWordsExact':890*3,'originalGLPaintReconstructedWordsExact':890*3,'trig':trigStats,
                  'reconstructedGLvsMetalDeformXYZ':vecstats(recovered,[x[2][:3] for x in mt]),'accurateTrigModelVsActualMetalDeformXYZ':vecstats(accurate,[x[2][:3] for x in mt]),'accurateTrigModelVsActualGLDeformXYZ':vecstats(accurate,[x[2][:3] for x in glRows]),'accurateTrigModelVsActualMetalPaintRGB':vecstats(paintAccurate,[x[3][:3] for x in mt]),'accurateTrigModelVsActualGLPaintRGB':vecstats(paintAccurate,[x[3][:3] for x in glRows]),
                  'clipOrder':{'actualMetalClipZExactPreconvertedWords':preExact,'actualGLClipZExactSeparateMultiplyThenAddWords':glSepExact,'alternativePostMultiplyChangesNativeWords':postDifferent,'alternativePostMultiplyMaxClipZULP':postMaxULP,'currentNativeVertexDepthExactGLWords':nowDepthExact,'alternativeNativeVertexDepthExactGLWords':postDepthExact,'currentMaxAbsNormalizedVertexDepthDiff':nowMax,'alternativeMaxAbsNormalizedVertexDepthDiff':postMax},
                  'actualStockLinearColorClasses':row['stockLinearColorClasses'],'actualMaxSharedCoverageDepth':row['maxSharedCoverageDepth'],'actualDifferentFinalPrimitiveBothCovered':row['differentFinalPrimitiveBothCovered']})
 result={'actualGLVertexShaderInstrumented':True,'actualPreviousAppleMetalRaw':True,'actualNativeStageRenderAuthority':False,'physicalDevice':False,'strictCrossByteParityStillFailed':True,'productQualified':False,'noShaderChange':True,'glRenderer':t['setup']['renderer'],'sourceTrigModelExplanation':'original GLSL driver approximates trigonometry; measured terms exactly reconstruct source geometry and paint, accurate mathematical terms match current Metal materially more closely; do not copy source-specific software error.','cases':results,'fixedInputBlendOriginalDiagnostic':comparison['fixedInputNormalizedBlendDiagnostic']}
 out.write_text(json.dumps(result,sort_keys=True,indent=2)+'\n');print('WHALE_SOURCE_ARITHMETIC_AUDIT_PASS cases=2 actualGLDeformationWords=5340 actualGLPaintWords=5340 actualGLPriorWords=35600 accurateModelNotParity=true strictGateStillFailed=true',H(out.read_bytes()))
if __name__=='__main__':main()
