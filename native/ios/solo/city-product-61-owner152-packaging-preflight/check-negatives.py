#!/usr/bin/env python3
"""Source-only negative controls. Never constructs a candidate IPA or ACK."""
from pathlib import Path
import copy,json,shutil,sys,tempfile
import preflight as f
repo,base,candidate,donorpath,archive,prior=map(Path,sys.argv[1:]);expected=f.preflight(repo,base,candidate,donorpath,archive,prior)
def refused(call):
 try:call()
 except AssertionError:return
 raise AssertionError('unsafe preflight accepted')
p,_,data,_,m,_=f.donor(repo,donorpath);inv=dict(m['resources']);fresh=archive.read_bytes();future={**inv,f.NEW_LEAF:{'bytes':len(fresh),'sha256':f.sha(fresh)}};flags=list(f.PREREQ)+[f.PRODUCT_FLAG]
refused(lambda:f.atomic_pair(flags,49,inv,inv));refused(lambda:f.atomic_pair(f.PREREQ,48,future,inv))
for flag in f.PREREQ:refused(lambda:f.atomic_pair([v for v in flags if v!=flag],49,future,inv))
refused(lambda:f.atomic_pair(flags,48,inv,inv));foreign={**future,'Foreign.json':{'bytes':1,'sha256':'0'*64}};refused(lambda:f.atomic_pair(flags,49,foreign,inv))
corrupt=copy.deepcopy(future);corrupt[f.NEW_LEAF]['sha256']='0'*64;refused(lambda:f.atomic_pair(flags,49,corrupt,inv))
refused(lambda:f.archive_delta(data[p.PREFIX+'CityHeliosPhysicalAssetsX44/terrain-asterion-48.json'],fresh[:-1]+bytes([fresh[-1]^1])))
with tempfile.TemporaryDirectory() as name:
 root=Path(name);bad=root/'damaged.ipa';raw=donorpath.read_bytes();bad.write_bytes(raw[:-1]+bytes([raw[-1]^1]));refused(lambda:f.donor(repo,bad))
 clone=root/'graph';shutil.copytree(candidate,clone);leaf=clone/'NativeRideLogSend.swift';before=leaf.read_bytes();leaf.write_bytes(before+b'\n');refused(lambda:f.source_plan(repo,base,clone));leaf.write_bytes(before)
 # The authentic prior enabled receipt is deliberately NOT a fresh current
 # carry-forward receipt for Build61; no invented positive readiness input.
 refused(lambda:f.current_server_transfer(repo,base,candidate,prior,prior,f.PRIOR_READINESS,'0'*39+'1'))
 assert f.preflight(repo,base,clone,donorpath,archive,prior)==expected
print('BUILD61_RESOURCE_PREFLIGHT_NEGATIVES_PASS controls=13 badFlagPairs=7 badResourceMaps=2 tamperedArchive=true tamperedDonor=true tamperedWire=true priorReadinessNotCurrent=true exactRestored=true noAssembly=true')
