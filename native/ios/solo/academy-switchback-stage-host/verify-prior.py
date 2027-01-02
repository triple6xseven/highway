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
  print('ACTUAL_SOURCE_HOST_JOB_PIN_PASS',p['id'],j['id'],j['name'],p['head'])
 for a in p['artifacts']:
  raw=get(f'actions/artifacts/{a["id"]}')
  assert raw['id']==a['id'] and raw['name']==a['name'] and not raw['expired'] and raw['digest']==a['digest']
  assert raw['workflow_run']['id']==p['id'] and raw['workflow_run']['head_sha']==p['head']
  print('ACTUAL_PRIOR_SOURCE_HOST_ARTIFACT_PIN_PASS',a['id'],p['head'],a['digest'])
assert not P['appleRequired'] and P['appleNotAsserted'] and not P['productActivation']

# Exact previously completed separate Apple encoder; this lane neither
# executes Metal nor upgrades that immutable offscreen receipt into Stage,
# drawable, installed-app or phone proof.
a=P['separateActualAppleEncoder']
run=get(f'actions/runs/{a["run"]}');assert run['head_sha']==a['head']
jobs=get(f'actions/runs/{a["run"]}/jobs?filter=latest')['jobs']
assert sum(x['id']==a['job'] and x['name']==a['jobName'] and x['status']=='completed' and x['conclusion']=='success' for x in jobs)==1
raw=get(f'actions/artifacts/{a["artifact"]}')
assert raw['id']==a['artifact'] and raw['name']==a['name'] and raw['digest']==a['digest'] and not raw['expired']
assert raw['workflow_run']['id']==a['run'] and raw['workflow_run']['head_sha']==a['head']
assert a['actualOffscreen'] and not a['actualUIKitStage'] and not a['productActivation']
print('SEPARATE_PRIOR_ACTUAL_OFFSCREEN_APPLE_ENCODER_PIN_PASS',a['job'],a['artifact'],a['head'],'notUIKitStage')
