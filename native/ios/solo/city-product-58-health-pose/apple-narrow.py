"""Actual initial City product scene + one original South206 route, no scope expansion.

Reuse the exact resource/shader/scene recipe. All 5 route tape SHA pins are
retained but only South206 is executed. No new GPU timing claim, no display.
"""
import hashlib,sys
from pathlib import Path
args=sys.argv[1:];check=args[:1]==['--check-plan'];a=args[1:]if check else args;assert len(a)==15
repo=Path(a[0]).resolve();p=repo/'native/ios/solo/city-product-57/apple/apple-scope48.py';b=p.read_bytes()
assert hashlib.sha256(b).hexdigest()=='3e40831f8fde1bc44b227a0cfb9fc0f58a134eae75859b25b71371d4fe9971ef'
s=b.decode()
def rep(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b)
rep("LIGHT_GRAPH='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'","LIGHT_GRAPH='8f7707f31b861dabbec95351a6421431d016039d8e9721cfc6aa5a9102385654'")
# Modify only private test spec loop and aggregate assertion, not scene or resources.
anchor=" env={'__file__':str(P)"
assert s.count(anchor)==1
s=s.replace(anchor,''' assert light
 # probe is local to main; use explicit immutable test source replacements.
 for old,new in [('for spec in specs {','for spec in specs.filter({$0.label=="south206"}) {'),
                 ('ticks==(testLight ? 20769:16211)&&frames+observed==ticks+specs.count','ticks==2321&&frames+observed==ticks+1'),
                 ('ASHLEY_CITY_SCOPE48_ALL_ROUTE_GPU_PASS routes=\\(specs.count)','ASHLEY_HEALTH_POSE_NARROW_GPU_PASS routes=1')]:
  assert probe.count(old)==1,old
  probe=probe.replace(old,new)
'''+anchor)
# __file__ stays at the original Apple fixture folder for exact pin checks.
sys.argv=[str(p),*args]
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__'})
