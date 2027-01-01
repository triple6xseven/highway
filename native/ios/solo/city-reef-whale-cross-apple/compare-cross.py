#!/usr/bin/env python3
"""Original GLES→actual Metal comparison. No tolerances, no product grant."""
import json,hashlib,gzip,array,itertools,struct,sys
from pathlib import Path
H=lambda b:hashlib.sha256(b).hexdigest()
M=['baseA','baseB','ordered','wrongDepth','markerOnly']
F=['linear','srgb'];ONE=0x3f800000;NEAR=0x3f000000
FAR=struct.unpack('<I',struct.pack('<f',.99995))[0]
def words(b):
 a=array.array('I',b)
 if sys.byteorder!='little':a.byteswap()
 return a
def read(root,r,compressed):
 def b(k):
  p=root/r['key']/r[k]
  return gzip.decompress(p.read_bytes()) if compressed else p.read_bytes()
 c,z=b('colorFile'),b('depthFile')
 assert len(c)==len(z)==986*455*4 and H(c)==r['colorSHA'] and H(z)==r['depthSHA']
 z=words(z);c=words(c)
 assert sum(v!=ONE for v in z)==r['depthPixels'] and sum(v==NEAR for v in z)==r['nearPixels']
 return c,z
def delta(a,b):
 return max(abs(((a>>shift)&255)-((b>>shift)&255)) for shift in (0,8,16))
def compare(c,z,C,Z):
 changes=alpha=depth=coverage=both=outside=rgbmax=depthmax=0
 for a,b,x,y in zip(c,C,z,Z):
  am=x!=ONE;bm=y!=ONE
  if am!=bm:coverage+=1
  if x!=y:
   depth+=1
   if am and bm:depthmax=max(depthmax,abs(x-y))
  if a!=b:
   changes+=1
   if (a^b)&0xff000000:alpha+=1
   rgbmax=max(rgbmax,delta(a,b))
   if am and bm:both+=1
   elif not am and not bm:outside+=1
 return {'colorWordDiff':changes,'alphaWordDiff':alpha,'depthWordDiff':depth,'depthCoverageDiff':coverage,
         'colorChangedBothDepthOccupied':both,'colorChangedBothDepthClear':outside,'maxRGBLSB':rgbmax,'maxDepthULPWithinBothOccupied':depthmax}
def control(s,records):
 base,z=records['baseA'];b2,z2=records['baseB'];o,oz=records['ordered'];w,wz=records['wrongDepth'];m,mz=records['markerOnly']
 repeats=base==b2 and z==z2
 nearPreserved=depthOrdered=negativeDepth=farBlocked=True
 active=s['control'] in ('activeWeakFade','activeMediumFade','activeFullReefTopClip','activeOtherCamera')
 near=after=wrongDiff=whaleDiff=occupied=0
 l=s['marker']['left'];r=l+s['marker']['width']
 for i,(bz,zz,wzz,ma,oc,wc,bc) in enumerate(zip(z,oz,wz,m,o,w,base)):
  x=i%986;strip=l<=x<r
  if bz!=ONE:occupied+=1
  if oc!=wc:wrongDiff+=1
  if oc!=ma:whaleDiff+=1
  if strip:
   near+=1;nearPreserved &= oc==ma
   depthOrdered &= zz==NEAR;negativeDepth &= wzz==NEAR
  else:
   depthOrdered &= zz==bz;negativeDepth &= wzz==ONE
   if bz!=ONE and bz < FAR:
    after+=1;farBlocked &= oc==bc
 expected=(occupied>0 and after>0 and wrongDiff>0 and whaleDiff>0) if active else (occupied==0 and o==m and o==w)
 return {'sameApiBaseRepeatExact':repeats,'nearMarkerPreserved':nearPreserved,'depthOrderExact':depthOrdered,'wrongDepthControlDepthExact':negativeDepth,
         'farMarkerBlockedByWhaleDepth':farBlocked,'activeDormantControlExpected':expected,'visibleDepthPixels':occupied,
         'nearMarkerPixels':near,'visibleOutsideNearStrip':after,'wrongDepthPixelDiff':wrongDiff,'orderedWhalePixelDiff':whaleDiff,
         'strictControlsPass':all([repeats,nearPreserved,depthOrdered,negativeDepth,farBlocked,expected])}
def main():
 compact,gl,metal=map(Path,sys.argv[1:])
 s=json.loads(compact.read_bytes());assert H(compact.read_bytes())=='effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e'
 G=json.loads((gl/'gl-receipt.json').read_bytes());assert H((gl/'gl-receipt.json').read_bytes())=='e78eb766f3b3e6b9d737b8d95b1ddee55c7a4a8d98de55e4a93fca5bf478926c'
 R=json.loads((metal/'metal-receipt.json').read_bytes())
 assert G['actualWebGL'] and R['actualAppleMetal'] and R['actualOffscreen'] and not R['actualStageRenderAuthority'] and not R['physicalDevice'] and not R['productQualified']
 assert G['compactSHA']==R['compactSHA']==H(compact.read_bytes()) and len(G['records'])==92 and len(R['records'])==90
 g={(r['key'],r['fmt'],r['mode']):r for r in G['records']};a={(r['key'],r['fmt'],r['mode']):r for r in R['records']}
 assert len(g)==92 and len(a)==90
 ns={r['key']:r for r in R['nativeSources']};assert len(ns)==9
 evidence=[];strict=True;ctrl=True;sourceExact=0;zeroRoundoff=0
 for q in s['samples']:
  k=q['label']+'-'+str(q['tick']);n=ns[k]
  assert n['instances']==q['count'] and len(n['sourceFloatBits'])==len(q['originalInstanceWords'])
  fb=lambda v:struct.unpack('<I',struct.pack('<f',v))[0]
  assert n['viewFloatBits']==list(map(fb,q['originalModelView'])) and n['projectionFloatBits']==list(map(fb,q['metalProjection']))
  for x,y in zip(n['sourceFloatBits'],q['originalInstanceWords']):
   if x==y:sourceExact+=1
   else:
    x,y=[struct.unpack('<f',struct.pack('<I',v))[0] for v in (x,y)]
    assert abs(x)<1e-15 and abs(y)<1e-15 and abs(x-y)<1e-15,'original source matrix mismatch'
    zeroRoundoff+=1
  for f in F:
   gg={};aa={}
   for m in M:
    gg[m]=read(gl,g[k,f,m],True);aa[m]=read(metal,a[k,f,m],False)
    want=0 if m=='markerOnly' or q['count']==0 else 1
    assert g[k,f,m]['draws']==a[k,f,m]['draws']==want
   glc=control(q,gg);mtc=control(q,aa);ctrl &= glc['strictControlsPass'] and mtc['strictControlsPass']
   diff={}
   for m in M:
    c,z=gg[m];C,Z=aa[m];diff[m]=compare(c,z,C,Z)
    strict &= diff[m]['colorWordDiff']==0 and diff[m]['depthWordDiff']==0 and diff[m]['alphaWordDiff']==0
   evidence.append({'key':k,'format':f,'control':q['control'],'sourceCount':q['count'],'originalGLControls':glc,'actualMetalControls':mtc,'sameFormatCrossAPIDiff':diff})
   print('REEF_WHALE_CROSS_API',json.dumps({'key':k,'format':f,'controls':mtc['strictControlsPass'],'baseDiff':diff['baseA'],'markerDiff':diff['markerOnly']},sort_keys=True))
 result={'actualWebGL':True,'actualAppleMetal':True,'actualOffscreen':True,'physicalDevice':False,'actualStageRenderAuthority':False,
         'currentDraftLocalDrawControlsQualified':ctrl,'strictSameFormatAllColorAlphaDepthExact':strict,'exactSourceInstanceWords':sourceExact,
         'sourceOnlyZeroRoundoffWords':zeroRoundoff,'actualSourceViewProjectionExact':True,'actualFullWorldSortQualificationPending':True,
         'originalWebLDRvsNativeSRGBFormatMismatchIsSeparate':True,'productQualified':False,
         'diagnosticQualifiedForFurtherIntegration':strict and ctrl,'evidence':evidence}
 (metal/'comparison.json').write_text(json.dumps(result,sort_keys=True,indent=2)+'\n')
 print('REEF_WHALE_CROSS_API_GATE',json.dumps({k:v for k,v in result.items() if k!='evidence'},sort_keys=True))
 if not result['diagnosticQualifiedForFurtherIntegration']:raise SystemExit(2)
def selftest():
 z=words(struct.pack('<3I',ONE,ONE,NEAR));Z=words(struct.pack('<3I',ONE,NEAR,NEAR+1))
 c=words(struct.pack('<3I',0xff000000,0x01000000,0x12131415));C=words(struct.pack('<3I',0xfe000001,0x01000000,0x12131515))
 d=compare(c,z,C,Z)
 assert d['colorWordDiff']==2 and d['alphaWordDiff']==1 and d['depthWordDiff']==2 and d['depthCoverageDiff']==1 and d['colorChangedBothDepthClear']==1 and d['colorChangedBothDepthOccupied']==1 and d['maxDepthULPWithinBothOccupied']==1
 print('REEF_WHALE_STRICT_COMPARATOR_NEGATIVE_SELFTEST_PASS')
if __name__=='__main__':
 if sys.argv[1:]==['--selftest']:selftest()
 else:main()
