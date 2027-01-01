#!/usr/bin/env python3
"""Exact nonoverlapping 5-owner health candidate + qualified 2 pose owners.
Usage [--check-plan] HEALTH_GRAPH POSE_OVERLAY [FRESH_OUTPUT]. No common checkout writes."""
from pathlib import Path
import hashlib,json,sys
args=sys.argv[1:];check=args[:1]==['--check-plan'];args=args[1:]if check else args;assert len(args)==(2 if check else 3)
health,pose=map(lambda p:Path(p).resolve(),args[:2]);sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:p.read_bytes()for p in health.iterdir()};digest=lambda f:sha((json.dumps({n:sha(b)for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode());assert len(files)==344 and digest(files)=='15cb9558c1f62531cc2492e03012250b7450bd8af8ee928c4a45082bfe28004e'
old={'CityVehiclePose.swift':'6468683c4c0a90b5f9d2e491bdeeea8c5ce5f23f69e2a626aaef51dce807d355','CityAdvancedVehiclePoseBinding.swift':'847b15d544fe59cc94e8b7450037208159b6174400c60526218ef86d7e2c723c'}
new={'CityVehiclePose.swift':'c47278570938fe08aa0734198e437db75cf7f57617a5638b3b630cab6c59b076','CityAdvancedVehiclePoseBinding.swift':'c9358dc9dc343ebd4a0059833c279945d2ace7875ae43e29ed6d2ed1a4eb8779'}
assert {p.name for p in pose.iterdir()}==set(new)
for n in old:
 assert sha(files[n])==old[n],n
 b=(pose/n).read_bytes();assert sha(b)==new[n],n;files[n]=b
assert digest(files)=='8f7707f31b861dabbec95351a6421431d016039d8e9721cfc6aa5a9102385654'
if not check:
 out=Path(args[2]).resolve();assert not out.exists() and health not in out.parents and pose not in out.parents;out.mkdir();[(out/n).write_bytes(b)for n,b in files.items()]
print('POSE_HEALTH_COMPOSE_PLAN',digest(files),'sources=344 priorHealthOwners=5 poseOwners=2 noOwnerOverlap=true noIPA=true actualProductActivation=false')
