from pathlib import Path
import hashlib,json,subprocess,sys
p=Path(sys.argv[1]);here=Path(__file__).parent
e=json.loads((here/'APPLE-EVIDENCE.json').read_bytes());h=lambda b:hashlib.sha256(b).hexdigest()
assert e['workflowRun']==53180319565 and e['actualArtifact']==18419015003 and e['actualArtifactSHA256']=='0469ed325ed360a578bb946a49a5383d4ef44a62ceb1b9f77ddb5d3c0275e666'
actual={str(x.relative_to(p)):{'bytes':x.stat().st_size,'sha256':h(x.read_bytes())}for x in p.rglob('*')if x.is_file()and not x.is_symlink()}
assert actual==e['files'] and len(actual)==20
assert (p/'outskirts/receipt.json').read_bytes()==(here/'TIDAL-ACTUAL-RECEIPT.json').read_bytes()
assert (p/'tidal-outskirts.log').read_bytes()==(here/'TIDAL-ACTUAL-RESULT.txt').read_bytes()
subprocess.run([sys.executable,'-B',str(here.parent/'tidal-outskirts-source/verify-apple.py'),str(p/'outskirts')],check=True)
print('TIDAL_HEALTH_LOG_AUTHENTIC_APPLE_EVIDENCE_PASS rawFiles=20 physicalDevice=false')
