#!/usr/bin/env python3
"""Prior exact successful artifacts and actual terminal Apple camera Stage; not current product authority."""
from pathlib import Path
import hashlib,json,os,subprocess,sys,urllib.request
here=Path(__file__).resolve().parent;p=json.loads((here/'PRIOR-PINS.json').read_bytes());api=os.environ['GITHUB_API_URL'];repo=os.environ['GITHUB_REPOSITORY'];token=os.environ['GITHUB_TOKEN']
assert __debug__ and api=='https://api.github.com' and repo=='triple6xseven/highway' and len(sys.argv)==3
prior=Path(sys.argv[1]).resolve();assert prior.is_dir()
H=lambda b:hashlib.sha256(b).hexdigest()
assert subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD^'],text=True).strip()==p['previousOuterRevision'] and subprocess.check_output(['git','-C',str(here),'rev-parse','HEAD^^'],text=True).strip()==p['baseRevision']
assert p['previousCameraStageSuccessRequired'] and p['priorStageUITerminalBeforeNewWitness'] and p['priorStageUIResultNotBorrowed'] and not p['productActivation']
assert H((here/'HOST-PROOF.json').read_bytes())==p['localHostProofSHA256']
h=json.loads((here/'HOST-PROOF.json').read_bytes());g=json.loads((here/'GRAPH.json').read_bytes());assert h['sourceGraph']==g['priorPrivateGraph'] and g['actualPriorComposedHost'] and not g['actualPrivateHost'] and g['actualFocusedMenuPolicyHost'] and H((here/'HOST-INPUTS.json').read_bytes())==h['hostInputsSHA256'] and H((here/'HOST-LOCAL-OUTPUT.txt').read_bytes())==h['retainedLogicalOutputSHA256'] and not h['actualAppleSDK'] and not h['actualUIKit'] and not h['productActivation'];assert h['actualCityComparisons']==599711 and h['actualAcademyOriginalFrames']==11027 and h['actualAcademyArrowsLessons']==8 and h['actualAcademyProgressMask']==255
assert {r['id']for r in p['runs']}=={53294950536,53293096697,53288179225,53294744635,53297540406}
focus=json.loads((here/'MENU-POLICY-HOST-PROOF.json').read_bytes());assert H((here/'MENU-POLICY-HOST-PROOF.json').read_bytes())==p['menuPolicyHostProofSHA256'] and H((here/'MENU-POLICY-HOST-OUTPUT.txt').read_bytes())==p['menuPolicyLocalOutputSHA256'] and focus['baselineGraph']==g['priorPrivateGraph'] and focus['candidateGraph']==g['candidateGraph'] and focus['fixedModelSHA256']==g['menuPolicyRepair']['after'] and not focus['productActivation'] and not focus['actualProductApp']
assert focus['results']['closed-baseline']['exit']==focus['results']['pure-product-policy-baseline']['exit']==1 and focus['results']['closed-corrected']['exit']==focus['results']['pure-product-policy-corrected']['exit']==0 and focus['results']['pure-product-policy-baseline']['actualPublicationOffers']==focus['results']['pure-product-policy-corrected']['actualPublicationOffers']==8 and focus['results']['pure-product-policy-baseline']['actualPublicationVisible']==0 and focus['results']['pure-product-policy-corrected']['actualPublicationVisible']==8
def get(path):
 req=urllib.request.Request(f'{api}/repos/{repo}/{path}',headers={'Authorization':f'Bearer {token}','Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'})
 with urllib.request.urlopen(req,timeout=30)as r:return json.load(r)
for v in p['runs']:
 run=get(f'actions/runs/{v["id"]}');assert run['id']==v['id'] and run['head_sha']==v['head'] and run['status']=='completed' and run['conclusion']=='success'
 jobs=get(f'actions/runs/{v["id"]}/jobs?filter=latest')['jobs']
 for j in v['jobs']:
  assert sum(x['id']==j['id'] and x['name']==j['name'] and x['status']=='completed' and x['conclusion']=='success'for x in jobs)==1
  print('ACTUAL_PRIOR_EXACT_JOB_PIN_PASS',v['id'],j['id'],j['name'],v['head'])
 for a in v['artifacts']:
  raw=get(f'actions/artifacts/{a["id"]}');assert raw['id']==a['id'] and raw['name']==a['name'] and not raw['expired'] and raw['digest']==a['digest'];assert raw['workflow_run']['id']==v['id'] and raw['workflow_run']['head_sha']==v['head']
  print('ACTUAL_PRIOR_EXACT_ARTIFACT_PIN_PASS',a['id'],v['head'],a['digest'])
 if v['id']==53297540406:
  assert v['head']=='73f360223ff830aa2551356bb157542d0ae2bea6' and v['actualSimulatorGraph']==p['previousCameraGraph']
  matches=[j for j in jobs if j['id']==165055848667 and j['name']=='apple'];assert len(matches)==1;job=matches[0]
  assert job['status']=='completed' and job['conclusion']=='success'
  for step in v['actualAppleSteps']:
   assert sum(x['number']==step['number'] and x['name']==step['name'] and x['status']=='completed' and x['conclusion']=='success'for x in job['steps'])==1
  pins=v['actualAppleReceiptSHA256'];assert {q.relative_to(prior).as_posix():H(q.read_bytes())for q in prior.rglob('*')if q.is_file()}==pins
  a,b,c=(json.loads((prior/n).read_bytes())for n in ['academy-camera-sdk/SDK-RECEIPT.json','academy-camera-ui/UIKIT-PROCESS-RECEIPT.json','academy-camera-ui/UIKIT-WITNESS-RECEIPT.json'])
  assert a['qualificationRevision']==b['sourceRevision']==c['sourceRevision']==v['head'] and a['exactDeviceSourceRevision']==b['exactDeviceSourceRevision']==c['exactDeviceSourceRevision']==g['academyRevision'] and a['sourceGraph']==b['deviceGraph']==c['deviceGraph']==g['academyGraph'] and a['selectedCount']==c['sourceCount']==479 and a['actualAppleSDKTypecheck'] and not a['actualDeviceLink'] and not a['productActivation']
  assert b['graph']==c['graph']==p['previousCameraGraph'] and b['cameraProof']==c['cameraProof'] and c['actualSDKReceiptSHA256']==pins['academy-camera-sdk/SDK-RECEIPT.json'] and c['independentOriginalCameraTraceSHA256']=='23ccf59099d6fe99a79fb4ee607496748d81bb31223a46d736ff04d64b74324b'
  for x in (b,c):
   assert all(x[n] is True for n in ('ok','actualApplicationStageController','actualCameraStampedDrawable','actualSimulatorMTKViewGPUCompletedDrawable','actualUIKitSimulator','foregroundActive','applicationActive')) and all(x[n] is False for n in ('actualPhysicalPresentedTime','physicalIPhone','physicalTouch','productActivation','productAppStarted'))
   stamps=x['cameraProof'];i,r,f=(stamps[n]for n in ('initial','retried','returned'));assert i['generation']!=r['generation']==f['generation'] and len({v['submission']for v in stamps.values()})==3 and all(v['tick']==0 and v['width']>v['height']>0 for v in stamps.values())
  assert not c['actualCameraPixelsCompared'] and not c['physicalDisplayClaim'] and not c['packageCreated'] and not c['releaseQualified']
  print('ACTUAL_PREVIOUS_SOURCE_CAMERA_STAGE_FINISHED_SUCCESS_BEFORE_NEW_REAL_OUTER_QUALIFICATION',len(pins),'exact prior device/process/runner receipts, no current product authority')
# No repeat can start before the actual preceding outer run is terminal.
# Verify its exact result and partial technical receipts, not an inferred failure.
priorOuter=p['previousOuterTerminal'];run=get(f'actions/runs/{priorOuter["run"]}');assert run['id']==priorOuter['run']==53301876205 and run['head_sha']==priorOuter['head']==p['previousOuterRevision'] and run['status']=='completed' and run['conclusion']==priorOuter['conclusion']=='failure'
jobs=get(f'actions/runs/{priorOuter["run"]}/jobs?filter=latest')['jobs'];match=[j for j in jobs if j['id']==priorOuter['appleJob']==165069436967 and j['name']=='apple'];assert len(match)==1;job=match[0];assert job['status']=='completed' and job['conclusion']=='failure'
for step in priorOuter['steps']:
 assert sum(x['number']==step['number'] and x['name']==step['name'] and x['status']=='completed' and x['conclusion']==step['conclusion']for x in job['steps'])==1
artifact=priorOuter['artifact'];raw=get(f'actions/artifacts/{artifact["id"]}');assert raw['id']==artifact['id'] and raw['name']==artifact['name'] and raw['expired'] is False and raw['digest']==artifact['digest'] and raw['workflow_run']['id']==priorOuter['run'] and raw['workflow_run']['head_sha']==priorOuter['head']
outer=Path(sys.argv[2]).resolve();pins=priorOuter['receiptSHA256'];assert {q.relative_to(outer).as_posix():H(q.read_bytes())for q in outer.rglob('*')if q.is_file()}==pins
sdk=json.loads((outer/priorOuter['sdkPath']).read_bytes());assert sdk['actualAppleSDKTypecheck'] and sdk['sourceGraph']==g['priorPrivateGraph'] and sdk['qualificationRevision']==priorOuter['head'] and not sdk['productActivation']
process=json.loads((outer/priorOuter['processPath']).read_bytes());assert process['ok'] is False and process['actualUIKitSimulator'] and process['foregroundActive'] and process['applicationActive'] and process['orientation'] in (3,4) and not process['actualApplicationStageController'] and not process['actualOuterMenuPath'] and process['graph']==priorOuter['priorSimulatorGraph'] and process['sourceRevision']==priorOuter['head'] and process['error']==priorOuter['actualProcessError'] and not process['productActivation'] and not process['actualPhysicalPresentedTime']
print('PREVIOUS_REAL_OUTER_FAILURE_EXACT_RECEIPT_VERIFIED_WITH_FOCUSED_BEFORE_AFTER_MODEL_CORRECTION_NOT_NEW_APPLE_OR_PRODUCT')
