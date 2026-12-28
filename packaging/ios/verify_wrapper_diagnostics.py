"""Verify the real bundled-app diagnostic journal on a disposable simulator.

This gate requires genuine wrapper provenance and observed real navigation and
game rendering readiness. It is not a physical-device performance test.
"""
import argparse
import json
from pathlib import Path
import re

LIMIT = 256 * 1024
KINDS = {'launch','active','inactive','foreground','background','memoryWarning','thermal','navigationPolicy','navigationStart',
         'navigationFinish','navigationFailed','provisionalFailed','webProcessTerminated','nativeTimerGap',
         'webEvalWaiting','webEvalSlow','webEvalFailed','webSample','exportOpened'}
FAILURES = {'navigationFailed','provisionalFailed','webEvalFailed'}
DELAYS = {'nativeTimerGap','webEvalWaiting','webEvalSlow'}
STATUS = {'ready','hidden','starting','reportError','wrongOrigin'}
PHASES = {'menu','drive','split','garage','pause','settings','events','room','academy','touge','results','passResult','lessonResult','other'}
TIMINGS = {'timings':180,'fps100':100_000,'callbacks100':100_000,**dict.fromkeys(('frameP50','frameP95','frameP99','frameMax','simP95','submitP95','gpuP95'),6_000_000)}
COUNTERS = {'draws':1_000_000,'triangles':100_000_000,'width':16_384,'height':16_384,'loadLevel':100,'targetFPS':1000,'reportCost':6_000_000}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def integer(value, low, high):
    return type(value) is int and low <= value <= high


def web_sample(web):
    require(isinstance(web, dict) and web.get('status') in STATUS, 'Invalid web status')
    if web['status'] != 'ready':
        require(set(web) == {'status'}, 'Unexpected non-ready web payload')
        return
    require(web.get('phase') in PHASES and set(web) <= {'status','phase','lost',*TIMINGS,*COUNTERS}, 'Unexpected ready web payload')
    require('lost' not in web or type(web['lost']) is bool, 'Invalid graphics loss flag')
    for key, limit in {**TIMINGS, **COUNTERS}.items():
        require(key not in web or integer(web[key], int(key=='timings'), limit), 'Out-of-range web sample')
    require((web.get('phase') in ('drive','split') and 'timings' in web) or not (web.keys() & TIMINGS.keys()), 'Stale or parked driving timings')


def session(s):
    require(isinstance(s, dict) and set(s)=={'revision','events','dropped'}, 'Unexpected diagnostic session fields')
    r=s['revision']
    require(isinstance(r,dict) and set(r)=={'game','wrapper'} and all(isinstance(v,str) and re.fullmatch('[0-9a-f]{40}',v) for v in r.values()), 'Invalid revision')
    require(integer(s['dropped'],0,2**63-1) and isinstance(s['events'],list) and len(s['events'])<=256, 'Unbounded diagnostic events')
    previous=0
    for e in s['events']:
        require(isinstance(e,dict) and e.get('kind') in KINDS and integer(e.get('ms'),previous,2**31-1), 'Invalid ordered event')
        previous=e['ms']; kind=e['kind']
        if kind=='webSample':
            require(set(e)=={'ms','kind','web'}, 'Unexpected sample event fields')
            web_sample(e['web'])
        elif kind in FAILURES:
            require(e.get('error') in {'network','webKit','cancelled','other'}, 'Unexpected error category')
            if e['error']=='other': require(set(e)=={'ms','kind','error'}, 'Unexpected free-form error data')
            else: require(set(e)=={'ms','kind','error','value'} and integer(e.get('value'),-10000,10000), 'Invalid error code')
        elif kind=='thermal' or kind in DELAYS:
            require(set(e)=={'ms','kind','value'} and integer(e.get('value'),0,4 if kind=='thermal' else 2**31-1), 'Invalid diagnostic value')
        else: require(set(e)=={'ms','kind'}, 'Unexpected lifecycle event fields')


def unique_object(items):
    d={}
    for key,value in items:
        require(key not in d,'Duplicate diagnostic field')
        d[key]=value
    return d


def reject_constant(value):
    raise ValueError('Nonfinite diagnostic number')


def verify(path, game, wrapper):
    with Path(path).open('rb') as file:
        raw=file.read(LIMIT+1)
    require(0<len(raw)<=LIMIT,'Unbounded diagnostic journal')
    d=json.loads(raw,object_pairs_hook=unique_object,parse_constant=reject_constant)
    require(isinstance(d,dict) and d.get('schema')==1 and type(d['schema']) is int and {'schema','current'} <= d.keys() <= {'schema','current','previous'},'Unknown diagnostic journal schema')
    session(d['current'])
    if 'previous' in d: session(d['previous'])
    c=d['current']
    require(c['revision']=={'game':game,'wrapper':wrapper},'Wrong diagnostic build provenance')
    kinds={event['kind'] for event in c['events']}
    require({'launch','active','navigationPolicy','navigationStart','navigationFinish','thermal'}<=kinds,'Missing real navigation/lifecycle/thermal event')
    require(not (kinds & {'navigationFailed','provisionalFailed','webProcessTerminated'}), 'Unexpected navigation failure or process termination during startup')
    ready=[event['web'] for event in c['events'] if event['kind']=='webSample' and event['web']['status']=='ready' and event['web'].get('phase')=='menu' and event['web'].get('lost') is False and integer(event['web'].get('draws'),1,1_000_000)]
    require(ready,'No ready rendered menu sample from installed diagnostic controller')
    return {'schema':1,'events':len(c['events']),'readySamples':len(ready),'provenance':c['revision'],'bytes':len(raw),'result':'ready'}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('journal',type=Path)
    parser.add_argument('game_sha')
    parser.add_argument('wrapper_sha')
    args=parser.parse_args()
    try:
        print(json.dumps(verify(args.journal,args.game_sha,args.wrapper_sha),sort_keys=True))
    except (OSError,ValueError,TypeError,KeyError) as error:
        parser.exit(1,f'Diagnostic journal not qualified: {error}\n')
