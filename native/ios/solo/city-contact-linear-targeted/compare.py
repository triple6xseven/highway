"""Strict targeted actual BGRA/depth comparison. No tolerance, no product qualification.
Masks are exactly attributable observed sample coordinates (RLE row-major indices).
Direct emitter evidence is only where both independent terrain sentinels survive
and actual depth unprojects to the local receiver. Diagnostic facade tags are
labels, never a parity waiver or definitive attribution to a primitive.
"""
from pathlib import Path
import hashlib,struct,json,math,sys
HERE=Path(__file__).resolve().parent
A=['A1','A2','A3'];O=['O1','O2','O3'];E=['E1','E2','E3'];LIT=A+O+E
EM=['DA'+s for s in ['M','1','2','3']]+['DE'+s for s in ['M','1','2','3']]
MODES=LIT+EM+['F1','F2'];W,H=986,455
TICKS=[0,720,1908,3960,5873]
GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
ARCHIVE='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
def require(v,msg):
 if not v:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def invert(cols):
 require(len(cols)==16 and all(math.isfinite(v) for v in cols),'real finite clip matrix')
 m=[[cols[c*4+r] for c in range(4)]+[float(r==c) for c in range(4)] for r in range(4)]
 for i in range(4):
  row=max(range(i,4),key=lambda j:abs(m[j][i]));require(abs(m[row][i])>1e-14,'invertible clip matrix')
  m[i],m[row]=m[row],m[i];q=m[i][i];m[i]=[x/q for x in m[i]]
  for j in range(4):
   if i!=j:q=m[j][i];m[j]=[x-q*y for x,y in zip(m[j],m[i])]
 return [r[4:] for r in m]
def receiver(record,depth,w=W,h=H):
 x,z,y,opacity,rx,rz,gx,gz=record['contact'];require(all(math.isfinite(v) for v in record['contact']) and 0<=opacity<=.431,'real uniform')
 if record['airborne'] or not record['terrainSupport']:require(opacity==0,'nonterrain/airborne receiver disabled')
 if opacity==0:return lambda i:False
 m=invert(record['clip'])
 def test(i):
  d=struct.unpack_from('<f',depth,i*4)[0]
  if not 0<=d<1:return False
  v=[2*(i%w+.5)/w-1,1-2*(i//w+.5)/h,2*d-1,1];q=[sum(a*b for a,b in zip(row,v)) for row in m]
  if abs(q[3])<1e-14:return False
  wx,wy,wz=(c/q[3] for c in q[:3]);dx,dz=wx-x,wz-z
  # Same previous conservatively reconstructed geometric envelope; this
  # does not relax any RGB/depth error bound or waive a color mismatch.
  return dx*dx+dz*dz<=3.55**2 and abs(wy-(y+dx*gx+dz*gz))<=.50
 return test
def rgb(n):return ((n>>16)&255,(n>>8)&255,n&255)
def marker(a,e):
 ra,ga,ba=rgb(a);re,ge,be=rgb(e)
 return (ga,ge) if (ra,ba,a>>24)==(41,201,255) and (re,be,e>>24)==(173,219,255) else None
def payload(word):
 # Marker shader puts low bytes into R,G,B, high byte into alpha. No
 # approximate float equality: decode exact original 32-bit pattern.
 r,g,b=rgb(word);bits=r|(g<<8)|(b<<16)|((word>>24)<<24)
 return bits,struct.unpack('<f',struct.pack('<I',bits))[0]
def facade(a,b):
 r,g,bl=rgb(a)
 return g if a==b and (r,bl,a>>24)==(169,231,255) and 0<=g<=13 else None
def rle(indices):
 result=[]
 for i in indices:
  if result and result[-1][0]+result[-1][1]==i:result[-1][1]+=1
  else:result.append([i,1])
 return result
def compare(root):
 require(sys.byteorder=='little','actual native little-endian BGRA readback')
 ids=json.loads((root/'identities.json').read_text());require(ids['baseGraph']==GRAPH and ids['archiveSHA']==ARCHIVE and ids['candidateTerrainSHA']=='996093d2f2b0526b7c1871c79ad295884181aa1b737270c18839dccd10848a6f' and len(ids['macLibrarySHA'])==17 and ids['candidateIOS16AIR']>0,'exact original product/candidate/actual Apple libraries')
 require(ids['sourceResourcePlan']=='726353cfa74df979985c38ddce3e61a4d08930ca19f3d8908ec82b28536406c7' and ids['originalShaderPlan']=='389439274c395b4da4274365e47968bf7e23397c6dc5461efe8a1ad3c92b981c' and ids['privateOwnerSHA']=='41cb835270541a0b9f8c6119af17b755d63727cfb58c355345757fddd744dc10' and ids['probeSHA']=='7572f041d8ea41ceb950fd999e71a1e79e2c304c7c2c181c5ad82b685cbf0215','exact known graph asset plans and private test owner')
 require(ids['extraShaderSHA']=={'TerrainContactLinear':'996093d2f2b0526b7c1871c79ad295884181aa1b737270c18839dccd10848a6f','TerrainEmissionOriginal':'c1838594a32062e243bc2cdfc1db7978bafce7889646152b7fb4e0ec75f6fc31','TerrainEmissionLinear':'b4d93534d2994dce147da8544bdb50182cff791aaf1703ae84f34cc9701ec079','BuildingsTagOriginal':'6283f66dfb48eba0b71ccd3c02b4020923132efc108e6d0a8c5e273397fd3e2f'},'exact diagnostic shader sources')
 priorRaw=(HERE/'prior-source.json').read_bytes();require(sha(priorRaw)=='c0458b4fa05a787a6a367e89a247ebd28d1706e129df8c189a87d0934988a497','prior verified Apple source receipts')
 old=json.loads(priorRaw)
 path=root/'frames';r=json.loads((path/'receipt.json').read_text());require((r['width'],r['height'],r['scope'],r['ticks'],r['draws'])==(W,H,41,5873,95) and r['actualOffscreen'] and not r['actualPresented'] and not r['physicalDevice'] and r['maxPoseResidual']<=1e-5 and r['peakTiles']<=4,'exact actual physical replay')
 require([f['tick'] for f in r['frames']]==TICKS,'exact selected ticks')
 results=[];masks={};strict=True;emissionStrict=True;totalEffect=0
 for f in r['frames']:
  t=f['tick'];prior=old[str(t)];directory=path/str(t);captures=f['captures'];ref=captures['A1'];require(set(captures)==set(MODES) and f['owner']==prior['owner'],'capture set/source owner')
  raw={m:(directory/(m+'.bgra')).read_bytes() for m in MODES};depth=(directory/'A1.depth').read_bytes();require(len(depth)==W*H*4 and sha(depth)==ref['depthSHA'],'actual retained depth')
  for m in MODES:
   v=captures[m];require(len(raw[m])==W*H*4 and sha(raw[m])==v['colorSHA'] and sha(raw[m][3::4])==v['alphaSHA'],'true readback bytes')
   require(v['depthSHA']==ref['depthSHA'] and v['draws']==ref['draws'] and v['occupiedDepth']==ref['occupiedDepth'],'exact depth, geometry and draw counts')
   if m in LIT:require(v['alphaSHA']==ref['alphaSHA'],'actual lit alpha unchanged')
   require(v['cpuMS']>0 and v['gpuMS']>0 and math.isfinite(v['gpuMS']),'actual GPU timing samples')
   target= m in O+E+EM; enabled=m in E+EM;diag=-1 if m not in EM else 0 if m.endswith('M') else int(m[-1])
   require(v['contactBound']==target and v['contactEnabled']==enabled and v['diagnosticMode']==diag,'exact test-switch binding')
  words={m:memoryview(raw[m]).cast('I') for m in MODES};local=receiver(f,depth)
  names=['AA','offMismatch','offNovel','enabledRepeat','outsideChange','outsideNovel','outsideKnownFacade4or5','outsideOtherFacade','outsideUnattributed','localEffect','localBright','localUnstable','directTerrainLocal','localEffectUnattributed','emissionChanged','emissionInvalid','markerVisibilityMismatch','emissivePositive','directLocalNoEffect']
  found={n:[] for n in names};examples=[];nondet=[];emissionSamples=0
  def flag(n,i):found[n].append(i)
  for i in range(W*H):
   # Independent marker only where shadow can contribute, and no global
   # scan of unprojected depth needed for identical pixels.
   ma=words['DAM'][i];me=words['DEM'][i];mk=marker(ma,me)
   ar=tuple(words[m][i] for m in A);oo=tuple(words[m][i] for m in O);ee=tuple(words[m][i] for m in E);base=ar[0]
   aa=len(set(ar))!=1;off=any(v!=base for v in oo);er=len(set(ee))!=1;change=any(v!=base for v in ee)
   if not (aa or off or er or change or (mk and min(mk)<255)):continue
   loc=local(i);direct=loc and mk is not None and min(mk)<255
   if aa:flag('AA',i)
   if off:flag('offMismatch',i)
   if len(set(oo)-set(ar)):flag('offNovel',i)
   if er:flag('enabledRepeat',i)
   if not loc and (aa or off or er or change):
    flag('outsideChange',i)
    if set(ee)-set(ar):flag('outsideNovel',i)
    k=facade(words['F1'][i],words['F2'][i])
    flag('outsideKnownFacade4or5' if k in (4,5) else 'outsideOtherFacade' if k is not None else 'outsideUnattributed',i)
    # Full exact mask retained, representative coordinate/values for audit.
    if len(nondet)<32:nondet.append({'pixel':[i%W,i//W],'facadeTagKind':k,'A':[hex(v) for v in ar],'O':[hex(v) for v in oo],'E':[hex(v) for v in ee]})
   if loc and change:
    if aa or off:flag('localUnstable',i)
    else:
     flag('localEffect',i)
     if any(any(n>o for n,o in zip(rgb(v),rgb(base))) for v in ee):flag('localBright',i)
     if not direct:flag('localEffectUnattributed',i)
   if direct:
    flag('directTerrainLocal',i)
    if not change:flag('directLocalNoEffect',i)
    if mk[0]!=mk[1]:flag('markerVisibilityMismatch',i)
    xa=[payload(words['DA'+str(k)][i]) for k in (1,2,3)];xe=[payload(words['DE'+str(k)][i]) for k in (1,2,3)]
    if not all(math.isfinite(v) and abs(v)<=128 for _,v in xa+xe):flag('emissionInvalid',i)
    else:
     emissionSamples+=1
     if any(v!=w for (v,_),(w,__) in zip(xa,xe)):flag('emissionChanged',i)
     if any(v>0 for _,v in xa):flag('emissivePositive',i)
     if len(examples)<8 and change:examples.append({'pixel':[i%W,i//W],'A':rgb(base),'E':rgb(ee[0]),'receiverVisibilityBytes':mk,'rawAuthoredEmitterRGB_A':[v for _,v in xa],'rawAuthoredEmitterRGB_E':[v for _,v in xe]})
  counts={n:len(v) for n,v in found.items()};masks[str(t)]={n:rle(v) for n,v in found.items()}
  sourceMatch={k:f[k]==prior[k] for k in ('owner','materialSHA','cameraSHA','terrainSHA','facadeSHA','trafficSHA','parkedSHA','dynamicSHA','window')}
  sourceMatch.update(depthSHA=ref['depthSHA']==prior['depthSHA'],draws=ref['draws']==prior['draws'])
  point=None
  if 'previousBrightPixel' in prior:
   x,y=prior['previousBrightPixel'];i=y*W+x;mk=marker(words['DAM'][i],words['DEM'][i]);xa=[payload(words['DA'+str(k)][i]) for k in (1,2,3)];xe=[payload(words['DE'+str(k)][i]) for k in (1,2,3)]
   point={'pixel':[x,y],'previousOriginalRGB':prior['previousOriginalRGB'],'previousWholeColorShadowRGB':prior['previousWholeColorShadowRGB'],'currentOriginalRGB':rgb(words['A1'][i]),'currentLinearRGB':rgb(words['E1'][i]),'currentSameDepthCameraMaterial':all(sourceMatch[k] for k in ('depthSHA','cameraSHA','materialSHA')),'directTerrainReceiver':bool(mk and local(i) and min(mk)<255),'rawAuthoredEmitterRGB_A':[v if math.isfinite(v) else None for _,v in xa],'rawAuthoredEmitterRGB_E':[v if math.isfinite(v) else None for _,v in xe],'rawEmitterRGBExact':bool(mk and local(i) and min(mk)<255) and [v for v,_ in xa]==[v for v,_ in xe]}
  good=not any(counts[k] for k in ('AA','offMismatch','enabledRepeat','outsideChange','localBright','localUnstable'))
  emissionGood=counts['emissivePositive']>0 and counts['localEffect']>0 and not any(counts[k] for k in ('markerVisibilityMismatch','emissionChanged','emissionInvalid'))
  strict &=good;emissionStrict &=emissionGood;totalEffect+=counts['localEffect']
  results.append({'tick':t,'owner':f['owner'],'counts':counts,'strictLit':good,'exactSampledEmitterTerms':emissionGood,'sourceMatchPrior':sourceMatch,'priorBrightPoint':point,'localExamples':examples,'outsideExamples':nondet,'directEmitterSamples':emissionSamples})
 verdict={'targetedStrictLitPass':bool(strict and totalEffect>0),'targetedExactEmitterTermEvidence':bool(emissionStrict),'targetedLocalEffectPixels':totalEffect,'qualified':False,'productQualified':False,'actualOffscreen':True,'actualPresented':False,'physicalDevice':False,'noPerformanceClaim':True,'markerAttributionIsDiagnosticOnly':True,'allOriginalEmissiveExpressionsBytePreserved':True,'frames':results}
 (root/'pixel-masks.json').write_text(json.dumps(masks,separators=(',',':'))+'\n')
 (root/'comparison.json').write_text(json.dumps(verdict,indent=2,sort_keys=True,allow_nan=False)+'\n')
 print('CONTACT_LINEAR_TARGET_RESULT '+json.dumps({k:v for k,v in verdict.items() if k!='frames'},sort_keys=True))
 return verdict['targetedStrictLitPass'] and verdict['targetedExactEmitterTermEvidence']
def selftest():
 assert marker(0xff29a0c9,0xffada0db)==(160,160)
 assert marker(0xff29a0c9,0xff29a0c9) is None
 assert payload(0x3f000080)==(0x3f800000,1.)
 assert facade(0xffa904e7,0xffa904e7)==4 and facade(0xffa904e7,0xffa905e7) is None
 assert rle([1,2,4,5,6])==[[1,2],[4,3]]
 record={'contact':[0.,0.,0.,.43,1.,0.,0.,0.],'airborne':False,'terrainSupport':True,'clip':[1.,0,0,0,0,1.,0,0,0,0,1.,0,0,0,0,1.]}
 assert receiver(record,struct.pack('<16f',*[.5]*16),4,4)(5)
 print('CONTACT_LINEAR_TARGET_COMPARATOR_SELFTEST_PASS syntheticOnly=true noMetal=true')
if __name__=='__main__':
 if sys.argv[1]=='--self-test':selftest()
 else:
  root=Path(sys.argv[1]);
  try:sys.exit(0 if compare(root) else 2)
  except (ValueError,KeyError,OSError,json.JSONDecodeError) as e:
   if root.is_dir():(root/'comparison.json').write_text(json.dumps({'qualified':False,'productQualified':False,'qualificationError':str(e)},indent=2)+'\n')
   print('CONTACT_LINEAR_TARGET_NOT_QUALIFIED '+str(e),file=sys.stderr);sys.exit(2)
