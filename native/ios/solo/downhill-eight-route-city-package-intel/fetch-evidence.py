#!/usr/bin/env python3
"""Fetch immutable prior artifact archives by ID, verify exact ZIP digests; never fetch a prior private package or key."""
import hashlib,json,os,pathlib,stat,subprocess,sys,zipfile
from city_evidence import load_pins
assert __debug__ and len(sys.argv)==2
here=pathlib.Path(__file__).resolve().parent; temp=pathlib.Path(sys.argv[1]).resolve(); assert temp.is_dir()
city=load_pins(here)
repo=os.environ['GITHUB_REPOSITORY'];assert repo.lower()=='triple6xseven/highway'
def gh(endpoint):return json.loads(subprocess.check_output(['gh','api','--method','GET',f'repos/{repo}/actions/{endpoint}']))
runpins={53270168212:'9a2507882742766af67d188c34386989070b5765',53271416793:'3810e95128768cb9dd1596375a3c940cc8075756',53274532073:'b6eb497191c8d1c1a1c5383cd51aa660a2136743',53275482460:'ef9989ef4b9f5074e7c9192e8bab92b4d905db98',53280421526:'e485482ddcb153bd059ec31437873683d6684bd1',53281397957:'a42b2c40d4bd25c36e2855d0bbe72d66a037689f',53286236953:'4c6b1a04c1a13cef8e2179d723d900e117f16832',53287619292:'29f8a56ecc8bcce459e2ad86c60d1c679d1f1592',53281755426:'f94d5e864c8f7a58cfd644943b546ace52573a73'}
for role in ('core','union'):
 assert city[role]['run'] not in runpins
 runpins[city[role]['run']]=city[role]['revision']
for rid,rev in runpins.items():
 r=gh(f'runs/{rid}');assert r['id']==rid and r['head_sha']==rev and r['status']=='completed',(rid,rev)
 # Build68 never packaged; only exact successful subjobs below are inherited.
 if rid!=53275482460: assert r['conclusion']=='success',(rid,r['conclusion'])
jobs=[(164969996622,53270168212,'package'),(164972736926,53271416793,'host'),(164973394897,53271416793,'apple-link'),(164973394914,53271416793,'apple-gpu'),(164982754773,53274532073,'source'),(164982920777,53274532073,'physics'),(164982920806,53274532073,'metal'),(164988566748,53275482460,'combined-host'),(164988564445,53275482460,'city-gpu'),(165001806157,53280421526,'combined-host'),(165004788991,53281397957,'metal'),(165020231312,53286236953,'qualified'),(165020330084,53286236953,'combined-host'),(165024635241,53287619292,'paired-host'),(165025078579,53287619292,'apple'),(165005854410,53281755426,'source'),(165006149824,53281755426,'physics'),(165006149704,53281755426,'metal')]
for role in ('core','union'):
 jobs.extend((j['id'],city[role]['run'],j['name'])for j in city[role]['jobs'])
for jid,rid,name in jobs:
 j=gh(f'jobs/{jid}');assert j['id']==jid and j['run_id']==rid and j['head_sha']==runpins[rid] and j['name']==name and j['status']=='completed' and j['conclusion']=='success',(jid,rid,name)
pins=json.loads((here/'EVIDENCE-PINS.json').read_bytes())+city['artifacts']
assert len({p['id']for p in pins})==len(pins) and len({p['destination']for p in pins if p['destination'] is not None})==sum(p['destination'] is not None for p in pins)
def good_name(n):
 p=pathlib.PurePosixPath(n.rstrip('/'));return n and not p.is_absolute() and not any(x in ('.','..','') for x in p.parts) and '\\' not in n and p.as_posix()==n.rstrip('/')
for p in pins:
 a=gh(f'artifacts/{p["id"]}');w=a['workflow_run'];assert a['id']==p['id'] and a['name']==p['name'] and a['size_in_bytes']==p['size'] and a['digest']==p['digest'] and a['expired'] is False and w['id']==p['run'] and w['head_sha']==p['revision']==runpins[p['run']],p['name']
 if p['destination'] is None:
  # Pinned historical encrypted IPA or large original/source proof artifact metadata only. Large original source retrieved by the exact separate action; never fetch a prior private IPA/key here.
  print('RETAINED_ARTIFACT_METADATA_PASS',p['name'],p['id'],flush=True);continue
 dst=temp/p['destination'];aZip=temp/f'pinned-evidence-{p["id"]}.zip';assert not dst.exists() and not aZip.exists()
 url=f'https://api.github.com/repos/{repo}/actions/artifacts/{p["id"]}/zip'
 # Auth header is passed via stdin; curl deliberately strips it at cross-host redirect (no --location-trusted).
 token=os.environ['GH_TOKEN'];assert token and '\n' not in token and '"' not in token
 subprocess.run(['curl','--fail','--silent','--show-error','--location','--proto','=https','--proto-redir','=https','--retry','2','--max-time','360','--output',str(aZip),'--config','-',url],input=f'header = "Authorization: Bearer {token}"\nheader = "Accept: application/vnd.github+json"\n',text=True,check=True)
 assert aZip.stat().st_size==p['size'] and 'sha256:'+hashlib.sha256(aZip.read_bytes()).hexdigest()==p['digest'],p['name']
 with zipfile.ZipFile(aZip) as z:
  rows=z.infolist();assert rows and len({i.filename for i in rows})==len(rows) and all(good_name(i.filename) and not stat.S_ISLNK(i.external_attr>>16) and not i.flag_bits&1 for i in rows) and sum(i.file_size for i in rows)<512*1024*1024 and z.testzip() is None
  dst.mkdir(mode=0o700);z.extractall(dst)
 aZip.unlink();print('PINNED_EVIDENCE_ARCHIVE_PASS',p['name'],p['id'],flush=True)
print('BUILD70_ALL_HISTORICAL_EVIDENCE_PASS',flush=True)
