#!/usr/bin/env python3
import gzip,hashlib,json,sys
from pathlib import Path
import numpy as np
H=lambda b:hashlib.sha256(b).hexdigest()
root,out=map(Path,sys.argv[1:]);rec=json.loads((root/'gl-diag-receipt.json').read_bytes());assert H((root/'gl-diag-receipt.json').read_bytes())=='51eadad2c936d400c22eb463a8f32c9dd4033f0dc1d12dd6e98774a67f4b8684'
rows=[]
for k in ['north-spine-5691','west-lateral-12783']:
 rr=next(x for x in rec['rows'] if x['key']==k and x['mode']=='A')
 b=gzip.decompress((root/k/'A-shade.raw.gz').read_bytes());i=gzip.decompress((root/k/'A-primitive.raw.gz').read_bytes());assert H(b)==rr['hashes']['shade'] and H(i)==rr['hashes']['primitive'];a=np.frombuffer(b,'<f4').reshape(-1,4);ids=np.frombuffer(i,'<u4');occ=np.flatnonzero(ids>0);v=a[occ];rgb=v[:,:3].astype('f8');alpha=v[:,3:4];bg=np.array([5,10,19])/255
 pre=np.clip(rgb,0,1)*alpha+bg*(1-alpha);post=np.clip(rgb*alpha+bg*(1-alpha),0,1);potential=np.abs(pre-post).max(axis=1)
 order=np.argsort(potential);positive=order[potential[order]>0];inrange=np.flatnonzero(((rgb>=0)&(rgb<=1)).all(axis=1));negative=np.flatnonzero((rgb<0).any(axis=1));selected=[('maxPotential',positive[-1]),('secondPotential',positive[-2]),('medianPotential',positive[len(positive)//2]),('smallPotential',positive[0]),('normalInRange',inrange[len(inrange)//2]),('negative',negative[0])]
 for label,j in selected:
  if any(r['key']==k and r['pixelIndex']==int(occ[j]) for r in rows):continue
  q=int(occ[j]);rows.append({'key':k,'label':label,'pixelIndex':q,'x':q%986,'y':q//986,'primitive':int(ids[q]),'shadeBits':a[q].view('<u4').tolist(),'clampOrderPotentialMaxLSB':float(potential[j]*255)})
assert len(rows)>=10 and len(rows)<=12
out.write_text(json.dumps({'sourceDiagnosticReceiptSHA':H((root/'gl-diag-receipt.json').read_bytes()),'sourceOnlyFixedInput':True,'samples':rows},sort_keys=True,indent=2)+'\n');print('WHALE_BLEND_SAMPLES',len(rows),H(out.read_bytes()))
