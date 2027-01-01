"""Portable regeneration of the exactly pinned host-only reef Stage proof."""
from pathlib import Path
import hashlib,sys,subprocess
here=Path(__file__).resolve().parent
repo,graph,owner,work=map(lambda p:Path(p).resolve(),sys.argv[1:])
assert not work.exists()
work.mkdir();(work/'overlay').mkdir()
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def edit(s,a,b):
 assert s.count(a)==1,a;return s.replace(a,b)
helper=repo/'native/ios/solo/city-observed91/StageHostExtension.swift.txt'
raw=pinned(here/'overlay.py','8b05a2364e2fd7191afe516307902865c592f18d20f36ff280722d44cb4c7441').decode()
raw=edit(raw,"Path('/tmp/hwy-city-observed91/StageHostExtension.swift.txt')",f'Path({str(helper)!r})')
(work/'overlay.py').write_text(raw)
for n,h in [('StageChecks.swift','62d02cfdcf653aaa938e5d9fc2a541fd3077d33342ff97c5d7fa5dfcaf69e114'),('SelectionFixture.swift','465c690fc64ed84adab463b07befb7659d998ecf0e36bf816a1b534399e07c8a')]:
 (work/'overlay'/n).write_bytes(pinned(here/'overlay'/n,h))
subprocess.run([sys.executable,'-B',str(work/'overlay.py'),str(graph)],check=True)
for n,h in [('CityPracticeStage.swift','1fb0d96280bc1de667e986bd44fee0848c72e16af0a12c2f11366cd2d4853251'),('CityAsterionSourcePalette.swift','af2126ba159a8d5e1c3894f1241302a68805a747049a8d15beca86d5346a1f25'),('CityStockTerrainContract.swift','0b5fb2621b81c6ff29110aa5924ba3c66c0a2867e76b9795657399888c3fe278')]:
 pinned(work/'overlay'/n,h)
print('REEF91_PORTABLE_HOST_OVERLAY_EXACT_PASS noProductPermission=true',flush=True)
raw=pinned(here/'compile.py','e013342760cbb0f9e61a68f2074dec2f5bb6c21de194904f0f722f5e605844b2').decode()
for old,new in [('/tmp/highway-ashley/native/ios/solo/city-stage-owner-115/compile-stage.py',str(repo/'native/ios/solo/city-stage-owner-115/compile-stage.py')),('/tmp/hwy-city-observed91/hardened',str(graph)),('/tmp/highway-ashley',str(repo)),('/tmp/hwy-swap/owner',str(owner))]:
 expected=2 if old=='/tmp/hwy-city-observed91/hardened' else 1
 assert raw.count(repr(old))==expected
 raw=raw.replace(repr(old),repr(new))
# Code-generation-only check option; actual compilation is the normal path.
if '--plan-only' not in __import__('os').environ.get('REEF91_PREPARE_MODE',''):
 (work/'compile.py').write_text(raw)
 subprocess.run([sys.executable,'-B',str(work/'compile.py')],check=True)
