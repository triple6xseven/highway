#!/usr/bin/env python3
"""Only establish exact inherited Metal input identity after an actual green core proof."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
here=Path(__file__).resolve().parent;base,graph,plan,proof,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();p=json.loads((here/'GRAPH.json').read_bytes())
def roster(d):return {x.name:H(x.read_bytes())for x in d.glob('*.swift')}
b,r=roster(base),roster(graph);assert len(b)==len(r)==460 and H(C(b))==p['base'] and H(C(r))==p['candidate'] and set(b)==set(r) and {n:v for n,v in r.items()if b[n]!=v}==p['overlayLeaves']
a=json.loads(plan.read_bytes());q=json.loads(proof.read_bytes());assert a['graph']==q['sourceGraph']==p['base'] and q['actualGPU'] and not q['drawablePresented'] and not q['actualUIKit'] and not q['physicalIPhone'] and q['nativeCloseOffscreenFrames']==6 and q['rerunDefaultWest147Frames']==29 and q['gpuPlanSHA256']==H(plan.read_bytes())
assert len(a['actualSwiftPins'])==274 and 'HIGHWAY_CITY_CLOSE_CHASE_SOURCE'in a['flags'] and not set(p['overlayLeaves'])&set(a['actualSwiftPins'])
assert all(r[n]==b[n]==v for n,v in a['actualSwiftPins'].items()if n in r and n!='CityPracticeStage.swift') and r['CityPracticeStage.swift']==b['CityPracticeStage.swift']
out.write_bytes(C({'baseMetalGraph':p['base'],'selectedHUDGraph':p['candidate'],'samePinnedMetalInputs':True,'actualPriorProofSHA256':H(proof.read_bytes()),'actualPriorPlanSHA256':H(plan.read_bytes()),'actualPriorOffscreenFrames':35,'freshGPUExecutionOnHUDGraph':False,'actualUIKit':False,'physicalIPhone':False,'productActivation':False}));print('CITY_CAMERA_HUD_METAL_INPUT_REUSE_VERIFIED',flush=True)
