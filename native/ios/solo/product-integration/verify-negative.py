#!/usr/bin/env python3
"""Reject wrong ownership, test sources, unsafe paths and nonidentical audio reuse."""
import copy,importlib.util,json,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('assemble',HERE/'assemble.py');a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
rows=json.loads((HERE/'ExtraSources.v1.json').read_text())['sources']
plan=Path(sys.argv[1]).resolve();receipt=json.loads((plan/'SourceProductReceipt.json').read_text());full={p.name:p.read_bytes() for p in (plan/'Sources').iterdir()};base={n:b for n,b in full.items() if n not in receipt['added']}
a.need(len(base)==236 and a.sha(a.canonical({n:a.sha(b) for n,b in base.items()}))==a.BASE236,'wrong prior graph')
a.need(a.add_extras(dict(base),rows)==(receipt['added'],receipt['identicalReused']),'positive manifest drift')
checks=0
def refuse(rs,src=base,repo=a.REPO):
 global checks
 try:a.add_extras(dict(src),rs,repo)
 except ValueError:checks+=1;return
 raise AssertionError('unsafe source inventory accepted')
def modify(i,k,v):
 r=copy.deepcopy(rows);r[i][k]=v;return r
refuse(rows[:-1]);refuse(modify(1,'path',rows[0]['path']));refuse(modify(0,'path','native/ios/other/Bad.swift'));refuse(modify(0,'path','native/ios/solo/events/../events/Academy.swift'))
refuse(modify(0,'sha256','0'*64));refuse(modify(0,'bytes',0));refuse(modify(0,'reuse',True));ai=next(i for i,r in enumerate(rows) if r['reuse']);refuse(modify(ai,'reuse',False))
corrupt=dict(base);audio=Path(rows[ai]['path']).name;corrupt[audio]+=b'\n';refuse(rows,corrupt)
r=copy.deepcopy(rows);r[0]['unexpected']=True;refuse(r)
with tempfile.TemporaryDirectory(prefix='hwy-product-neg-') as name:
 root=Path(name)
 for r in rows:
  p=root/r['path'];p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(a.regular(a.REPO,r['path']))
 def changed(path,content):
  r=copy.deepcopy(rows);r[0]={'path':path,'bytes':len(content),'sha256':a.sha(content),'reuse':False};p=root/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(content);return r
 b=b'@main struct ForeignApplication {}\n';refuse(changed('native/ios/solo/events/NewApp.swift',b),repo=root)
 b=b'import Foundation\n';refuse(changed('native/ios/solo/events/tests/Bad.swift',b),repo=root);refuse(changed('native/ios/solo/events/OtherChecks.swift',b),repo=root)
 # Different path, same Swift basename competes with an existing owner.
 refuse(changed('native/ios/solo/events/'+audio,base[audio]),repo=root)
 path=rows[0]['path'];p=root/path;p.unlink();p.symlink_to(a.REPO/path);refuse(rows,repo=root)
print('ASHLEY_UNIFIED_PRODUCT_NEGATIVES_PASS refusals='+str(checks)+' actualManifest=true')
