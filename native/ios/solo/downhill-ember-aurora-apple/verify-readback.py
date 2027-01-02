#!/usr/bin/env python3
"""Independent actual GPU byte/readback verifier. Never substitutes synthetic pixels for a failed actual command."""
import hashlib,json,math,pathlib,struct,sys
assert __debug__ and len(sys.argv)==2
p=pathlib.Path(sys.argv[1]).resolve();r=json.loads((p/'RECEIPT.json').read_bytes());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
assert r['actualMetal'] and r['routes']==8 and not r['actualStage'] and not r['actualUIKit'] and not r['actualPresentation'] and not r['physicalIPhone']
size=448*207*4;checked=0;stocks=0;depths=0;rows={}
def raw(n):
 b=(p/n).read_bytes();assert len(b)==size,(n,len(b));return b
def diff(a,b):return sum(a[i:i+4]!=b[i:i+4] for i in range(0,len(a),4))
for row in r['rows']:
 route,label,n=row['route'],row['label'],row['samples'];assert route in range(8) and n in (1,2,4)
 if 'carDiff' in row:continue
 prefix=f'route{route}-{label}-aa{n}';on=raw(prefix+'-on.bgra');off=raw(prefix+'-off.bgra');d=diff(on,off);assert H(on)==row['onSHA256'] and H(off)==row['offSHA256'] and d==row['pixelDiff']
 if label in ('grid','terminal'):assert d==0
 if n==1:
  x=raw(prefix+'-on.depth32');y=raw(prefix+'-off.depth32');a,b=struct.iter_unpack('<f',x),struct.iter_unpack('<f',y)
  assert all(math.isfinite(z[0]) and math.isfinite(w[0]) and 0<=z[0]<=w[0]<=1 for z,w in zip(a,b))
  if d:assert diff(x,y)>0
  else:
   if label in ('grid','terminal'):assert x==y
  depths+=1
 rows[(route,label,n)]=row;checked+=1
for row in r['rows']:
 if 'carDiff' not in row:continue
 route,label=row['route'],row['label'].removesuffix('-stock');assert row['samples']==1 and (route,label,1) in rows
 prefix=f'route{route}-{label}-aa1';a=raw(prefix+'-on.bgra');b=raw(prefix+'-noCar.bgra');assert H(b)==row['noCarSHA256'] and diff(a,b)==row['carDiff']>0;raw(prefix+'-noCar.depth32');stocks+=1
for n in range(8):assert any(row['route']==n and row['pixelDiff']>0 for row in rows.values())
for n in (6,7):
 assert all((n,label,1) in rows for label in ('grid','terminal'))
 assert any(row['route']==n and row['label'].startswith('visible-') and row['samples']==1 and row['pixelDiff']>0 for row in rows.values())
 assert any(row['route']==n and row['label'] in ('seam-before','seam-after') and row['samples']==1 and row['pixelDiff']>0 for row in rows.values())
 assert len([row for row in r['rows'] if row['route']==n and row.get('carDiff',0)>0])>=4
out={'actualGPUReadbacksVerified':True,'routes':8,'actualColorPairsVerified':checked,'actualDepthPairsVerified':depths,'actualStockOmissionPairsVerified':stocks,'actualVisibleNewGhostDepth':True,'actualNewSeamGhostDepth':True,'rawGPUReceiptSHA256':H((p/'RECEIPT.json').read_bytes()),'actualUIKit':False,'actualStage':False,'physicalIPhone':False}
(p/'INDEPENDENT-READBACK.json').write_bytes(C(out));print('EIGHT_ROUTE_INDEPENDENT_ACTUAL_GPU_READBACK_PASS',checked,depths,stocks)
