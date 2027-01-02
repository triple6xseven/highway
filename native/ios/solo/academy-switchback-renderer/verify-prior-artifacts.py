#!/usr/bin/env python3
"""Read-only GitHub Actions source-artifact identity gate, no downloads or writes."""
from pathlib import Path
import json,os,urllib.request
here=Path(__file__).resolve().parent;pins=json.loads((here/'PROOF-PINS.json').read_text());repo=os.environ['GITHUB_REPOSITORY'];api=os.environ['GITHUB_API_URL'];token=os.environ['GITHUB_TOKEN']
assert repo=='triple6xseven/highway' and api=='https://api.github.com'
def get(path):
    req=urllib.request.Request(f'{api}/repos/{repo}/{path}',headers={'Authorization':f'Bearer {token}','Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'})
    with urllib.request.urlopen(req,timeout=30)as r:return json.load(r)
checked_runs=set()
for p in pins['actualPriorArtifacts']:
    if p['run'] not in checked_runs:
        run=get(f'actions/runs/{p["run"]}');assert run['id']==p['run'] and run['head_sha']==p['head'] and run['status']=='completed' and run['conclusion']=='success'
        checked_runs.add(p['run']);print('ACADEMY_ACTUAL_PRIOR_RUN_SUCCESS_PIN_PASS',p['run'],p['head'])
    raw=get(f'actions/artifacts/{p["id"]}')
    assert raw['id']==p['id'] and raw['name']==p['name'] and not raw['expired'] and raw['digest']==p['zipDigest']
    assert raw['workflow_run']['id']==p['run'] and raw['workflow_run']['head_sha']==p['head']
    print('ACADEMY_ACTUAL_PRIOR_ARTIFACT_ID_PIN_PASS',p['id'],p['head'],p['zipDigest'])
