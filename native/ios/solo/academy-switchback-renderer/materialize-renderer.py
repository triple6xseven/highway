#!/usr/bin/env python3
import hashlib,json,shutil,sys,tempfile
from pathlib import Path
here=Path(__file__).parent.resolve();base,physics,visual,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);M=json.loads((here/'PRIVATE-GRAPH.json').read_text());H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();scan=lambda d:{p.name:H(p.read_bytes())for p in d.glob('*.swift')}
assert not out.exists() and all(x!=out and x not in out.parents for x in (base,physics,visual,here));assert base.is_dir() and physics.is_dir() and visual.is_dir()
old=scan(base);assert len(old)==M['baseLeaves'] and H(C(old))==M['base']
replace={p.name:p for p in (physics/'Academy.swift',physics/'GroundedPassSession.swift',visual/'SoloHighwayRoute.swift',visual/'SoloHighwaySceneryPlan.swift',visual/'SoloHighwayLifePlan.swift',here/'NativeAcademyRenderDomain.swift',here/'SwitchbackSceneMetal.swift')}
assert set(replace)==set(M['changed']) and all(H(p.read_bytes())==M['changed'][name]for name,p in replace.items())
out.parent.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory(prefix='.academy-render-',dir=out.parent)as tmp:
 work=Path(tmp)/'selected';work.mkdir()
 for n in old:shutil.copyfile(replace.get(n,base/n),work/n)
 for n in set(replace)-set(old):shutil.copyfile(replace[n],work/n)
 actual=scan(work);assert len(actual)==M['candidateLeaves'] and H(C(actual))==M['candidate'] and scan(base)==old
 work.rename(out)
print('PRIVATE_SWITCHBACK_ENCODER_GRAPH_MATERIALIZED',M['candidate'],len(actual),'stageIntegration=false productActivation=false')
