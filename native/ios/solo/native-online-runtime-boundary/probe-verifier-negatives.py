"""Offline verifier branch tests using actual prior local receipt.
Mutated rows test the verifier only; they are not new network observations.
"""
from pathlib import Path
import importlib.util,json,sys
assert __debug__ and len(sys.argv)==2
d=Path(sys.argv[1])
p=Path(__file__).with_name('verify-probe.py')
spec=importlib.util.spec_from_file_location('probe_verify',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
args=[(d/n).read_text() for n in ('probe.log','probe-before.log','probe-after.log','native.log','native-diagnostic.log')]
assert m.prove(*args)==json.loads((d/'PROBE-RESULT.json').read_text())
events=m.load_events(args[0]);listener=[l for l in args[0].splitlines() if l.startswith('PROBE_EVENT ')][0]
def render(rows):return listener+'\n'+'\n'.join('PROBE_EVENT '+json.dumps(r,sort_keys=True,separators=(',',':')) for r in rows)+'\n'
def reject(name,mut):
 try:m.prove(*mut)
 except (AssertionError,ValueError,KeyError):return name
 raise AssertionError('unsafe verifier accepted '+name)
names=[]
bad=list(args);bad[1]='';names.append(reject('missing before positive client',bad))
bad=list(args);bad[2]='';names.append(reject('missing after positive client',bad))
bad=list(args);bad[0]=render([r for r in events if not(r['phase']=='control-before' and r['event']=='wsHeartbeatSent')]);names.append(reject('missing actual control server heartbeat',bad))
# Extra native success is unconditionally a failure, even if native UI
# emitted no ready packet; it is not the previously observed negative.
bad=list(args)
first=next(r for r in events if r['phase']=='native-exact' and r['event']=='tcpAccept')
bad[0]=render(events+[{'event':'wsOpen','id':first['id'],'phase':'native-exact'}]);names.append(reject('native WS opened',bad))
bad=list(args);bad[3]=bad[3].replace('ready=0','ready=1');names.append(reject('native ready emitted',bad))
bad=list(args);bad[4]='\n'.join(l for l in bad[4].splitlines() if not l.startswith('NATIVE_SOCKET_ERROR '));names.append(reject('missing diagnostic error witness',bad))
bad=list(args);bad[0]=render(events+[first]);names.append(reject('duplicated actual socket ID',bad))
bad=list(args);bad[0]=render([r for r in events if not(r['phase']=='native-exact' and r['event']=='tcpClose')]);names.append(reject('native accepted TCP not retired',bad))
bad=list(args);bad[0]=render([dict(r,status=101) if r['phase']=='native-exact' and r['event']=='httpResponse' else r for r in events]);names.append(reject('native HTTP upgrade accepted',bad))
bad=list(args);bad[0]=render([dict(r,origin=['https://triple6xseven.github.io']) if r['phase']=='native-exact' and r['event']=='httpRequest' else r for r in events]);names.append(reject('unexpected native HTTP origin',bad))
# This deliberately constructed absence exercises the classification branch
# only. It is not evidence that the earlier Swift6.4.3 job behaved this way.
bad=list(args);bad[0]=render([r for r in events if not r['phase'].startswith('native-')])
p=m.prove(*bad)
assert p['nativeExact']['stage']==p['nativeDiagnostic']['stage']=='NO_TCP_ACCEPT_OBSERVED'
assert p['nativeExact']['parsedHTTP']==0 and p['nativeExact']['httpResponses']==[]
print('PROBE_VERIFIER_NEGATIVES_PASS count='+str(len(names))+' rejected='+repr(names)+' noTCPSyntheticBranchOnly=true noNewNetworkClaim=true')
