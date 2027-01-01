#!/usr/bin/env python3
"""Authentic donor graph and fail-closed rejection tests; never builds an IPA."""
from pathlib import Path
import hashlib,importlib.util,json,shutil,sys,tempfile
D=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('pkg',D/'package60.py');p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
graph,donor,tidal=map(Path,sys.argv[1:]);p.plan(graph,donor,tidal)
def refused(call):
 try:call()
 except AssertionError:return
 raise AssertionError('unsafe plan accepted')
assert p.server_ready(None,None)==(False,None,None)
with tempfile.TemporaryDirectory() as name:
 t=Path(name);bad=t/'bad.ipa';data=donor.read_bytes();bad.write_bytes(data[:-1]+bytes([data[-1]^1]));refused(lambda:p.donor(bad))
 bad_tidal=t/'bad-tidal.zip';actual=tidal.read_bytes();bad_tidal.write_bytes(actual[:-1]+bytes([actual[-1]^1]));refused(lambda:p.verify_tidal_apple(bad_tidal))
 clone=t/'graph';shutil.copytree(graph,clone)
 f=clone/'CityX44StreetPlacements.swift';original=f.read_bytes();f.write_bytes(original+b'\n');refused(lambda:p.verify_graph(clone));f.write_bytes(original);p.verify_graph(clone)
 bad_server=t/'incomplete-server-readiness.json';bad_server.write_text('{"schema":"highway-native-ride-live-readiness-v1","authorizedDeployment":false}')
 refused(lambda:p.server_ready(bad_server,None));refused(lambda:p.server_ready(None,'0'*64));refused(lambda:p.server_ready(bad_server,'0'*64));refused(lambda:p.server_ready(bad_server,p.sha(bad_server.read_bytes())))
 # Not an invented valid receipt: explicit incomplete evidence must not enter assembly.
 rejected=t/'incomplete-link-pins.json';rejected.write_text('{"workflowRunConclusion":"in_progress"}')
 missing=t/'never-created';out=t/'never-created-output'
 refused(lambda:p.assemble(graph,donor,missing,missing,rejected,tidal,missing,out));assert not out.exists()
 assert p.server_ready(None,None)==(False,None,None)
 print('BUILD60_TIDAL_OUTSKIRTS_PLAN_NEGATIVES_PASS tamperedDonor=true tamperedTidalEvidence=true tamperedSource=true missingOrIncompleteServer=4 unverifiedLink=true exactRestored=true noIPA=true controls=8')
