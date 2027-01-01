"""Strict actual facade material relief diagnostics. No ignored pixel bands,
color tolerance, marker-based waiver, or proof-by-synthetic image. Pixel masks
are row-major exact RLE indices from actual BGRA pairs. Timing is diagnostic.
"""
from pathlib import Path
import hashlib,struct,json,math,sys,statistics
HERE=Path(__file__).resolve().parent
A=['A1','A2','A3'];O=['O1','O2','O3'];B=['B1','B2','B3'];LIT=A+O+B;MODES=LIT+['M1','M2']
W,H=986,455;TICKS=[0,1908,8880,10252]
GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22';ARCHIVE='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
MAP='92336220bf67a170a850f6de2d0e5834f8cabaa650668808e650883c3642b8e8'
EXPECTED={'baseGraph':GRAPH,'archiveSHA':ARCHIVE,'atlasSHA':MAP,'originalShaderPlan':'389439274c395b4da4274365e47968bf7e23397c6dc5461efe8a1ad3c92b981c','sourceResourcePlan':'726353cfa74df979985c38ddce3e61a4d08930ca19f3d8908ec82b28536406c7','originalBuildingSHA':'55e39bee43d776c3795c46c06197edb6c8c03166b24607e56404b8a9096ca750','originalTerrainSHA':'efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146','privateOwnerSHA':'faf7480f15f5d357a27b3401a246354ea0760f02987ace1bb02ba6519511061e','privateSceneSHA':'9aa2f031afdbc30accb9ee3e154332b99390e69e07d49d8418289a380a90b196','probeSHA':'5d1ca8b484e40082d52e0b40e4a54e96d99f382eee77bedf2d5b06f1df052d4a','extraShaderSHA':{'BuildingsRelief':'6848ce15cbede9f54190cdb240c1ae49eb37621b60a464718c0688ac76ba5c19','BuildingsReliefMarker1':'7f0cc606c7af5ab2ead41e365f5e36053e4a3f0057d2290b463e03ed6eb793d1','BuildingsReliefMarker2':'a017c435fc49828d193c5e41b88a8a13ba97e3b1137e2cb1e08ee066e7245a5b'}}
MATERIAL={0,4,5};GLASSWINDOW={1,6};EMISSION={2,3,7,9,10,32};SIGNS=set(range(12,24))|set(range(40,57))
def require(v,msg):
 if not v:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def rgb(n):return ((n>>16)&255,(n>>8)&255,n&255)
def marker(a,b):
 r1,g1,b1=rgb(a);r2,g2,b2=rgb(b)
 if (r1,r2,a>>24,b>>24)!=(37,179,255,255) or g1!=g2:return None
 if (b1,b2)==(231,203):return (g1,True)
 if (b1,b2)==(19,61):return (g1,False)
 return None
def invert(cols):
 require(len(cols)==16 and all(math.isfinite(v) for v in cols),'real finite clip matrix')
 m=[[cols[c*4+r] for c in range(4)]+[float(r==c) for c in range(4)] for r in range(4)]
 for i in range(4):
  row=max(range(i,4),key=lambda j:abs(m[j][i]));require(abs(m[row][i])>1e-14,'invertible clip matrix')
  m[i],m[row]=m[row],m[i];q=m[i][i];m[i]=[x/q for x in m[i]]
  for j in range(4):
   if i!=j:q=m[j][i];m[j]=[x-q*y for x,y in zip(m[j],m[i])]
 return [r[4:] for r in m]
def distance(record,depth,w=W,h=H):
 eye=record['eye'];require(len(eye)==3 and all(math.isfinite(v) for v in eye),'real eye')
 m=invert(record['clip'])
 def test(i):
  d=struct.unpack_from('<f',depth,i*4)[0]
  if not 0<=d<1:return None
  v=[2*(i%w+.5)/w-1,1-2*(i//w+.5)/h,2*d-1,1];q=[sum(a*b for a,b in zip(row,v)) for row in m]
  if abs(q[3])<1e-14:return None
  d=math.sqrt(sum((q[j]/q[3]-eye[j])**2 for j in range(3)))
  return d if math.isfinite(d) else None
 return test
def rle(indices):
 out=[]
 for i in indices:
  if out and out[-1][0]+out[-1][1]==i:out[-1][1]+=1
  else:out.append([i,1])
 return out
def category(kind):
 if kind in GLASSWINDOW:return 'windowGlass'
 if kind in SIGNS:return 'signs'
 if kind in EMISSION:return 'authoredEmissive'
 if kind>=160:return 'dynamicRaw'
 return 'otherExcluded'
def atlas(root,r):
 path=root/'frames'/'atlas-readback';source=(path/'source.rgba8').read_bytes();require(len(source)==65536 and sha(source)==MAP,'retained authenticated source map')
 sizes=[max(1,128>>i)**2*4 for i in range(8)];require(sum(sizes)==87380 and r['nominalAtlasBytes']==87380,'exact nominal atlas mips')
 receipts=r['actualAtlasMips'];require(set(receipts)=={'O','B','M1','M2'},'all actual candidate atlas receipts')
 base=None;reported={}
 for mode,q in receipts.items():
  b=(path/(mode+'.rgba8')).read_bytes();require(len(b)==sum(sizes) and b[:65536]==source and sha(b)==q['allSHA'] and sizes==q['levelBytes'] and q['nominalBytes']==len(b),'actual retained GPU base and all levels')
  off=0;hashes=[]
  for n in sizes:hashes.append(sha(b[off:off+n]));off+=n
  require(hashes==q['levelSHA'] and q['textureAllocatedSize']>=65536,'actual mip hashes and measured resource allocation')
  if base is None:base=b
  else:require(base==b,'all actual GPU mip bytes exact across owners')
  reported[mode]={'textureAllocatedSize':q['textureAllocatedSize'],'nominalBytes':len(b),'allSHA':sha(b),'levelSHA':hashes}
 construction=r['variantConstruction'];require([v['mode'] for v in construction]==['A','O','B','M1','M2'],'exact renderer build order')
 for x in construction:
  m=x['mode'];require(x['candidateAtlas']==(m!='A') and x['amount']==(0 if m in ('A','O') else 1) and x['incrementalObservedBytes']==x['after']-x['before'] and x['before']>=0 and x['after']>=0,'actual construction allocation receipt')
 return {'actualAtlasMips':reported,'variantConstruction':construction,'allVariantPeakMetalBytes':r['allVariantPeakMetalBytes'],'metalAfterStageRetirementWithRenderersRetained':r['metalAfterStageRetirementWithRenderersRetained'],'nominalBytes':87380,'noProductAllocationDeltaClaim':True}
def stats(c):
 result={}
 for field in ('cpuMS','gpuMS'):
  a=[c[m][field] for m in A];o=[c[m][field] for m in O];b=[c[m][field] for m in B]
  result[field]={'A':a,'O':o,'B':b,'baselineSpread':max(a)-min(a),'offMedianDelta':statistics.median(o)-statistics.median(a),'enabledMedianDelta':statistics.median(b)-statistics.median(a)}
 return result
def compare(root):
 require(sys.byteorder=='little','actual native little-endian BGRA readback')
 ids=json.loads((root/'identities.json').read_text());require(all(ids.get(k)==v for k,v in EXPECTED.items()) and len(ids['macLibrarySHA'])==16 and ids['candidateIOS16AIR']>0,'exact original product/candidate/actual Apple libraries')
 priorRaw=(HERE/'prior-source.json').read_bytes();require(sha(priorRaw)=='d8cd0fe9cc6713390ce38ff3167c439f7e9fc510a312d51b67081980dfe7f032','prior verified Apple source receipts')
 old=json.loads(priorRaw);path=root/'frames';r=json.loads((path/'receipt.json').read_text())
 require((r['width'],r['height'],r['scope'],r['ticks'],r['draws'])==(W,H,41,10252,44) and r['actualOffscreen'] and not r['actualPresented'] and not r['physicalDevice'] and r['maxPoseResidual']<=1e-5 and r['peakTiles']<=4,'exact actual physical replay')
 require([f['tick'] for f in r['frames']]==TICKS and r['owners']==[189,188,170,169,168,167,149],'exact selected source and owner chronology')
 memory=atlas(root,r);results=[];masks={};strict=True;repeatExact=True;outsideExact=True;totalEffect=0;effectFrames=0;controls={k:0 for k in ('windowGlass','signs','authoredEmissive','farOpaque','dynamicRaw','otherExcluded')}
 for f in r['frames']:
  t=f['tick'];prior=old[str(t)];directory=path/str(t);captures=f['captures'];ref=captures['A1'];require(set(captures)==set(MODES) and f['owner']==prior['owner'],'capture set/source owner')
  raw={m:(directory/(m+'.bgra')).read_bytes() for m in MODES};depth=(directory/'A1.depth').read_bytes();require(len(depth)==W*H*4 and sha(depth)==ref['depthSHA'],'actual retained depth')
  for m in MODES:
   v=captures[m];require(len(raw[m])==W*H*4 and sha(raw[m])==v['colorSHA'] and sha(raw[m][3::4])==v['alphaSHA'],'true readback bytes')
   require(v['depthSHA']==ref['depthSHA'] and v['draws']==ref['draws'] and v['occupiedDepth']==ref['occupiedDepth'],'exact depth, geometry and draw counts')
   require(v['alphaSHA']==ref['alphaSHA'],'actual alpha unchanged, including marker output alpha')
   require(v['cpuMS']>0 and v['gpuMS']>0 and math.isfinite(v['gpuMS']) and math.isfinite(v['cpuMS']) and v['metalBefore']>=0 and v['metalAfter']>=0,'actual command and memory samples')
  words={m:memoryview(raw[m]).cast('I') for m in MODES};dist=distance(f,depth)
  names=['AA','offMismatch','offNovel','enabledRepeat','outsideChange','outsideNovel','outsideKnownOpaque4or5','outsideOtherAttributed','outsideUnattributed','selectedMask','selectedEffect','selectedBright','selectedDark','selectedMixed','invalidSelectedMarker','selectedKind0','selectedKind4','selectedKind5','windowGlass','signs','authoredEmissive','farOpaque','dynamicRaw','otherExcluded','protectedChanged']
  found={n:[] for n in names};examples=[];outside=[];maxRGB=0;nearMin=None;nearMax=None
  def flag(n,i):found[n].append(i)
  for i in range(W*H):
   mk=marker(words['M1'][i],words['M2'][i]);kind=mk[0] if mk is not None else None
   selected=False;d=None
   if mk is not None:
    if mk[1]:
     d=dist(i)
     # Independent conservative Float32 depth-unprojection spatial envelope;
     # original shader itself strictly distance<62. No RGB tolerance.
     selected=kind in MATERIAL and d is not None and d<62.25
     if not selected:flag('invalidSelectedMarker',i)
     else:flag('selectedMask',i);flag('selectedKind'+str(kind),i)
    elif kind in MATERIAL:
     d=dist(i)
     if d is not None and d>=62.25:flag('farOpaque',i)
    else:flag(category(kind),i)
   ar=tuple(words[m][i] for m in A);oo=tuple(words[m][i] for m in O);bb=tuple(words[m][i] for m in B);base=ar[0]
   aa=len(set(ar))!=1;off=any(v!=base for v in oo);br=len(set(bb))!=1;change=any(v!=base for v in bb)
   if aa:flag('AA',i)
   if off:flag('offMismatch',i)
   if set(oo)-set(ar):flag('offNovel',i)
   if br:flag('enabledRepeat',i)
   if not (aa or off or br or change):continue
   if not selected:
    flag('outsideChange',i)
    if set(bb)-set(ar):flag('outsideNovel',i)
    flag('outsideKnownOpaque4or5' if kind in (4,5) else 'outsideOtherAttributed' if kind is not None else 'outsideUnattributed',i)
    if kind is not None and (kind not in MATERIAL or (d is not None and d>=62.25)):flag('protectedChanged',i)
    if len(outside)<32:outside.append({'pixel':[i%W,i//W],'rawKind':kind,'marker':mk,'worldDistance':d,'A':[hex(v) for v in ar],'O':[hex(v) for v in oo],'B':[hex(v) for v in bb]})
   elif change and not (aa or off or br):
    flag('selectedEffect',i);v=rgb(bb[0]);a=rgb(base);delta=[x-y for x,y in zip(v,a)];maxRGB=max(maxRGB,max(abs(x) for x in delta))
    if all(x<=0 for x in delta):flag('selectedDark',i)
    elif all(x>=0 for x in delta):flag('selectedBright',i)
    else:flag('selectedMixed',i)
    nearMin=d if nearMin is None else min(nearMin,d);nearMax=d if nearMax is None else max(nearMax,d)
    if len(examples)<16:examples.append({'pixel':[i%W,i//W],'sourceKind':kind,'distanceMetres':d,'A':a,'B':v,'deltaRGB':delta})
  counts={n:len(v) for n,v in found.items()};masks[str(t)]={n:rle(v) for n,v in found.items()}
  sourceMatch={k:f[k]==prior[k] for k in ('owner','materialSHA','cameraSHA','terrainSHA','facadeSHA','trafficSHA','parkedSHA','dynamicSHA','window')}
  sourceMatch.update(depthSHA=ref['depthSHA']==prior['depthSHA'],draws=ref['draws']==prior['draws'],oldColorSHA=ref['colorSHA']==prior['colorSHA'])
  repeatGood=not any(counts[k] for k in ('AA','offMismatch','enabledRepeat'));outsideGood=not any(counts[k] for k in ('outsideChange','invalidSelectedMarker','protectedChanged'))
  good=repeatGood and outsideGood
  repeatExact &=repeatGood;outsideExact &=outsideGood;strict &=good;totalEffect+=counts['selectedEffect'];effectFrames+=counts['selectedEffect']>0
  for k in controls:controls[k]+=counts[k]
  results.append({'tick':t,'owner':f['owner'],'twilight':f['twilight'],'counts':counts,'strictLit':good,'strictRepeatOff':repeatGood,'strictOutsideSelectedMask':outsideGood,'sourceMatchPrior':sourceMatch,'maxSelectedRGBLSB':maxRGB,'selectedDistanceRange':[nearMin,nearMax],'selectedExamples':examples,'outsideExamples':outside,'timing':stats(captures)})
 # A targeted visual pass needs actual near effect and measured excluded
 # windows/glass/signs/far in the same authenticated packet set. No blanket
 # proof of every geometry type or frame; failed repeat means no pass.
 visibleControls=all(controls[k]>0 for k in ('windowGlass','signs','authoredEmissive','farOpaque'))
 verdict={'targetedStrictPass':bool(strict and totalEffect>0 and effectFrames>=2 and visibleControls),'strictWholeImageOffAndRepeat':bool(repeatExact),'strictOutsideSelectedMask':bool(outsideExact),'actualSelectedEffectPixels':totalEffect,'effectFrames':effectFrames,'actualProtectedMarkerControls':controls,'visibleControlsObserved':visibleControls,'qualified':False,'productQualified':False,'actualOffscreen':True,'actualPresented':False,'physicalDevice':False,'noPerformanceClaim':True,'directMaterialMarkersDiagnosticOnly':True,'memory':memory,'frames':results}
 (root/'pixel-masks.json').write_text(json.dumps(masks,separators=(',',':'))+'\n')
 (root/'comparison.json').write_text(json.dumps(verdict,indent=2,sort_keys=True,allow_nan=False)+'\n')
 print('FACADE_RELIEF_TARGET_RESULT '+json.dumps({k:v for k,v in verdict.items() if k not in ('frames','memory')},sort_keys=True))
 return verdict['targetedStrictPass']
def selftest():
 assert marker(0xff2504e7,0xffb304cb)==(4,True)
 assert marker(0xff250113,0xffb3013d)==(1,False)
 assert marker(0xff250113,0xffb301cb) is None and marker(0xff250113,0xff250113) is None
 assert category(1)=='windowGlass' and category(40)=='signs' and category(200)=='dynamicRaw'
 assert rle([1,2,4,5,6])==[[1,2],[4,3]]
 record={'eye':[0.,0.,0.],'clip':[1.,0,0,0,0,1.,0,0,0,0,1.,0,0,0,0,1.]}
 assert abs(distance(record,struct.pack('<16f',*[.5]*16),4,4)(5)-math.sqrt(.25**2+.25**2))<1e-9
 print('FACADE_RELIEF_TARGET_COMPARATOR_SELFTEST_PASS syntheticOnly=true noMetal=true')
if __name__=='__main__':
 if sys.argv[1]=='--self-test':selftest()
 else:
  root=Path(sys.argv[1])
  try:sys.exit(0 if compare(root) else 2)
  except (ValueError,KeyError,OSError,json.JSONDecodeError) as e:
   if root.is_dir():(root/'comparison.json').write_text(json.dumps({'qualified':False,'productQualified':False,'qualificationError':str(e)},indent=2)+'\n')
   print('FACADE_RELIEF_TARGET_NOT_QUALIFIED '+str(e),file=sys.stderr);sys.exit(2)
