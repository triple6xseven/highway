"""Require a genuine listening/WS positive control on either side of both
native attempts. Classify only observed stages; fail on a successful native
WebSocket or missing evidence. The diagnostic catch may explain the runtime,
but no server cause can be inferred from a missing server event.
"""
import json,re,sys
from pathlib import Path
assert __debug__
PHASES=['control-before','native-exact','native-diagnostic','control-after']
def load_events(text):
 rows=[json.loads(line[len('PROBE_EVENT '):]) for line in text.splitlines() if line.startswith('PROBE_EVENT ')]
 listener=[r for r in rows if r['event']=='listener']
 assert len(listener)==1 and rows[0]==listener[0] and listener[0]['address']=='127.0.0.1' and listener[0]['websockVersion']=='16.0'
 assert 0<listener[0]['port']<65536
 accepts={};seen=set();prior=-1
 for r in rows[1:]:
  assert r['event'] in {'tcpAccept','tcpClose','httpRequest','httpResponse','wsOpen','wsDirectorySent','wsMessage','wsHeartbeatSent','wsClose'}
  phase=r['phase'];i=r['id'];assert phase in PHASES and type(i)==int and i>0
  if r['event']=='tcpAccept':
   assert i not in accepts and r['loopback'] is True
   accepts[i]=phase
   order=PHASES.index(phase);assert order>=prior;prior=order
  else:assert accepts.get(i)==phase
  if r['event']!='wsMessage':
   k=(i,r['event']);assert k not in seen;seen.add(k)
 return rows[1:]
def control(rows,phase,log):
 parsed=[json.loads(l[len('REAL_PROBE_CONTROL_PASS '):]) for l in log.splitlines() if l.startswith('REAL_PROBE_CONTROL_PASS ')]
 assert parsed==[dict(phase=phase,opened=1,ready=1,rooms=1,heart=1,closed=1)]
 events=[r for r in rows if r['phase']==phase]
 names=[r['event'] for r in events]
 expected={'tcpAccept','httpRequest','httpResponse','wsOpen','wsDirectorySent','wsMessage','wsHeartbeatSent','wsClose','tcpClose'}
 assert len(events)==len(expected) and set(names)==expected,(phase,names)
 req=next(r for r in events if r['event']=='httpRequest')
 endpoint='gcontrolbefore' if phase=='control-before' else 'gcontrolafter'
 assert req['path']=='/v1/'+'0'*32+'/'+endpoint
 assert req['origin']==['https://triple6xseven.github.io']
 assert next(r for r in events if r['event']=='httpResponse')['status']==101
 assert next(r for r in events if r['event']=='wsDirectorySent')['rooms']==1
 assert next(r for r in events if r['event']=='wsMessage')['heartbeat'] is True
 return 1
def native(rows,phase,log):
 state=[l for l in log.splitlines() if l.startswith('NATIVE_REAL_LOOPBACK ')]
 assert len(state)==1 and re.fullmatch(r'NATIVE_REAL_LOOPBACK ready=0 rooms=0 ended=Optional\(.*\.RelaySocketTransport\.EndReason\.socketFailure\)',state[0]),state
 assert log.splitlines().count('actual ended socketFailure')==1
 assert 'actual relay ready' not in log and 'unexpected opaque' not in log
 events=[r for r in rows if r['phase']==phase]
 assert not any(r['event'].startswith('ws') for r in events),'actual native WebSocket accepted, must qualify separately'
 tcp=[r for r in events if r['event']=='tcpAccept']
 requests=[r for r in events if r['event']=='httpRequest']
 responses=[r for r in events if r['event']=='httpResponse']
 assert len(requests)<=len(tcp) and len(responses)<=len(requests)
 assert {r['id'] for r in events if r['event']=='tcpClose'}=={r['id'] for r in tcp},'actual accepted native TCP connection did not retire'
 assert {r['id'] for r in responses}<={r['id'] for r in requests}<={r['id'] for r in tcp}
 assert all(r['status']!=101 for r in responses)
 assert all(r['path']=='/v1/'+'0'*32+'/gloopback' for r in requests)
 assert all(r['origin']==['highway-native://localhost'] for r in requests)
 if not tcp:stage='NO_TCP_ACCEPT_OBSERVED'
 elif not requests:stage='TCP_ACCEPT_OBSERVED_NO_PARSED_HTTP'
 elif not responses:stage='HTTP_REQUEST_OBSERVED_NO_RESPONSE'
 else:stage='HTTP_UPGRADE_REFUSAL_OBSERVED'
 errors=[l for l in log.splitlines() if l.startswith('NATIVE_SOCKET_ERROR ')]
 if phase=='native-diagnostic':
  assert len(errors)==1
  m=re.fullmatch(r'NATIVE_SOCKET_ERROR phase=(receive|write) domain=(\S+) code=(-?\d+)',errors[0])
  assert m,errors
  error={'catchSite':m[1],'domain':m[2],'code':int(m[3])}
 else:
  assert not errors;error=None
 return {'stage':stage,'tcpAccepted':len(tcp),'parsedHTTP':len(requests),'httpResponses':[r['status'] for r in responses],
         'actualConnectionHeaders':[r['connection'] for r in requests],
         'actualUpgradeHeaders':[r['upgrade'] for r in requests],
         'nativeWebSocketOpened':False,'state':'socketFailure','ready':0,'rooms':0,'diagnosticError':error}
def prove(events,before,after,exact,diag):
 rows=load_events(events);a=control(rows,'control-before',before);b=control(rows,'control-after',after)
 return {'sameListenerGenuineControls':a+b,'nativeExact':native(rows,'native-exact',exact),'nativeDiagnostic':native(rows,'native-diagnostic',diag),'noProductionChange':True,'noProductActivation':True,'appleResult':False}
if __name__=='__main__':
 assert len(sys.argv)==7
 p=list(map(Path,sys.argv[1:]));assert not p[-1].exists()
 receipt=prove(*[q.read_text() for q in p[:5]])
 data=json.dumps(receipt,sort_keys=True,separators=(',',':'))
 p[-1].write_text(data+'\n')
 print('NATIVE_REAL_LOOPBACK_NEGATIVE_PASS '+data)
