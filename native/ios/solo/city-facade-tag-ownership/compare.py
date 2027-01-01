"""One actual t9361 packet, strict color/tag/depth, diagnostic ownership only."""
from pathlib import Path
from array import array
import hashlib,json,re,sys,math
HERE=Path(__file__).resolve().parent
W,H=986,455;T=9361;PIXEL=135*W+31
CORE=['A1','A2','A3','C1','C2','C3','TO1','TO2','TO3','TG1','TG2','TG3']
ROW=['ROWO1','ROWO2','ROWG1','ROWG2'];PRIM=['PRIMO1','PRIMO2','PRIMG1','PRIMG2']
def sha(x):return hashlib.sha256(x).hexdigest()
def pixels(path,wanted):
 raw=path.read_bytes();assert len(raw)==W*H*4 and sha(raw)==wanted,path
 a=array('I');a.frombytes(raw)
 if sys.byteorder!='little':a.byteswap()
 return a
def kind(x): return (x>>8)&255 if x&255==231 and (x>>16)&255==169 and x>>24==255 else None
def alpha(x):return x>>24
def rgb(x):return (x&255,(x>>8)&255,(x>>16)&255)
def repeatCounts(images,modes):
 a=images[modes[0]]
 return {m:sum(x!=y for x,y in zip(a,images[m])) for m in modes[1:]}
def crossCounts(images,a,b):
 return {x+'-'+y:sum(u!=v for u,v in zip(images[x],images[y])) for x in a for y in b}
def rowMarker(word,rows):
 if word>>24!=255 or word&255!=229:return None
 n=((word>>16)&255)-1;k=(word>>8)&255
 if n not in rows:return None
 return {'ordinal':n,'kind':k,'mesh':rows[n]['mesh'],'lane':rows[n]['lane'],'inner':rows[n]['inner']}
def primitiveMarker(w,rows):
 if w>>24!=255:return None
 code=((w>>16)&255)|(((w>>8)&255)<<8)|((w&255)<<16)
 row=(code>>18)-1;tri=code&262143
 if row not in rows:return None
 info=rows[row]
 if not any(a<=tri*3 and tri*3+3<=b for a,b in info['runs']):return None
 return row,tri
def main(root,log):
 txt=log.read_text()
 p=(HERE/'prior-source.json').read_bytes();assert sha(p)=='534dd41f69c33326f6c824c6ee530093a36b18e943b73493fb90fa13f98dc82d'
 prior=json.loads(p)[str(T)]
 result=re.findall(r'^FACADE_TAG_CAPTURE_COMPLETE ticks=9361 samples=1 passes=(\d+) actualOffscreen=true actualPresented=false physicalDevice=false$',txt,re.M)
 assert len(result)==1
 source=re.findall(r'^FACADE_GRADIENT_SOURCE tick=9361 (.+)$',txt,re.M)
 assert source==[prior['source']],'same exact prior actual source packet'
 records={m:(int(o),c,d,dr) for o,m,c,d,dr in re.findall(r'^FACADE_GRADIENT_CAPTURE tick=9361 owner=(\d+) mode=(\w+) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$',txt,re.M)}
 reportedPrimitive=re.findall(r'^FACADE_TAG_PRIMITIVE_SUPPORT device=(.+) hardware=(true|false) active=(true|false)$',txt,re.M)
 assert len(reportedPrimitive)==1
 device,hardware,active=reportedPrimitive[0];assert active!='true' or hardware=='true'
 hasIdentity='FACADE_TAG_IDENTITY_UNAVAILABLE' not in txt
 required=CORE+(ROW if hasIdentity else [])+(PRIM if hasIdentity and active=='true' else [])
 assert len(records)==len(required)==int(result[0]) and set(records)==set(required)
 assert all((records[m][0],records[m][2],records[m][3])==(prior['owner'],prior['oldDepthSHA'],prior['draws']) for m in required),'draw/depth/source/owner'
 rough=dict(re.findall(r'^FACADE_GRADIENT_ROUGH (\w+) ([a-f0-9]{64})$',txt,re.M))
 rn={'A','C','TO','TG','ROWO','ROWG'} | ({'PRIMO','PRIMG'} if active=='true' else set())
 assert set(rough)==rn and set(rough.values())=={'d779c8219cf8c5d3e3d31a75395062488b27d837ac89e64ee74b2708a02d15d3'}
 mip=re.findall(r'^FACADE_GRADIENT_ROUGH_MIP_FINAL \[(\d+), (\d+), (\d+), (\d+)\]$',txt,re.M)
 assert len(mip)==len(rn) and set(tuple(map(int,x)) for x in mip)=={(126,124,114,0)}
 dir=root/str(T)
 images={m:pixels(dir/(m+'.bgra'),records[m][1])for m in required}
 depths={m:pixels(dir/(m+'.depth'),prior['oldDepthSHA']) for m in ['A1','C1','TO1','TG1']}
 assert all(depths['A1']==v for v in depths.values())
 reportedPixels={m:(int(c,16),int(d,16)) for m,c,d in re.findall(r'^FACADE_TAG_PIXEL mode=(\w+) bgra=([a-f0-9]{8}) depth=([a-f0-9]{8})$',txt,re.M)}
 assert set(reportedPixels)==set(required) and all(reportedPixels[m]==(images[m][PIXEL],depths['A1'][PIXEL]) for m in required)
 rows={x['ordinal']:x for x in json.loads((dir/'facade-rows.json').read_text())}
 assert list(rows)==list(range(len(rows))) and all(x['indexStride'] in (2,4) and x['indices']>0 and x['vertices']>0 for x in rows.values())
 oldLit=repeatCounts(images,['A1','A2','A3']);newLit=repeatCounts(images,['C1','C2','C3']);litCross=crossCounts(images,['A1','A2','A3'],['C1','C2','C3'])
 oldTag=repeatCounts(images,['TO1','TO2','TO3']);newTag=repeatCounts(images,['TG1','TG2','TG3']);tagCross=crossCounts(images,['TO1','TO2','TO3'],['TG1','TG2','TG3'])
 alphaExact=all(all(alpha(x)==alpha(y) for x,y in zip(images['A1'],images[m])) for m in CORE[:6])
 assert alphaExact,'actual full-lit alpha changed'
 rowDecoded={}
 if hasIdentity:
  rowDecoded={m:rowMarker(images[m][PIXEL],rows)for m in ROW}
 # Real primitive shader reports source indices/mesh/kind from exact already
 # authenticated binary geometry; correlate with independently captured row
 # marker; otherwise preserve as unattributed. Never infer identity from depth.
 primDecoded={}
 if hasIdentity and active=='true':
  found={m:(int(r),int(me),int(tr),int(k),int(raw),list(map(int,vs.split(',')))) for m,r,me,tr,k,raw,vs in re.findall(r'^FACADE_TAG_PRIMITIVE_PIXEL mode=(\w+) row=(\d+) mesh=(\d+) triangle=(\d+) kind=(\d+) rawTag=(\d+) vertices=(\d+,\d+,\d+)$',txt,re.M)}
  unable={m:why for m,why in re.findall(r'^FACADE_TAG_PRIMITIVE_UNATTRIBUTED mode=(\w+) word=[a-f0-9]{8} reason=(\w+)$',txt,re.M)}
  assert set(found)|set(unable)==set(PRIM) and not set(found)&set(unable)
  for m in PRIM:
   if m in unable:primDecoded[m]={'attributed':False,'reason':unable[m]};continue
   r,me,tr,k,raw,vs=found[m];decoded=primitiveMarker(images[m][PIXEL],rows)
   assert decoded==(r,tr) and rows[r]['mesh']==me and all(0<=v<rows[r]['vertices']for v in vs)
   rowMode='ROWO'+m[-1] if m.startswith('PRIMO')else 'ROWG'+m[-1]
   rowProof=rowDecoded[rowMode]
   primDecoded[m]={'attributed':bool(rowProof and rowProof['ordinal']==r and rowProof['kind']==k),'row':r,'mesh':me,'triangle':tr,'kind':k,'rawTag':raw,'vertices':vs,'rowMarkerAgrees':bool(rowProof and rowProof['ordinal']==r and rowProof['kind']==k)}
 strictLit=not any([*oldLit.values(),*newLit.values(),*litCross.values()])
 strictTag=not any([*oldTag.values(),*newTag.values(),*tagCross.values()])
 litPairs={m:f'{images[m][PIXEL]:08x}' for m in CORE[:6]}
 tagPairs={m:kind(images[m][PIXEL])for m in CORE[6:]}
 rawTag={m:f'{images[m][PIXEL]:08x}'for m in CORE[6:]}
 # Prior verified actual mismatch is not erased by a favorable new repetition.
 verdict={'strictCurrentLitParity':strictLit,'strictCurrentTagParity':strictTag,'strictCurrentCombinedParity':strictLit and strictTag,
          'originalLitRepeatPixelDiff':oldLit,'gradientLitRepeatPixelDiff':newLit,'litAllCrossPairPixelDiff':litCross,
          'originalTagRepeatPixelDiff':oldTag,'gradientTagRepeatPixelDiff':newTag,'tagAllCrossPairPixelDiff':tagCross,
          'actualOffscreen':True,'actualPresented':False,'physicalDevice':False,'actualGPUDevice':device,'sourceGeometryDepthAlphaExact':True,
          'primitiveHardwareSupported':hardware=='true','primitiveActive':active=='true','actualIdentityCaptured':hasIdentity,
          'suspectPixel':[31,135],'suspectDepthWord':f'{depths["A1"][PIXEL]:08x}','litWords':litPairs,'tagKinds':tagPairs,'rawTagWords':rawTag,
          'rowMarkers':rowDecoded,'primitiveMarkers':primDecoded,'priorActualTagKinds':{'ABBAStockA1':1,'ABBAStockA2':1,'FocusedStock':4,'FocusedGradient':1},
          'priorActualLitWord':'ff41334e','priorStrictGateFailed':True,'productQualified':False,'performanceClaim':False}
 (root/'tag-ownership-diagnostic.json').write_text(json.dumps(verdict,sort_keys=True,indent=2)+'\n')
 print('FACADE_TAG_OWNERSHIP_DIAGNOSTIC',json.dumps(verdict,sort_keys=True),flush=True)
 return strictLit and strictTag
def selftest():
 rows={0:{'mesh':7,'lane':'base','inner':False,'runs':[[6,12]],'vertices':8}}
 # Encoded row and primitive words exactly match shader channel order.
 row=(255<<24)|(1<<16)|(4<<8)|229
 assert rowMarker(row,rows)=={'ordinal':0,'kind':4,'mesh':7,'lane':'base','inner':False}
 assert rowMarker(row^1,rows) is None
 def primitive_word(ordinal,tri):
  code=((ordinal+1)<<18)|tri
  return (255<<24)|((code&255)<<16)|(((code>>8)&255)<<8)|((code>>16)&255)
 assert primitiveMarker(primitive_word(0,2),rows)==(0,2)
 assert primitiveMarker(primitive_word(0,3),rows)==(0,3)
 assert primitiveMarker(primitive_word(0,4),rows) is None
 assert primitiveMarker(primitive_word(1,2),rows) is None
 a={'A1':[1,2],'A2':[1,3],'C1':[1,3],'C2':[1,3]}
 assert repeatCounts(a,['A1','A2'])=={'A2':1}
 assert repeatCounts(a,['C1','C2'])=={'C2':0}
 assert crossCounts(a,['A1','A2'],['C1','C2'])=={'A1-C1':1,'A1-C2':1,'A2-C1':0,'A2-C2':0}
 print('FACADE_TAG_COMPARATOR_SELFTEST_PASS syntheticOnly=true noGPU=true')
if __name__=='__main__':
 if sys.argv[1:]==['--self-test']:selftest()
 else:
  root,log=map(Path,sys.argv[1:]);sys.exit(0 if main(root,log) else 2)
