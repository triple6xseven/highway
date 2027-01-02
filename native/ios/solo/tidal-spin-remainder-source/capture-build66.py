"""Reuse immutable capture-only transforms on the checked Build66 preimages.
The current terrain guard remains authoritative: the inherited plane accessor
returns nil unless the actual current contact agrees exactly with its witness.
"""
from pathlib import Path
import hashlib,sys,subprocess,tempfile
old,graph,witness,surface=map(Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest()
assert H((graph/'TidalSportSession.swift').read_bytes())=='ad3c46078f9601d51e2161405c4e94389db83cc3db85803b6e94574575367424'
assert H((graph/'TidalWorldSurface.swift').read_bytes())=='86a3648cb7fc76e50a8c20d48b20b0b388bb829821e350a93978d2bbd903b983'
with tempfile.TemporaryDirectory() as d:
 d=Path(d)
 for name,oldhash,newhash,out in [('capture.py','57d9990f891b91168ee8d51e8d862d395bf520321629f37656a0c4284091c831','ad3c46078f9601d51e2161405c4e94389db83cc3db85803b6e94574575367424',witness),('surface-overlay.py','39516c9175351a8d6208d710bce96b1620a82febb9ae00de897fda2fee9d1807','86a3648cb7fc76e50a8c20d48b20b0b388bb829821e350a93978d2bbd903b983',surface)]:
  raw=(old/name).read_bytes();assert H(raw)=={'capture.py':'ff71ac65748d905f1eaceeac750a9102572d618056114d750b31a62ccdce2068','surface-overlay.py':'d4a20fb54009561554f77072a4bbc219ddffdbd687c3f04b2fcc0a4679b0efca'}[name];s=raw.decode();assert s.count(oldhash)==1;s=s.replace(oldhash,newhash)
  if name=='capture.py':
   anchor='try live(token);guard !paused else{throw Failure.paused}';assert s.count(anchor)==2;s=s.replace(anchor,'try live(token);lastRefusalDetail=nil;guard !paused else{throw Failure.paused}')
  q=d/name;q.write_text(s);subprocess.run([sys.executable,str(q),str(graph),str(out)],check=True)
