#!/usr/bin/env python3
"""Pin exact prior successful source/host, prior true SDK+MSL steps and terminal previous simulator."""
from pathlib import Path
import json,os,urllib.request
here=Path(__file__).resolve().parent;P=json.loads((here/'PRIOR-PINS.json').read_bytes())
api=os.environ['GITHUB_API_URL'];repo=os.environ['GITHUB_REPOSITORY'];token=os.environ['GITHUB_TOKEN']
assert api=='https://api.github.com' and repo=='triple6xseven/highway'
def get(path):
    req=urllib.request.Request(f'{api}/repos/{repo}/{path}',headers={'Authorization':f'Bearer {token}','Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'})
    with urllib.request.urlopen(req,timeout=30)as r:return json.load(r)
for p in P['runs']:
    run=get(f'actions/runs/{p["id"]}');assert run['id']==p['id'] and run['head_sha']==p['head']
    jobs=get(f'actions/runs/{p["id"]}/jobs?filter=latest')['jobs']
    for j in p['jobs']:
        assert sum(x['id']==j['id'] and x['name']==j['name'] and x['status']=='completed' and x['conclusion']=='success' for x in jobs)==1
        print('ACTUAL_PRIOR_EXACT_JOB_PIN_PASS',p['id'],j['id'],j['name'],p['head'])
    for a in p['artifacts']:
        raw=get(f'actions/artifacts/{a["id"]}');assert raw['id']==a['id'] and raw['name']==a['name'] and not raw['expired'] and raw['digest']==a['digest'];assert raw['workflow_run']['id']==p['id'] and raw['workflow_run']['head_sha']==p['head']
        print('ACTUAL_PRIOR_EXACT_ARTIFACT_PIN_PASS',a['id'],p['head'],a['digest'])
    if 'terminalAppleSteps' in p:
        q=p['terminalAppleSteps'];matches=[x for x in jobs if x['id']==q['job'] and x['name']==q['name']];assert len(matches)==1;job=matches[0]
        # Never contend with the previous actual simulator. Its real SDK and
        # shader steps must have passed; its UIKit outcome is separately
        # observed, not borrowed or replaced by an offscreen score.
        assert job['status']=='completed','Previous actual Stage simulator is still running; no concurrent new Apple witness'
        for step in q['requireSuccess']:
            assert sum(x['number']==step['number'] and x['name']==step['name'] and x['status']=='completed' and x['conclusion']=='success' for x in job['steps'])==1
        stage=q['freshLifecycleNotBorrowed'];xs=[x for x in job['steps'] if x['number']==stage['number'] and x['name']==stage['name']];assert len(xs)==1 and xs[0]['status']=='completed'
        print('PRIOR_ACTUAL_DEVICE_SDK_AND_SHADER_STEPS_PASS',q['job'],'priorSimulatorConclusion',xs[0]['conclusion'],'new full real Stage and camera-stamped lifecycle still required')
assert P['priorStageUITerminalBeforeNewWitness'] and P['priorStageUIResultNotBorrowed'] and not P['productActivation']
print('PRIOR_EXACT_SOURCE_AND_HOST_AND_DEVICE_SDK_PINS_PASS_NOT_NEW_APPLE_OR_PRODUCT')
