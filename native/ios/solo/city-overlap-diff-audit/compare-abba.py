"""Strict exact comparison. Shader probes give attribution, not visual admission."""
from pathlib import Path
import hashlib,json,re,sys,struct,collections
HERE=Path(__file__).resolve().parent
PRIOR_RECEIPT_SHA='6353ccfb1d10cb957134782d897f7ed5a1c1d6b231978c80bf14cbe0dbe4e975'
MODES=['A1','B1','B2','A2']; FIRSTS=sorted(set(range(0,11041,240))|{1908,3960,5873,8937,10252})
TICKS=sorted(FIRSTS+[x+1 for x in FIRSTS]); CAP=[0,1,7680,7681,8880,8881,9120,9121,9360,9361]
DEBUG=[0,7680,9120,9121,9361]; KINDS=['Repeat','Tag','Rough','Light','Ribs']
FRAME=re.compile(r'^ASHLEY_CITY_PAIR_FRAME tick=(\d+) owner=(\d+) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$',re.M)
SOURCE=re.compile(r'^ASHLEY_CITY_PAIR_SOURCE tick=(\d+) (.+)$',re.M)
DBG=re.compile(r'^ASHLEY_CITY_ABBA_DEBUG tick=(\d+) kind=(Repeat|Tag|Rough|Light|Ribs) color=([a-f0-9]{64}) depth=([a-f0-9]{64}) draws=(\d+(?:,\d+){15})$',re.M)
PASS=re.compile(r'^ASHLEY_CITY_PAIR_PASS mode=(\w+) width=(\d+) height=(\d+) pairs=(\d+) frames=(\d+) maxRetained=(\d+) busyAtSecond=(\d+) totalPairMs=([\d.]+) peakMetalBytes=(\d+) actualOffscreen=true actualPresented=false physicalDevice=false$',re.M)
def rows(values,key,make):
 out={}
 for v in values:
  k=key(v);assert k not in out,k;out[k]=make(v)
 return out
def raw(p,digest):
 b=p.read_bytes()
 assert len(b)==986*455*4 and hashlib.sha256(b).hexdigest()==digest,p
 return b
def at(img,x,y):return img[(y*986+x)*4:(y*986+x+1)*4]
def pixel_diff(a,b):
 return [(i%986,i//986) for i in range(986*455) if a[i*4:i*4+4]!=b[i*4:i*4+4]]
def tag(pixel):
 # RGB sRGB markers R=169 B=231, material kind in G, opaque alpha.
 b,g,r,a=pixel
 return g if b==231 and r==169 and a==255 else None
def encoded_bits(pixel):
 b,g,r,a=pixel
 return f'{(r|(g<<8)|(b<<16)|(a<<24)):08x}'
def main(root,log):
 text=log.read_text()
 blocks=rows(re.findall(r'^ASHLEY_CITY_ABBA_BEGIN mode=(\w+)\n(.*?)^ASHLEY_CITY_ABBA_END mode=\1$',text,re.S|re.M),lambda v:v[0],lambda v:v[1])
 assert list(blocks)==MODES,'same process ABBA order'
 frames={};sources={};dbg={};images={};depths={};diagnostic={};rough={}
 for m in MODES:
  block=blocks[m]
  fp=PASS.findall(block);assert len(fp)==1 and fp[0][0]==m
  _,w,h,pairs,n,retained,busy,*_=fp[0]
  assert (w,h,pairs,n,retained)==('986','455','52','104','2')
  assert (int(busy)>0)==m.startswith('B'),'actual prior pending overlap witnessed'
  hashes=re.findall(r'^ASHLEY_CITY_ABBA_ROUGH mode='+m+r' digest=([a-f0-9]{64})$',block,re.M)
  assert len(hashes)==1;rough[m]=hashes[0]
  frames[m]=rows(FRAME.findall(block),lambda v:int(v[0]),lambda v:v[1:]);assert sorted(frames[m])==TICKS
  sources[m]=rows(SOURCE.findall(block),lambda v:int(v[0]),lambda v:v[1]);assert sorted(sources[m])==TICKS
  for t in CAP:
   images[m,t]=raw(root/m/f'{t}.bgra',frames[m][t][1]);depths[m,t]=raw(root/m/f'{t}.depth',frames[m][t][2])
  dbg[m]=rows(DBG.findall(block),lambda v:(int(v[0]),v[1]),lambda v:v[2:])
  assert set(dbg[m])==(set((t,k) for t in DEBUG for k in KINDS) if m.startswith('A') else set())
  for (t,k),(rgba,z,draws) in dbg[m].items():
   assert draws==frames[m][t][3],'actual full layer count retained during attribution'
   diagnostic[m,t,k]=raw(root/m/f'{t}.{k}.bgra',rgba)
 report={'roughMipHashes':rough,'sameProcess':True,'exactParity':True,'comparisons':{},'priorPixelAttribution':{},'repeatMismatches':{},'diagnosticDepthMismatch':[]}
 prior_bytes=(HERE/'prior-pixels.json').read_bytes()
 prior=json.loads(prior_bytes)
 assert hashlib.sha256(prior_bytes).hexdigest()==PRIOR_RECEIPT_SHA
 for m in ('A1','A2'):
  repeat={}
  for t in DEBUG:
   repeat[t]={'color':len(pixel_diff(images[m,t],diagnostic[m,t,'Repeat'])),
      'depthEqual':dbg[m][t,'Repeat'][1]==frames[m][t][2]}
   if repeat[t]['color'] or not repeat[t]['depthEqual']:report['exactParity']=False
   for k in KINDS:
    if dbg[m][t,k][1]!=frames[m][t][2]:report['diagnosticDepthMismatch'].append([m,t,k])
  report['repeatMismatches'][m]=repeat
 for a,b in [('A1','A2'),('B1','B2'),('A1','B1'),('A2','B2'),('A1','B2'),('A2','B1')]:
  changes={t:[key for i,key in enumerate(('owner','color','depth','draws')) if frames[a][t][i]!=frames[b][t][i]] for t in TICKS if frames[a][t]!=frames[b][t]}
  sourceChanges=[t for t in TICKS if sources[a][t]!=sources[b][t]]
  rawDiff={t:len(pixel_diff(images[a,t],images[b,t])) for t in CAP}
  report['comparisons'][a+'-'+b]={'changes':changes,'sourceChanges':sourceChanges,'rawCapturedColorDiff':rawDiff}
  if changes or sourceChanges:report['exactParity']=False
 if len(set(rough.values()))!=1 or report['diagnosticDepthMismatch']:report['exactParity']=False
 for t in DEBUG:
  coords={tuple(x) for x in prior['pixelUnion'].get(str(t),[])}
  for m in MODES[1:]:coords.update(pixel_diff(images['A1',t],images[m,t]))
  coords.update(pixel_diff(images['A1',t],diagnostic['A1',t,'Repeat']))
  coords.update(pixel_diff(images['A2',t],diagnostic['A2',t,'Repeat']))
  kinds=collections.Counter();details=[]
  invalidDepth=any([m,t,k] in report['diagnosticDepthMismatch'] for m in ('A1','A2') for k in KINDS)
  for x,y in sorted(coords):
   a=tag(at(diagnostic['A1',t,'Tag'],x,y));b=tag(at(diagnostic['A2',t,'Tag'],x,y))
   if invalidDepth:label='depth-unqualified'
   elif a is None or a!=b:label='unattributed/overdraw'
   else:label=f'facade-kind-{a}'
   kinds[label]+=1
   row={'xy':[x,y],'kind':label}
   if label=='facade-kind-5':
    bits={k:{m:encoded_bits(at(diagnostic[m,t,k],x,y)) for m in ('A1','A2')} for k in ['Rough','Light','Ribs']}
    row['encodedProbeBytes']=bits
    row['changedProbeBytes']=[k for k,v in bits.items() if v['A1']!=v['A2']]
   details.append(row)
  report['priorPixelAttribution'][str(t)]={'counts':dict(kinds),'pixels':details}
 (root/'abba-diagnostics.json').write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
 print('ASHLEY_CITY_ABBA_DIAGNOSTIC', 'exactParity='+str(report['exactParity']), 'sameProcessABBA=true','visualTolerance=none','actualPresented=false')
 for t,row in report['priorPixelAttribution'].items():print('ASHLEY_CITY_ABBA_ATTRIBUTION',t,row['counts'])
 assert report['exactParity'],'strict A/A or A/B, same-packet, immutable texture or depth gate failed'
 print('ASHLEY_CITY_ABBA_EXACT_PASS noIPA=true physicalDevice=false')
if __name__=='__main__':
 root,log=map(Path,sys.argv[1:]);main(root,log)
