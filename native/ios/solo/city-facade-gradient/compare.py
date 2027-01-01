"""Exact targeted diagnostic. This is NOT a product parity qualification."""
from pathlib import Path
from array import array
import hashlib,json,re,sys,collections,struct,math
HERE=Path(__file__).resolve().parent
T=[9120,9121,9361];W,H=986,455
LIT=['A1','A2','A3','C1','C2','C3'];RO=['RO1','RO2'];RG=['RG1','RG2'];TAGS=['TO','TG'];MODES=LIT+RO+RG+TAGS
def sha(x):return hashlib.sha256(x).hexdigest()
def pixels(path,wanted):
 raw=path.read_bytes()
 assert len(raw)==W*H*4 and sha(raw)==wanted,path
 a=array('I');a.frombytes(raw)
 if sys.byteorder!='little':a.byteswap()
 return a
def kind(x):
 # BGRA raw word low byte blue, then green kind, red marker.
 return (x>>8)&255 if x&255==231 and (x>>16)&255==169 and x>>24==255 else None
def rgb(x):return (x&255,(x>>8)&255,(x>>16)&255)
def scalar(x):
 b,g,r,a=(x&255,(x>>8)&255,(x>>16)&255,x>>24)
 return struct.unpack('<f',bytes((r,g,b,a)))[0]
def main(root,log):
 txt=log.read_text()
 assert 'FACADE_GRADIENT_CAPTURE_COMPLETE ticks=9361 samples=3 passes=36 actualOffscreen=true actualPresented=false physicalDevice=false' in txt
 prior=(HERE/'prior-source.json').read_bytes()
 assert sha(prior)=='534dd41f69c33326f6c824c6ee530093a36b18e943b73493fb90fa13f98dc82d'
 prior=json.loads(prior)
 source={int(t):s for t,s in re.findall(r'^FACADE_GRADIENT_SOURCE tick=(\d+) (.+)$',txt,re.M)}
 assert set(source)==set(T)
 records={(int(t),m):(int(o),c,d,dr) for t,o,m,c,d,dr in re.findall(r'^FACADE_GRADIENT_CAPTURE tick=(\d+) owner=(\d+) mode=(\w+) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$',txt,re.M)}
 assert set(records)=={(t,m) for t in T for m in MODES}
 rough=dict(re.findall(r'^FACADE_GRADIENT_ROUGH (\w+) ([a-f0-9]{64})$',txt,re.M))
 assert set(rough)=={'A','C','RO','RG','TO','TG'} and set(rough.values())=={'d779c8219cf8c5d3e3d31a75395062488b27d837ac89e64ee74b2708a02d15d3'}
 mip=re.findall(r'^FACADE_GRADIENT_ROUGH_MIP_FINAL \[(\d+), (\d+), (\d+), (\d+)\]$',txt,re.M)
 assert len(mip)==6 and len(set(tuple(x) for x in mip))==1
 reports=[]
 for t in T:
  p=prior[str(t)];assert source[t]==p['source'],'same actual prior ABBA packet'
  assert all((records[t,m][0],records[t,m][2],records[t,m][3])==(p['owner'],p['oldDepthSHA'],p['draws']) for m in MODES),'geometry/depth/draw/source changed'
  images={m:pixels(root/str(t)/(m+'.bgra'),records[t,m][1]) for m in MODES}
  assert pixels(root/str(t)/'A1.depth',p['oldDepthSHA'])==pixels(root/str(t)/'C1.depth',p['oldDepthSHA'])
  tagsA=[kind(x) for x in images['TO']];tagsC=[kind(x) for x in images['TG']]
  tagsExact=images['TO']==images['TG']
  alphaExact=all(all((x>>24)==(y>>24) for x,y in zip(images['A1'],images[m])) for m in LIT)
  ct=collections.Counter();maxDelta=collections.defaultdict(int);examples=[]
  for i,ka in enumerate(tagsA):
   kc=tagsC[i]
   tag=ka if ka==kc and ka in (4,5) else 'outside'
   aa=len({images[m][i] for m in ['A1','A2','A3']})>1;cc=len({images[m][i] for m in ['C1','C2','C3']})>1
   ab=images['A1'][i]!=images['C1'][i]
   ro=images['RO1'][i]!=images['RO2'][i];rg=images['RG1'][i]!=images['RG2'][i]
   if tag!='outside':
    ct[f'kind{tag}.pixels']+=1
    # Tag can survive a transparent contribution that corrupts the
    # diagnostic float bit code. Prior actual artifact exhibited exactly
    # this on ~6% of visible kind5 positions. Do not invent a sampled float:
    # count them, and compare raw bytes exactly even when scalar decoding
    # is invalid. No differing byte is excluded from repeat stability.
    vals={m:scalar(images[m][i]) for m in RO+RG}
    valid=all(math.isfinite(x) and 0<=x<=1 for x in vals.values())
    ct[f'kind{tag}.roughScalarValid']+=int(valid)
    ct[f'kind{tag}.roughScalarUnattributed']+=int(not valid)
    ct[f'kind{tag}.roughOldRepeat']+=int(ro);ct[f'kind{tag}.roughCandidateRepeat']+=int(rg)
    if not valid and (ro or rg or ab):ct[f'kind{tag}.roughUnattributedChanged']+=1
    if ab:ct[f'kind{tag}.roughOldToCandidate']+=int(images['RO1'][i]!=images['RG1'][i])
   for group,b in [('oldRepeat',aa),('candidateRepeat',cc),('oldToCandidate',ab)]:
    if b:ct[f'{group}.{tag}']+=1
   if ab:
    delta=max(abs(x-y) for x,y in zip(rgb(images['A1'][i]),rgb(images['C1'][i])))
    maxDelta[str(tag)]=max(maxDelta[str(tag)],delta)
   if len(examples)<40 and (cc or (ab and tag=='outside') or (tag!='outside' and (ro or rg))):
    examples.append({'pixel':[i%W,i//W],'tag':tag,'oldRepeat':aa,'candidateRepeat':cc,'oldToCandidate':ab,'oldRoughRepeat':ro,'candidateRoughRepeat':rg,'rawRough':{m:(vals[m] if math.isfinite(vals[m]) and 0<=vals[m]<=1 else None) for m in RO+RG} if tag!='outside' else {},'rawRoughWords':{m:f'{images[m][i]:08x}' for m in RO+RG} if tag!='outside' else {}})
  rows=dict(sorted(ct.items()))
  reports.append({'tick':t,'tagExact':tagsExact,'alphaExact':alphaExact,'geometryDepthExact':True,'sourceExact':True,'counts':rows,'oldToCandidateMaxRGBLSB':dict(maxDelta),'examples':examples})
  print('FACADE_GRADIENT_FOCUS',t,'counts='+json.dumps(rows),'maxRGBLSB='+json.dumps(maxDelta),flush=True)
 oldReproduced=any(any(k.startswith('oldRepeat.') or (k.endswith('.roughOldRepeat') and v>0) for k,v in x['counts'].items() if v>0) for x in reports)
 stable=all(x['tagExact'] and x['alphaExact'] and all(not v for k,v in x['counts'].items() if k.startswith('candidateRepeat.') or k.endswith('.roughCandidateRepeat')) for x in reports)
 bounded=all(x['counts'].get('oldToCandidate.outside',0)==0 for x in reports)
 verdict={'candidateRepeatsExactAtTargetedTicks':stable,'originalNondeterminismReproduced':oldReproduced,'fullLitDifferenceConfinedToTaggedKinds4And5':bounded,'strictWholeImageParity':all(not v for x in reports for k,v in x['counts'].items() if k.startswith(('oldRepeat.','candidateRepeat.','oldToCandidate.'))),'sourceGeometryDepthExact':True,'lastActualMipRGBA':list(map(int,mip[0])),'reports':reports,'actualOffscreen':True,'physicalDevice':False,'actualPresented':False,'productQualified':False,'performanceClaim':False}
 (root/'gradient-diagnostics.json').write_text(json.dumps(verdict,sort_keys=True,indent=2)+'\n')
 print('FACADE_GRADIENT_DIAGNOSTIC',json.dumps({k:v for k,v in verdict.items() if k!='reports'}),flush=True)
 return stable and bounded and oldReproduced
if __name__=='__main__':
 root,log=map(Path,sys.argv[1:]);sys.exit(0 if main(root,log) else 2)
