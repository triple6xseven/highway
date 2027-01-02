#!/usr/bin/env python3
import pathlib,json,hashlib,sys
src=pathlib.Path(sys.argv[1]);out=pathlib.Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=False);raw=(src/'MANIFEST.json').read_bytes();assert hashlib.sha256(raw).hexdigest()=='e4e5de61ce777938872324e9186e88a0bb755393bf86c5897adda5b807007484';m=json.loads(raw);m['trialCases']=m.pop('cases');m['negativeCases']=[];assert len(m['trialCases'])==4 and all(c['index']==6 for c in m['trialCases']);
for c in m['trialCases']:
 for key in ['artifact','tape']:
  a=c[key]
  if a:
   f=src/a['file'];assert hashlib.sha256(f.read_bytes()).hexdigest()==a['sha256'];(out/a['file']).symlink_to(f.resolve())
(out/'MANIFEST.json').write_text(json.dumps(m)+'\n')
