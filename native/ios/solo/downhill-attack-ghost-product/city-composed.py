#!/usr/bin/env python3
"""Replay the independently qualified CityX 1166 witness on composed product sources.
Only adapt the exact scratch test roster to include the new generic objective types.
No modifications to Agent X files, no new City grant, no synthetic collision output.
"""
from pathlib import Path
import hashlib,json,sys
repo,source=map(lambda x:Path(x).resolve(),sys.argv[1:3])
action=sys.argv[3];args=[Path(x).resolve() for x in sys.argv[4:]]
here=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
raw=source.read_bytes();assert H(raw)=='c391a43ebe6cacf4781e28c3e43357f94e70d80ad0d679b019cb540a6b2f7c3e'
s=raw.decode()
def exact(a,b):global s;assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b,1)
exact("ROOT = Path(__file__).resolve().parents[4]","ROOT = Path("+repr(str(repo))+")")
exact("names.append('NativeRideChaseProfile.swift'); flags+=","names+=['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']; flags+=")
exact("py=exact(py,'len(roster)==442','len(roster)==451')","""py=exact(py,'len(roster)==442','len(roster)==453')
    py=exact(py,"names=sorted(selected)+['NativeRideChaseProfile.swift']","names=sorted(selected)+['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']")
    py=exact(py,'len(names)==len(set(names))==270','len(names)==len(set(names))==272')
    py=exact(py,'len(paths)==272 and len({p.name for p in paths})==272','len(paths)==274 and len({p.name for p in paths})==274')""")
exact("require(sys.platform=='darwin' and len(roster(candidate))==451,'actual Apple host required')","require(sys.platform=='darwin' and len(roster(candidate))==453,'actual Apple host required')")
env={'__name__':'city_x_composed','__file__':str(source)};exec(compile(s,str(source),'exec'),env)
g=json.loads((here/'GRAPH.json').read_bytes());candidate=args[0];assert env['graph_sha'](candidate)==g['candidate']
if action=='host':
    env['host_compile'](*args[:4],candidate=True,tail=args[4])
elif action=='gpu':
    env['gpu'](*args)
else:raise ValueError(action)
