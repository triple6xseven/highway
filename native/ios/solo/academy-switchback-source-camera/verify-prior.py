#!/usr/bin/env python3
"""Require actual exact-hash completed source/host jobs, not pending Apple or package success."""
import json,os,urllib.request
from pathlib import Path
here=Path(__file__).resolve().parent;P=json.loads((here/'PRIOR-PINS.json').read_text())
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
  raw=get(f'actions/artifacts/{a["id"]}')
  assert raw['id']==a['id'] and raw['name']==a['name'] and not raw['expired'] and raw['digest']==a['digest']
  assert raw['workflow_run']['id']==p['id'] and raw['workflow_run']['head_sha']==p['head']
  print('ACTUAL_PRIOR_EXACT_ARTIFACT_PIN_PASS',a['id'],p['head'],a['digest'])
assert P['priorStageAppleNotAsserted'] and not P['productActivation']
print('PRIOR_ACADEMY_STAGE_SOURCE_AND_HOST_PINNED_NOT_APPLE_STAGE')
