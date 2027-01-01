#!/usr/bin/env python3
"""Seal actual independently verified live synthetic evidence locally only.
This tool never deploys, queries D1, sends requests or creates an IPA.
Requires explicit integrator attestations after real execution/inspection.
"""
from pathlib import Path
import importlib.util,json,sys
D=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('pkg',D/'package59-log.py');p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
facts,out=map(Path,sys.argv[1:]);assert not out.exists()
attestation=json.loads(p.read_real(facts,16_384))
assert set(attestation)=={'authorizedLiveProbeExecutionVerified','pinnedLinuxFoundationWireClientExecutionVerified','independentD1ReadbackVerified','independentLiveVersionRollbackVerified','serverFacts'}
assert all(attestation[k] is True for k in ('authorizedLiveProbeExecutionVerified','pinnedLinuxFoundationWireClientExecutionVerified','independentD1ReadbackVerified','independentLiveVersionRollbackVerified'))
r=attestation['serverFacts'];assert set(r)=={'schema','linkSourceRevision','graphSHA256','endpoint','workerSHA256','schemaSQLSHA256','entrySHA256','preservedLegacySHA256','priorDeploymentID','productionDeploymentID','productionVersionID','authorizationVerified','serverDeploymentVerified','nativeRouteEnabled','liveD1SchemaVerified','liveRateLimitVerified','existingWebRouteParityVerified','anonymousReadDenied'}
files={'payload.json','request-plan.json','first-ack.json','first-ack-raw.json','retry-ack.json','retry-ack-raw.json','d1-readback.json','live-version.json'}
raw={n:p.read_real(out.parent/n,16_384) for n in files};ack=json.loads(raw['first-ack.json']);retry=json.loads(raw['retry-ack.json']);d1=json.loads(raw['d1-readback.json'])
c={'authorized':True,'syntheticOnly':True,'signedApp':False,'physicalIPhone':False,'actualLinuxFoundation':True,'actualRequestFromPinnedWire':True,'wireSourceSHA256':p.WIRE_SHA,'probeSourceSHA256':p.PROBE_SHA,'sourceGraphSHA256':p.GRAPH,'bundleID':p.BUNDLE,'build':p.BUILD,'endpoint':p.ENDPOINT,'httpStatus':ack['httpStatus'],'ackReceipt':ack['receipt'],'ackSerial':ack['serial'],'ackStored':ack['stored'],'reportSHA256':p.sha(raw['payload.json']),'d1ReadbackSHA256':p.sha(d1['payload'].encode()),'d1Receipt':d1['receipt'],'d1Serial':d1['seq'],'retryAckSerial':retry['serial'],'evidenceFiles':{n:p.sha(raw[n]) for n in files}}
p.live_linux_evidence(out,r,c)
r['unsignedFoundationSyntheticRoundTrip']=c
# A temporary exclusive sibling file checks the same gate before committing.
import tempfile
with tempfile.NamedTemporaryFile(dir=out.parent,prefix='.verify-readiness-',delete=True) as f:
 f.write(p.pretty(r));f.flush();assert p.server_ready(Path(f.name),p.sha(p.pretty(r)))[2]=='live-linux-foundation-synthetic-test-only'
with out.open('xb') as f:f.write(p.pretty(r))
print('LINUX_FOUNDATION_LIVE_AVAILABILITY_SEALED sha='+p.sha(out.read_bytes())+' signedApp=false physicalIPhone=false unsignedTestOnly=true noIPA=true')
