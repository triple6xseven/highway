from pathlib import Path
import hashlib,json,sys
p=Path(sys.argv[1]);here=Path(__file__).resolve().parent;H=lambda b:hashlib.sha256(b).hexdigest()
raw=(p/'MANIFEST.json').read_bytes();assert raw==(here/'ORIGINAL-MANIFEST.json').read_bytes() and H(raw)=='80ee91b720725f9234c69cd9b5d845c72bde610d29b574888132fd775f094786'
m=json.loads(raw);assert len(m['cases'])==17 and sum(x['ticks'] for x in m['cases'])==207999
for o in [m['negatives'],*[c[k] for c in m['cases'] for k in ('artifact','tape') if c[k]]]:
 f=p/o['file'];assert f.parent==p and f.stat().st_size==o['bytes'] and H(f.read_bytes())==o['sha256'],f.name
print('TRIAL_ORIGINAL_FIXTURES_PINNED',len(m['cases']),207999,H(raw))
