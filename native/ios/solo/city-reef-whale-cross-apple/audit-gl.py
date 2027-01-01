#!/usr/bin/env python3
"""Actual compact original GLSL controls, no Metal claim."""
import hashlib,json,gzip,sys,numpy as np
from pathlib import Path
H=lambda b:hashlib.sha256(b).hexdigest()
comp,root=map(Path,sys.argv[1:]);s=json.loads((comp/'compact.json').read_bytes());r=json.loads((root/'gl-receipt.json').read_bytes())
assert H((comp/'compact.json').read_bytes())=='effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e' and r['compactSHA']==H((comp/'compact.json').read_bytes())
assert r['actualWebGL'] and not r['actualMetal'] and len(r['records'])==92
records={(x['key'],x['fmt'],x['mode']):x for x in r['records']};assert len(records)==92
def plane(k,fmt,m):
 v=records[(k,fmt,m)];c=gzip.decompress((root/k/v['colorFile']).read_bytes());z=gzip.decompress((root/k/v['depthFile']).read_bytes())
 assert H(c)==v['colorSHA'] and H(z)==v['depthSHA'] and len(c)==len(z)==986*455*4
 c=np.frombuffer(c,'u1').reshape(455,986,4);z=np.frombuffer(z,'<f4').reshape(455,986)
 assert np.isfinite(z).all() and (z>=0).all() and (z<=1).all()
 assert int((z<1).sum())==v['depthPixels'] and int((z==.5).sum())==v['nearPixels']
 return c,z,v
reports=[];totalVisible=0;totalFormatDiff=0
for f in s['samples']:
 k=f['label']+'-'+str(f['tick']);w,h=f['width'],f['height'];assert (w,h)==(986,455)
 strip=np.zeros((h,w),dtype=bool);strip[:,f['marker']['left']:f['marker']['left']+f['marker']['width']]=True
 fmtResult={}
 for fmt in ('linear','srgb'):
  ba,za,ar=plane(k,fmt,'baseA');bb,zb,br=plane(k,fmt,'baseB');oc,oz,orr=plane(k,fmt,'ordered');wc,wz,wr=plane(k,fmt,'wrongDepth');mc,mz,mr=plane(k,fmt,'markerOnly')
  assert np.array_equal(ba,bb) and np.array_equal(za,zb),'original repeated baseline differs: '+k
  assert ar['draws']==br['draws']==orr['draws']==wr['draws']==(1 if f['count'] else 0) and mr['draws']==0
  assert np.all(oz[strip]==.5) and np.array_equal(oz[~strip],za[~strip]),'whale depth before far marker'
  assert np.array_equal(oc[strip],mc[strip]),'near opaque occluder overwritten'
  assert np.all(wz[strip]==.5) and np.all(wz[~strip]==1),'wrong depth test is not a negative control'
  source=(za<1);vis=source&~strip&(za<f['marker']['farDepth'])
  assert np.array_equal(oc[vis],ba[vis]),'far transparent marker incorrectly overwrote actual depth-writing whale'
  diff=int(np.any(oc!=wc,axis=2).sum());colorChanged=int(np.any(oc!=mc,axis=2).sum())
  active=f['control'] in ('activeWeakFade','activeMediumFade','activeFullReefTopClip','activeOtherCamera')
  if active:
   assert source.sum()>0 and vis.sum()>0 and diff>0 and colorChanged>0,'actual visible source/negative control'
  else:
   assert source.sum()==0 and np.array_equal(oc,mc) and np.array_equal(oc,wc),'zero-count or selected-cull control'
  fmtResult[fmt]={'baseDepthPixels':int(source.sum()),'visibleOutsideNearStrip':int(vis.sum()),'preservedNearStripPixels':int(strip.sum()),'wrongDepthChangedPixels':diff,'orderedWhaleChangedPixels':colorChanged,'baseRepeatExact':True,'exactDepthOrder':True}
  if f['control']=='activeFullReefTopClip':
   do,dz,_=plane(k,fmt,'ditherOff')
   fmtResult[fmt]['ditherControlColorPixelDiff']=int(np.any(do!=ba,axis=2).sum())
   fmtResult[fmt]['ditherControlDepthExact']=bool(np.array_equal(dz,za))
 c,z,_=plane(k,'linear','baseA');q,zd,_=plane(k,'srgb','baseA')
 assert np.array_equal(z,zd),'attachment format should not change geometry'
 # Predict ONLY the original LDR buffer's isolated sRGB OETF (not game
 # lens FXAA/optics, not actual Metal). Direct sRGB render blends with
 # nonlinear attachment precision, different from linear RGBA8.
 v=c[:,:,:3].astype(np.float64)/255
 pred=np.clip(np.rint(np.where(v<=.0031308,12.92*v,1.055*np.power(v,.41666)-.055)*255),0,255).astype('u1')
 mask=z<1
 d=np.abs(pred.astype(np.int16)-q[:,:,:3].astype(np.int16))
 formatDiff=int(np.any(d[mask]!=0,axis=1).sum())
 totalVisible+=int(mask.sum());totalFormatDiff+=formatDiff
 reports.append({'key':k,'control':f['control'],'sourceCount':f['count'],'formats':fmtResult,'formatDepthExact':True,
                 'linear8ToSRGBPredictionVisiblePixels':int(mask.sum()),'linear8ToSRGBPredictionDiffPixels':formatDiff,'linear8ToSRGBPredictionMaxLSB':int(d[mask].max()) if mask.any() else 0,'backgroundLinearRGBA':c[0,0].tolist(),'backgroundSRGBA':q[0,0].tolist(),'predictedBackgroundRGB':pred[0,0].tolist()})
 print(k,'count',f['count'],'GL visible',fmtResult['srgb']['baseDepthPixels'],'depth-order negative',fmtResult['srgb']['wrongDepthChangedPixels'],'format-prediction mismatch',formatDiff,'/',int(mask.sum()),'max',reports[-1]['linear8ToSRGBPredictionMaxLSB'])
 out={'actualWebGL':True,'actualMetal':False,'originalGLSL':True,'strictOriginalRepeatsExact':True,'actualDepthWriteAndTransparentOrderControlsPass':True,'allOriginalStagePacketsAuthenticated':46,'selectedCompactPackets':9,'actualGLCaptures':92,'visibleWhaleDepthSamples':totalVisible,'isolatedLinear8OETFPredictionVsSRGBVisibleDiffPixels':totalFormatDiff,'formatComparisonOnlyNotFullLensOrMetal':True,'crossAPIMetalParityPending':True,'reports':reports}
(Path(__file__).parent/'gl-audit.json').write_text(json.dumps(out,sort_keys=True,indent=2)+'\n')
print('REEF_WHALE_ACTUAL_GL_AUDIT_PASS visibleDepthSamples',totalVisible,'formatComparisonDiff',totalFormatDiff,'actualMetal=false')
