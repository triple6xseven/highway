#!/usr/bin/env python3
"""Stdlib-only exact diagnostic comparison for Mac runners. Never grants product parity."""
from pathlib import Path
from array import array
import collections, gzip, hashlib, json, math, struct, sys
H=lambda b:hashlib.sha256(b).hexdigest();W,HEIGHT=986,455;N=W*HEIGHT;CLEAR=0x3f800000
KEYS=['north-spine-5691','west-lateral-12783'];DORMANT='north-spine-0'
def pin(p,h):b=p.read_bytes();assert H(b)==h,p;return json.loads(b)
def get(p):return gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes()
def checked(p,h,n):b=get(p);assert len(b)==n and H(b)==h,p;return b
def words(b):
 a=array('I');a.frombytes(b)
 if sys.byteorder!='little':a.byteswap()
 assert a.itemsize==4;return a
def floats(b):
 a=array('f');a.frombytes(b)
 if sys.byteorder!='little':a.byteswap()
 assert a.itemsize==4;return a
def f32(v):return struct.unpack('<f',struct.pack('<f',v))[0]
def atEdge(a,i):
 y,x=divmod(i,W);v=a[i]
 for j in range(max(y-1,0),min(y+2,HEIGHT)):
  for k in range(max(x-1,0),min(x+2,W)):
   if a[j*W+k]!=v:return True
 return False
def rgba(word):return [(word>>(8*j))&255 for j in range(4)]
def metric(a,b,indices,lanes=4):
 aw,bw=words(a),words(b);af,bf=floats(a),floats(b);changed=0;bad=0;mx=[0.0]*lanes;n=0
 for i in indices:
  n+=1
  for j in range(lanes):
   k=i*lanes+j;changed+=aw[k]!=bw[k];p,q=af[k],bf[k]
   if not math.isfinite(p) or not math.isfinite(q):bad+=1
   else:mx[j]=max(mx[j],abs(p-q))
 return {'samples':n,'changedWords':changed,'nonfinitePairs':bad,'maxAbs':max(mx),'maxPerLane':mx}
def classify(i,go,mo,gi,mi,valid):
 if not go[i] and not mo[i]:return 'bothClear'
 if go[i]!=mo[i]:return 'coverageDifference'
 if atEdge(go,i) or atEdge(mo,i):return 'bothOccupiedOuterEdge'
 if not valid:return 'bothOccupiedAttributionUnavailable'
 if gi[i]!=mi[i]:return 'bothOccupiedDifferentWinnerAwayFromSilhouette'
 if atEdge(gi,i) or atEdge(mi,i):return 'sameWinnerPrimitiveBoundaryAwayFromSilhouette'
 return 'sameWinnerInterior'
def main():
 gl,glM,apple,previous,blendInput,blendGL=map(Path,sys.argv[1:]);orig=pin(gl/'gl-receipt.json','e78eb766f3b3e6b9d737b8d95b1ddee55c7a4a8d98de55e4a93fca5bf478926c');gd=pin(glM/'gl-diag-receipt.json','51eadad2c936d400c22eb463a8f32c9dd4033f0dc1d12dd6e98774a67f4b8684');old=pin(previous,'36fcc854eef7101b289ff533a707bcfa5e33c7afe47c2139b107ccabbc8fd018');new=json.loads((apple/'metal-diag-receipt.json').read_bytes())
 assert gd['actualWebGL'] and new['actualAppleMetal'] and old['actualAppleMetal'] and not new['actualStageRenderAuthority'] and not new['physicalDevice']
 assert gd['compactSHA']==orig['compactSHA']==old['compactSHA']==new['compactSHA']=='effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e'
 gr={(x['key'],x['fmt'],x['mode']):x for x in orig['records']};mr={(x['key'],x['mode']):x['hashes'] for x in new['rows']};glr={(x['key'],x['mode']):x['hashes'] for x in gd['rows']};prior={(x['key'],x['fmt'],x['mode']):x for x in old['records']};assert len(mr)==16 and len(glr)==6
 oldSources={x['key']:x for x in old['nativeSources']};newSources={x['key']:x for x in new['sources']};assert set(newSources)=={DORMANT,*KEYS}
 for k,x in newSources.items():
  y=oldSources[k];assert x['sourceWords']==y['sourceFloatBits'] and x['view']==y['viewFloatBits'] and x['projection']==y['projectionFloatBits'] and x['count']==y['instances'],'same actual native matrices/instance words from prior Apple'
 def glstock(k,fmt,name):r=gr[k,fmt,'baseA'];return checked(gl/k/r[name+'File'],r[name+'SHA'],4*N)
 def metal(k,mode,name):
  p=apple/k/(mode+'-'+name+'.raw');p=p if p.exists() else Path(str(p)+'.gz');n=890*5*16 if name=='vertex' else N*(16 if name in ('shade','pattern','local') else 4);return checked(p,mr[k,mode][name],n)
 def glm(k,mode,name):
  p=glM/k/('arithmetic.raw.gz' if name=='vertex' else mode+'-'+name+'.raw.gz');n=890*5*16 if name=='vertex' else N*(16 if name in ('shade','pattern','local') else 4);return checked(p,glr[k,mode][name],n)
 result=[];allValid=True
 for k in [DORMANT,*KEYS]:
  base={};stock={}
  for fmt in ['linear','srgb']:
   gc,gz=glstock(k,fmt,'color'),glstock(k,fmt,'depth');mc,mz=metal(k,fmt+'-A','color'),metal(k,fmt+'-A','depth');ga,gdw,ma,mdw=map(words,[gc,gz,mc,mz])
   priorMatch=H(mc)==prior[k,fmt,'baseA']['colorSHA'] and H(mz)==prior[k,fmt,'baseA']['depthSHA'];repeat=True
   if k!=DORMANT:repeat=metal(k,fmt+'-B','color')==mc and metal(k,fmt+'-B','depth')==mz
   clearG=collections.Counter();clearM=collections.Counter();num=clearDiff=mx=0;diff=[]
   for i,(a,b,c,d) in enumerate(zip(ga,ma,gdw,mdw)):
    if a!=b:diff.append(i);num+=1
    if c==CLEAR and d==CLEAR:
     clearG[a]+=1;clearM[b]+=1
     if a!=b:clearDiff+=1;mx=max(mx,*(abs(x-y) for x,y in zip(rgba(a),rgba(b))))
   pack=lambda c:[{'rgba':rgba(x),'pixels':j} for x,j in sorted(c.items())]
   base[fmt]={'priorStockHashExact':priorMatch,'actualStockRepeatExact':repeat,'colorChangedPixels':num,'bothClearChangedPixels':clearDiff,'clearGL':pack(clearG),'clearMetal':pack(clearM),'clearMaxAbsLSB':mx}
   stock[fmt]=(ga,gdw,ma,mdw,diff,gz,mz)
  if k==DORMANT:result.append({'key':k,'stock':base,'authenticWhaleAbsent':True});continue
  ga,gz,ma,mz,diff,gzRaw,mzRaw=stock['linear'];go=bytearray(x<CLEAR for x in gz);mo=bytearray(x<CLEAR for x in mz)
  gPlanes={n:glm(k,'A',n) for n in ('shade','primitive','local','pattern','depth')};mPlanes={n:metal(k,'mrt-A',n) for n in gPlanes}
  gRep=all(glm(k,'B',n)==v for n,v in gPlanes.items());mRep=all(metal(k,'mrt-B',n)==v for n,v in mPlanes.items())
  # Explicitly read every B byte even if the generator reports an early mismatch.
  for n in gPlanes:glm(k,'B',n);metal(k,'mrt-B',n)
  gi=words(gPlanes['primitive']);mi=words(mPlanes['primitive']);gdo=words(gPlanes['depth']);mdo=words(mPlanes['depth']);legal=all(0<=x<=1376 and (x>0)==(z<CLEAR) for x,z in zip(gi,gdo)) and all(0<=x<=1376 and (x>0)==(z<CLEAR) for x,z in zip(mi,mdo))
  gmExact=gPlanes['depth']==gzRaw;mmExact=mPlanes['depth']==mzRaw;valid=legal and gRep and mRep and gmExact and mmExact and base['linear']['actualStockRepeatExact'] and base['linear']['priorStockHashExact'];allValid&=valid
  c=collections.Counter(classify(i,go,mo,gi,mi,valid) for i in diff);dd=[i for i in range(N) if gz[i]!=mz[i]];dc=collections.Counter(classify(i,go,mo,gi,mi,valid) for i in dd)
  both=[i for i in range(N) if go[i] and mo[i]];same=[i for i in both if gi[i]==mi[i]];interior=[i for i in same if classify(i,go,mo,gi,mi,True)=='sameWinnerInterior'];changed=set(diff);sameChanged=[i for i in same if i in changed];raw={}
  for n in ('shade','local','pattern'):
   raw[n]={'samePrimitive':metric(gPlanes[n],mPlanes[n],same) if valid else None,'samePrimitiveInterior':metric(gPlanes[n],mPlanes[n],interior) if valid else None,'samePrimitiveChangedStockColor':metric(gPlanes[n],mPlanes[n],sameChanged) if valid else None}
  gV=glm(k,'arithmetic','vertex');mV=metal(k,'arithmetic','vertex');gFloat=floats(gV);converted=bytearray(gV)
  for i in range(890):struct.pack_into('<f',converted,i*80+8,f32(f32(gFloat[i*20+2]+gFloat[i*20+3])*0.5))
  vert={name:metric(bytes(converted),mV,range(i,890*5,5)) for i,name in enumerate(('clipAfterGLDepthConversion','viewMV','deformedAndHorizon','paint','sourceLocalAndSkinX'))}
  maxpix=None
  if both:
   i=max(both,key=lambda j:abs(gz[j]-mz[j]));y,x=divmod(i,W);maxpix={'x':x,'y':y,'depthULP':abs(gz[i]-mz[i]),'GLPrimitive':gi[i] if valid else None,'MetalPrimitive':mi[i] if valid else None,'GLDepthWord':hex(gz[i]),'MetalDepthWord':hex(mz[i]),'GLRGBA':rgba(ga[i]),'MetalRGBA':rgba(ma[i])}
  result.append({'key':k,'stock':base,'trustedFinalDepthTagAttribution':valid,'legalSourceIDsAndCoverage':legal,'GLMRTDepthExactOriginal':gmExact,'MetalMRTDepthExactOriginal':mmExact,'GLMRTRepeatExact':gRep,'MetalMRTRepeatExact':mRep,'stockLinearColorClasses':dict(c),'stockLinearDepthClasses':dict(dc),'samePrimitiveCoveredPixels':len(same) if valid else None,'samePrimitiveInteriorPixels':len(interior) if valid else None,'differentFinalPrimitiveBothCovered':len(both)-len(same) if valid else None,'maxSharedCoverageDepth':maxpix,'unblendedFinalFragmentDiagnostics':raw,'vertexArithmeticDiagnosticOnly':vert})
 jobs=pin(blendInput,'ccddfbe7f40ba7cf27ce4df8e9749f988a3c6cce7240bf06280fad6b3e56cff7')['samples'];blendG=pin(blendGL,'107caa773f1967d8fbef1e5664e48afbb46f2985d02203afce3b01fe5aaadb5f');blendM=json.loads((apple/'blend-metal.json').read_bytes());assert blendG['actualWebGL'] and blendM['actualAppleMetal'] and blendG['inputSHA']==blendM['inputSHA']==H(blendInput.read_bytes()) and len(jobs)==11
 source=[struct.unpack('<4f',struct.pack('<4I',*r['shadeBits'])) for r in jobs];blend=[]
 for fmt in ['linear','srgb']:
  g=next(r for r in blendG['rows'] if r['fmt']==fmt);m=next(r for r in blendM['rows'] if r['fmt']==fmt)
  def channels(r):
   bg,out=r['background'],r['blended'];assert len(bg)==len(out)==4*len(jobs);pre=[];post=[]
   for i,(red,green,blue,alpha) in enumerate(source):
    p=[];o=[]
    for j,rgb in enumerate((red,green,blue)):
     d=bg[4*i+j]/255
     if fmt=='srgb':d=d/12.92 if d<=.04045 else ((d+.055)/1.055)**2.4
     x=max(0,min(1,rgb))*alpha+d*(1-alpha);y=max(0,min(1,rgb*alpha+d*(1-alpha)))
     if fmt=='srgb':
      x=12.92*x if x<=.0031308 else 1.055*x**(1/2.4)-.055;y=12.92*y if y<=.0031308 else 1.055*y**(1/2.4)-.055
     p.append(abs(out[4*i+j]-round(x*255)));o.append(abs(out[4*i+j]-round(y*255)))
    pre.append(max(p));post.append(max(o))
   return bg,out,{'preClampPredictionExact':max(pre)==0,'postClampPredictionExact':max(post)==0,'preClampMaxLSB':max(pre),'postClampMaxLSB':max(post),'perSamplePreMaxLSB':pre,'perSamplePostMaxLSB':post}
  gb,go,gp=channels(g);mb,mo,mp=channels(m);delta=[abs(x-y) for x,y in zip(go,mo)];rgb=[max(delta[i*4:i*4+3]) for i in range(len(jobs))]
  blend.append({'format':fmt,'backgroundGL':gb[:4],'backgroundMetal':mb[:4],'fixedInputAllBytesExact':not any(delta),'changedPixels':sum(any(delta[i:i+4]) for i in range(0,len(delta),4)),'maxRGBLSB':max(rgb),'maxAlphaLSB':max(delta[3::4]),'actualGL':gp,'actualMetal':mp,'perSampleRGBMaxLSB':rgb})
 receipt={'actualAppleMetal':True,'actualWebGL':True,'productQualified':False,'originalCrossAPIParityStillOpen':True,'allTargetFinalDepthTagAttributionsTrusted':allValid,'noToleranceWaiver':True,'cases':result,'fixedInputNormalizedBlendDiagnostic':blend,'diagnosticNoBlendFinalTopmostNotFullTransparentOrderProof':True,'vertexMetalComputeVsOriginalGLTransformFeedbackNotRasterCompilerIdentity':True}
 (apple/'diagnostic-comparison.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n');print('WHALE_CROSS_ATTRIBUTION',json.dumps(receipt,sort_keys=True));return 0 if allValid else 2
def selftest():
 a=struct.pack('<4f',0.0,1.0,2.0,3.0);b=struct.pack('<4f',0.0,1.5,2.0,3.0)
 assert metric(a,b,[0])['changedWords']==1 and metric(a,b,[0])['maxAbs']==0.5
 assert words(struct.pack('<I',0x01020304))[0]==0x01020304 and rgba(0x01020304)==[4,3,2,1]
 assert f32(1.0+2**-24)==1.0
 # Small synthetic classification fixture, no rendering/product claims.
 global W,HEIGHT,N
 W,HEIGHT,N=3,3,9
 go=bytearray([1]*9);mo=bytearray([1]*9);gi=[1]*9;mi=[1]*9
 assert classify(4,go,mo,gi,mi,True)=='sameWinnerInterior'
 mi[0]=2;assert classify(4,go,mo,gi,mi,True)=='sameWinnerPrimitiveBoundaryAwayFromSilhouette'
 mi[4]=2;assert classify(4,go,mo,gi,mi,True)=='bothOccupiedDifferentWinnerAwayFromSilhouette'
 mo[4]=0;assert classify(4,go,mo,gi,mi,True)=='coverageDifference'
 assert classify(4,go,go,gi,mi,False)=='bothOccupiedAttributionUnavailable'
 print('WHALE_MRT_PORTABLE_COMPARATOR_SELFTEST_PASS syntheticMathOnly=true')
if __name__=='__main__':
 if sys.argv[1:]==['--selftest']:selftest()
 else:raise SystemExit(main())
