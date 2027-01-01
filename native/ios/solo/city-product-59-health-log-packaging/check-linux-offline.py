#!/usr/bin/env python3
"""Verify genuine no-network outputs cannot enable the server flag."""
from pathlib import Path
import importlib.util,json,sys,tempfile
D=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('pkg',D/'package59-log.py');p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
root,wire=map(Path,sys.argv[1:]);assert p.sha(p.read_real(wire))==p.WIRE_SHA and p.sha(p.read_real(D/'LinuxSyntheticWireProbe.swift'))==p.PROBE_SHA
assert {q.name for q in root.iterdir()}=={'payload.json','request-plan.json'}
body=p.read_real(root/'payload.json');assert len(body)==323 and p.sha(body)==p.SYNTHETIC_PAYLOAD_SHA
plan=json.loads(p.read_real(root/'request-plan.json'));assert plan['signedApp'] is False and plan['physicalIPhone'] is False and plan['liveRequestPerformed'] is False and plan['syntheticOnly'] is True and p.uuid_ok(plan['receipt'])
assert plan['endpoint']==p.ENDPOINT and plan['httpMethod']=='POST' and plan['contentType']=='application/json' and plan['sourceGraphSHA256']==p.GRAPH
# A real prepared-only plan is not a server-readiness proof (no ACK, D1,
# live deployment or user-authorized request). No fabricated positive data.
try:p.server_ready(root/'request-plan.json',p.sha((root/'request-plan.json').read_bytes()))
except AssertionError:pass
else:raise AssertionError('offline plan enabled upload')
assert p.server_ready(None,None)==(False,None,None)
print('LINUX_FOUNDATION_SYNTHETIC_OFFLINE_PASS exactOriginalWire=true exactProbe=true payloadBytes=323 noNetwork=true preparedOnlyNotReadiness=true physicalIPhone=false')
