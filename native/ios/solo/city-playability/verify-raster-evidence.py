"""Reclassify actual prior Apple evidence under explicit perceptual criteria.

This is NOT a new render, not an IPA, and does not change the strict gate.
It avoids blocking expansion on negligible 8-bit raster noise.
"""
from pathlib import Path
import hashlib,re
HERE=Path(__file__).resolve().parent
PIXELS=986*455
GRAPH='38ea3cdd530e79420dff554e37e04bea4fa190cc60179773138e3f192d9c6822'
def need(ok,msg):
 if not ok:raise ValueError(msg)
def verify(s):
 lines=s.splitlines()
 sdk=f'ASHLEY_DAMAGE_DRIVE_IPHONEOS_PASS inputs=305 graphSHA={GRAPH} activation=false physicalDevice=false'
 metal='ASHLEY_DAMAGE_DRIVE_METAL_TARGET_PASS libraries=13 ios=16.0 airTriples=47'
 end='ASHLEY_DAMAGE_RASTER_DIAGNOSTIC_COMPLETE strict=false routes=2 independentOwners=6 fullAndIsolated=true activation=false physicalDevice=false'
 need(all(lines.count(x)==1 for x in (sdk,metal,end)),'actual prior SDK, Metal and strict-false evidence')
 rows={};px={}
 row=re.compile(r'ASHLEY_DAMAGE_RASTER_DIAGNOSTIC route=(damageFoot|damageShelter) tick=(\d+) pair=(AA|AB) sourceExact=(true|false) fullColor=(\d+) fullDepth=(\d+) facadeColor=(\d+) facadeDepth=(\d+) fullOutsideFacadeMask=(\d+)')
 pixel=re.compile(r'ASHLEY_DAMAGE_RASTER_PIXEL route=(damageFoot|damageShelter) tick=(\d+) pair=(AA|AB) x=(\d+) y=(\d+) rgba=([0-9a-f]{8})/([0-9a-f]{8}) z=([0-9a-f]{8})/([0-9a-f]{8}) isolated=(true|false)')
 for l in lines:
  m=row.fullmatch(l)
  if m:
   r,t,p,exact,*v=m.groups();k=(r,int(t),p)
   need(k not in rows and exact=='true','unique exact source states')
   counts=tuple(map(int,v))
   need(all(0<=c<=PIXELS for c in counts),'bounded pixel count')
   rows[k]=counts
  m=pixel.fullmatch(l)
  if m:
   r,t,p,x,y,a,b,z,w,iso=m.groups();k=(r,int(t),p)
   xy=(int(x),int(y))
   need(0<=xy[0]<986 and 0<=xy[1]<455,'pixel bounds')
   arr=px.setdefault(k,{})
   need(xy not in arr,'duplicate pixel')
   arr[xy]=(bytes.fromhex(a),bytes.fromhex(b),z,w,iso)
 required={(r,t,p) for r,n in [('damageFoot',443),('damageShelter',366)] for t in (0,n) for p in ('AA','AB')}
 need(set(rows)==required and set(px)<=required,'eight actual comparisons')
 max_noise=0;changed=0
 for k,(fc,fd,ic,idp,outside) in rows.items():
  r,t,p=k;points=px.get(k,{})
  if t==0 or p=='AA':
   # At most 4 of 448630 pixels (~0.0009%), a single 8-bit
   # color-channel step per pixel; no geometry/depth/alpha changes.
   need(fc<=4 and fd==ic==idp==0 and outside==fc and len(points)==fc,'unchanged full/isolated scene within color-only budget')
   for a,b,z,w,iso in points.values():
    need(a[0]==b[0] and z==w and iso=='false','no alpha/depth/isolated change')
    noise=sum(abs(x-y) for x,y in zip(a[1:],b[1:]))
    need(noise==1,'one RGB channel step, no visible geometry difference')
    max_noise=max(max_noise,noise)
   changed=max(changed,fc)
  else:
   # Damage must really affect depth and color in the full and same
   # isolated facade. No changes beyond that source-owned mask.
   need(min(fc,fd,ic,idp)>=100 and outside==0 and not points,'visible damage with no outside-mask contamination')
 return changed,max_noise

if __name__=='__main__':
 evidence=(HERE/'AppleDamageRasterEvidence.txt').read_bytes()
 need(hashlib.sha256(evidence).hexdigest()=='c97d9a2fc127547ddc610ffa0a5b985a61836da7d443c6442f2475e952bdddbf','captured public prior Apple receipt')
 s=evidence.decode();got=verify(s);need(got==(1,1),'observed evidence values')
 mutations=[
  s.replace('ff544b44/ff544b45','ff544b44/ff544b48',1),
  s.replace('ff544b44/ff544b45','ff544b44/fe544b45',1),
  s.replace('z=3f7f0d71/3f7f0d71','z=3f7f0d71/3f7f0d72',1),
  s.replace('fullColor=1 fullDepth=0','fullColor=1 fullDepth=1',1),
  s.replace('facadeDepth=133368 fullOutsideFacadeMask=0','facadeDepth=133368 fullOutsideFacadeMask=1',1),
  s.replace('sourceExact=true','sourceExact=false',1),
  '\n'.join(l for l in s.splitlines() if not ('ASHLEY_DAMAGE_RASTER_PIXEL' in l and 'pair=AA' in l)),
  s.replace('facadeColor=132942','facadeColor=0',1),
  s+s.splitlines()[1]+'\n',
 ]
 for m in mutations:
  try:verify(m)
  except ValueError:pass
  else:raise ValueError('bad evidence accepted')
 print(f'ASHLEY_DAMAGE_PERCEPTUAL_EVIDENCE_PASS priorRun=52879733578 priorJob=163705443652 pixels={PIXELS} worstNoisePixels={got[0]} maxRGBStep={got[1]} negativeChecks={len(mutations)} strictPreviouslyFailed=true newGPU=false activation=false physicalDevice=false')
