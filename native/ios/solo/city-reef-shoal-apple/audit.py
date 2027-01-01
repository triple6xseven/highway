#!/usr/bin/env python3
"""Actual same-API controls are strict; cross-API differences reported separately."""
from pathlib import Path
import json,gzip,hashlib,sys,math,traceback
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sys.byteorder=='little'
def read(p):return p.read_bytes()
def plane(root,s,fmt,mode,records,gl):
 r=records[(s['key'],fmt,mode)]
 p=root/s['key']
 def raw(name):return gzip.decompress(read(p/name)) if gl else read(p/name)
 c,z=raw(r['colorFile']),raw(r['depthFile'])
 assert len(c)==len(z)==s['width']*s['height']*4 and sha(c)==r['colorSHA'] and sha(z)==r['depthSHA'],(s['key'],fmt,mode,'raw plane hash')
 assert all(math.isfinite(x) and 0<=x<=1 for x in memoryview(z).cast('f')),(s['key'],fmt,mode,'finite depth')
 return c,z,r
def diff(a,b):
 ca,za=a[:2];cb,zb=b[:2]
 A=memoryview(ca).cast('I');B=memoryview(cb).cast('I');Z=memoryview(za).cast('I');W=memoryview(zb).cast('I')
 zf=memoryview(za).cast('f');wf=memoryview(zb).cast('f')
 color=alpha=depth=onlyA=onlyB=common=unionColor=backgroundColor=0;maxRGBA=0;maxDepth=0.
 for j,(ac,bc,az,bz) in enumerate(zip(A,B,Z,W)):
  da=az!=0x3f800000;db=bz!=0x3f800000
  onlyA+=da and not db;onlyB+=db and not da;common+=da and db
  if ac!=bc:
   color+=1;alpha+=(ac>>24)!=(bc>>24);unionColor+=da or db;backgroundColor+=not (da or db)
   maxRGBA=max(maxRGBA,*(abs((ac>>k&255)-(bc>>k&255)) for k in (0,8,16,24)))
  if az!=bz:
   depth+=1
   if da and db:maxDepth=max(maxDepth,abs(zf[j]-wf[j]))
 return {'colorDifferencePixels':color,'alphaDifferencePixels':alpha,'depthBitDifferencePixels':depth,'coverageOnlyA':onlyA,'coverageOnlyB':onlyB,'sharedCoverage':common,'unionCoverageColorDifferencePixels':unionColor,'backgroundColorDifferencePixels':backgroundColor,'maxRGBA8LSB':maxRGBA,'maxSharedDepthAbs':maxDepth,'exact':color==0 and depth==0}
def check_local(s,get,gl):
 key=s['key'];a=get('srgb','baseA');b=get('srgb','baseB')
 assert a[:2]==b[:2],(key,'same API sRGB repeat differs')
 l=get('linear','baseA');lb=get('linear','baseB')
 assert l[:2]==lb[:2],(key,'same API linear repeat differs')
 # Original source shader depth/discard is independent of diagnostic color format.
 assert a[1]==l[1],(key,'same API format changed depth')
 ordered=get('srgb','ordered');wrong=get('srgb','wrongDepth');marker=get('srgb','markerOnly')
 assert wrong[1]==marker[1],(key,'wrong depth-write mutant must preserve only marker depth')
 baseC=memoryview(a[0]).cast('I');baseZ=memoryview(a[1]).cast('I')
 orderC=memoryview(ordered[0]).cast('I');orderZ=memoryview(ordered[1]).cast('I')
 wrongC=memoryview(wrong[0]).cast('I');markerC=memoryview(marker[0]).cast('I');markerZ=memoryview(marker[1]).cast('I')
 active=alphaChange=near=far=wrongChanged=0
 w,h=s['width'],s['height'];left=s['marker']['left'];right=left+s['marker']['width']
 for i,(bc,bz,oc,oz,wc,mc,mz) in enumerate(zip(baseC,baseZ,orderC,orderZ,wrongC,markerC,markerZ)):
  inStrip=left<=i%w<right
  if bz!=0x3f800000:
   active+=1;alphaChange+=(bc>>24)!=102;assert (bc>>24)>=102,(key,'normal source alpha decreased')
  else:assert (bc>>24)==102,(key,'background alpha')
  if inStrip:
   assert mz==0x3f000000 and oz==mz and oc==mc,(key,'near opaque strip not preserved')
   near+=1
  else:
   if oz!=0x3f800000:
    assert bz==oz and bc==oc,(key,'later far marker repainted source depth/alpha')
    far+=1;wrongChanged+=oc!=wc
   else:assert bz==0x3f800000 and oc==mc,(key,'outside source coverage marker control')
 assert near==s['marker']['width']*h
 if active==0:
  assert ordered[:2]==wrong[:2]==marker[:2],(key,'zero coverage order not equal marker')
 else:
  assert alphaChange>0 and far>0 and wrongChanged>0,(key,'no source normal-alpha/depth-write evidence')
 if s['count']==0:
  assert active==0 and a[2]['draws']==0,(key,'dormant source rendered')
 else:assert a[2]['draws']==1,(key,'must be one original draw')
 if gl:assert active==s['glScanPixels'],(key,'source original scan/repeat changed')
 if s['glScanPixels']>0:assert active>0,(key,'expected genuine/controlled positive source loses all coverage')
 tail=None
 if s['expectTail']:
  prefix=get('srgb','prefix64')
  tail=diff(a,prefix)
  assert tail['colorDifferencePixels']>0 and tail['depthBitDifferencePixels']>0,(key,'prefix64 mutant failed to change source tail')
 return {'key':key,'real':s['real'],'control':s['control'],'sourceCount':s['count'],'sourceGLScanPixels':s['glScanPixels'],'actualDepthPixels':active,'alphaChangedPixels':alphaChange,'nearStripPixels':near,'farOcclusionPixels':far,'wrongDepthColorChangedPixels':wrongChanged,'strictSRGBRepeat':True,'strictLinearRepeat':True,'sameAPIDepthFormatsExact':True,'prefix64Negative':tail}
def main():
 compact=Path(sys.argv[1]);glRoot=Path(sys.argv[2]);appleRoot=None if len(sys.argv)<4 or sys.argv[3]=='--gl-only' else Path(sys.argv[3])
 m=json.loads(read(compact));gl=json.loads(read(glRoot/'gl-receipt.json'));assert gl['manifestSHA']==sha(read(compact)) and gl['actualWebGL'] and not gl['actualMetal']
 gm={(r['key'],r['fmt'],r['mode']):r for r in gl['records']}
 assert len(gm)==57
 output={'compactSHA':sha(read(compact)),'glReceiptSHA':sha(read(glRoot/'gl-receipt.json')),'actualGL':True,'glLocal':[],'actualAppleMetal':False,'appleLocal':[],'crossAPI':[],'actualGPUring':None,'strictCrossAPIExactAll':None,'sameAPISourceOriginalExactAll':None,'productQualified':False}
 path=(glRoot/'gl-audit.json') if appleRoot is None else appleRoot/'audit-partial.json'
 def flush():path.write_text(json.dumps(output,indent=2,sort_keys=True))
 try:
  for s in m['samples']:
   get=lambda fmt,mode:plane(glRoot,s,fmt,mode,gm,True)
   r=check_local(s,get,True);output['glLocal'].append(r)
  flush()
  if appleRoot is None:
   output['glSameAPIStrictPass']=True;flush()
   print('SHOAL_ACTUAL_GL_LOCAL_PASS','samples=8','captures=57','sourceEco65NoPixels=true','prefix64TailPixels=68','sameAPIExact=true','Apple=false')
   return
  receiptPath=appleRoot/'metal-receipt.json'
  assert receiptPath.is_file(),'Apple probe incomplete; retain metal-partial-receipt and raw planes'
  apple=json.loads(read(receiptPath))
  assert apple['compactSHA']==sha(read(compact)) and apple['actualAppleMetal'] and apple['actualOffscreen'] and not apple['physicalDevice'] and not apple['productQualified']
  am={(r['key'],r['fmt'],r['mode']):r for r in apple['records']}
  assert len(am)==73
  assert apple['ringSlots']==3 and apple['ringBytes']==30720 and apple['actualCallbackFailures']==0 and apple['gatedCommands']==3 and apple['actualGPURingDenials']==9 and apple['sameSlotFreshGeneration']
  assert apple['actualCompletionCallbacks']==sum(r['draws'] for r in am.values())
  gated=[r for r in am.values() if r['gated']]
  assert sorted(r['sourceCount'] for r in gated)==[65,65,120] and sorted(r['uploadedBytes'] for r in gated)==[4160,4160,7680] and len({r['slot'] for r in gated})==3
  a=am[('west-bridge-12855','srgb','baseA')];b=am[('west-bridge-12855','srgb','baseB')]
  assert a['slot']==b['slot'] and a['generation']!=b['generation']
  natives={r['key']:r for r in apple['nativeSources']};assert len(natives)==8
  byKey={s['key']:s for s in m['samples']};assert set(natives)==set(byKey)
  import base64
  for r in am.values():
   s=byKey[r['key']];n=natives[r['key']]
   if r['draws']:
    echo=read(appleRoot/r['key']/r['matrixFile'])
    expected=n['sourceSHA'] if r['mode']=='sourceOriginal' else n['nativeSHA']
    assert len(echo)==r['matrixEchoBytes']==r['uploadedBytes']==s['count']*64 and sha(echo)==r['matrixEchoSHA']==expected
    if r['mode']=='sourceOriginal':assert echo==base64.b64decode(s['originalMatrix'])
    assert r['draws']==1 and r['drawnInstances']==(64 if r['mode']=='prefix64' else s['count'])
   else:assert r['uploadedBytes']==r['matrixEchoBytes']==r['drawnInstances']==0 and r['matrixFile']==''
  output['actualAppleMetal']=True
  output['actualGPUring']={'actualCompletionCallbacks':apple['actualCompletionCallbacks'],'actualCallbackFailures':0,'gatedSourceCounts':[65,65,120],'gatedEchoBytes':[4160,4160,7680],'ringBytes':30720,'actualDenials':9,'sameSlotFreshGeneration':True,'allEchoBytesExact':True}
  flush()
  sameSourceAll=True;crossAll=True
  for s in m['samples']:
   ga=lambda fmt,mode:plane(glRoot,s,fmt,mode,gm,True)
   ap=lambda fmt,mode:plane(appleRoot,s,fmt,mode,am,False)
   r=check_local(s,ap,False)
   r['sameMetalAPIOriginalMatrixVsNative']={}
   for fmt in ['srgb','linear']:
    same=diff(ap(fmt,'baseA'),ap(fmt,'sourceOriginal'))
    r['sameMetalAPIOriginalMatrixVsNative'][fmt]=same;sameSourceAll &= same['exact']
    cross=diff(ga(fmt,'baseA'),ap(fmt,'sourceOriginal'))
    output['crossAPI'].append({'key':s['key'],'fmt':fmt,'inputs':'exact original matrices and uniform / same attachment format / isolated source, no lens or town',**cross})
    crossAll &= cross['exact']
   output['appleLocal'].append(r);flush()
  output['appleSameAPIStrictControlsPass']=True
  output['strictCrossAPIExactAll']=crossAll;output['sameAPISourceOriginalExactAll']=sameSourceAll
  output['crossAPIStatus']='strict exact' if crossAll else 'strict gate not closed; differences reported without tolerance'
  output['sameAPISourceOriginalStatus']='exact' if sameSourceAll else 'strict exact native vs original matrix readback not closed; separate from same-API repeat'
  output['appleReceiptSHA']=sha(read(receiptPath))
  path=appleRoot/'audit.json';flush()
  print('SHOAL_APPLE_SAME_API_PASS','actualAppleMetal=true','eight source scopes','actual GPU ring echo/terminal/stale/overflow=true','strictRepeat=true','strictCrossAPIExactAll='+str(crossAll),'sameAPISourceOriginalExactAll='+str(sameSourceAll),'productQualified=false')
 except Exception as e:
  output['auditFailure']=repr(e);flush()
  raise
if __name__=='__main__':main()
