#!/usr/bin/env python3
"""Independent source-pack reproducibility and rejection of changed provenance."""
import tempfile,subprocess,sys,json
from pathlib import Path
src,prior,out=map(Path,sys.argv[1:])
export=Path(__file__).with_name('export.py')
def call(s,p,o,ok):
 r=subprocess.run([sys.executable,str(export),str(s),str(p),str(o)],capture_output=True)
 assert (r.returncode==0)==ok,(r.returncode,r.stdout,r.stderr)
with tempfile.TemporaryDirectory() as d:
 d=Path(d)
 call(src,prior,d/'repeat',True)
 for name in ['collision.bin','collision.json']:
  assert (d/'repeat'/name).read_bytes()==(out/name).read_bytes()
 for field in ['unknown','numeric','membership','shape','encoding','prior']:
  s=src;p=prior
  if field=='prior':
   p=d/'changed-prior';p.write_bytes(prior.read_bytes()+b' ')
  else:
   s=d/('changed-'+field)
   w=json.loads(src.read_bytes())
   if field=='unknown':w['streetRecords'][0]['unknown']=True
   elif field=='numeric':w['streetRecords'][0]['mass']+=1
   elif field=='membership':w['tiles'][0]['contactBins'][0]=[]
   elif field=='shape':next(o for o in w['staticRecords'] if 'orchidStem' in o)['orchidStem']['tip']=0.1
   if field=='encoding':s.write_bytes(src.read_bytes()+b' ')
   else:s.write_bytes(json.dumps(w).encode())
  o=d/('out-'+field);call(s,p,o,False);assert not o.exists()
print('ASHLEY_CITY_FULL_COLLISION_EXPORT_PASS deterministic=true unknownNumericMembershipShapeEncodingPriorRefused=6')
