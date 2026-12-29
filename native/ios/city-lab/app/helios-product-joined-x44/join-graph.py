"""Exact X43 physical + render + optional native visual-resource graph."""
from pathlib import Path
from hashlib import sha256
import argparse,importlib.util,json,shutil,subprocess,sys,tempfile
Q=Path(__file__).resolve().parent
PHYSICAL=Q.parent/'helios-product-physical-x43'
RENDER=Q.parent/'helios-product-render-bridge-x43'
CITY=Q.parent.parent
PHYS_SHA='4f762681b6fe11c75a07ec3a0583f27bc58763398bd777694bb1c7712563c705'
RENDER_SHA='8c6644bb8d553b6baff363c1cd9133193d0d55fe23d3afb98869bc93f66d64a5'
VISUAL=[
(CITY/'frame/helios-product-glow-x42/CityBuildingGlow.swift','001939e20753c87c3a01bfb2401f2928507bf084d02cccef542f4afe87902ba9'),
(CITY/'frame/helios-product-skyrail-relic-x42/CityHeliosRailRelic.swift','d126717511e05384b0651fab4a9dc2d6df3be122d5b2a27c915cbf7ff1b0ffc3'),
(CITY/'package/helios-product-visual-assets-x43/CityHeliosVisualResourcesX43.swift','7c43db4bc6e04d8d88af6272da327ad8fb11d6ec0ac8ea90e074fe19a330a2ff')]
def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def sha(b):return sha256(b).hexdigest()
def need(x,message):
    if not x:raise ValueError(message)
def load(p):return json.loads(Path(p).read_bytes())
def run(*a):subprocess.run(list(map(str,a)),check=True)
sys.dont_write_bytecode=True
def module(path,name):
    spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
physical=module(PHYSICAL/'join-physical-graph.py','physical43')
render=module(RENDER/'join-render-graph.py','render43')
compose=module(Q/'compose-owners.py','compose')
def originals():
    p=load(PHYSICAL/'ExpectedGraph.v1.json');r=load(RENDER/'ExpectedGraph.v1.json')
    need(sha(canonical(p))==PHYS_SHA and sha(canonical(r))==RENDER_SHA,'X43 prior receipt drift')
    beforeP,baseP=physical.prior();beforeR,baseR=render.original()
    need(beforeP==beforeR and baseP==baseR['baseline'],'unmatched source lineages')
    need(p['default_flags']==r['default_flags'] and p['diagnostic_flags']==r['diagnostic_flags'],'old flags differ')
    return p,r,beforeP,baseP,baseR
def generate(pRoot,rRoot,out,p,r,before,base,baseFull):
    need(load(pRoot/'PhysicalGraph.v1.json')==p and load(rRoot/'RenderGraph.v1.json')==r,'unreviewed graph receipt')
    physical.verify(pRoot,p,before,base);render.verify(rRoot,r,before,baseFull)
    out.mkdir(parents=True,exist_ok=False)
    shutil.copytree(pRoot/'baseline',out/'baseline');candidate=out/'candidate';shutil.copytree(pRoot/'candidate',candidate)
    # The independent render candidate's Stage is NOT copied. Reapply the
    # actual exact transform to the exact physical14 Stage. No last-writer
    # collision, no hand-written substitute, no changed physical source.
    with tempfile.TemporaryDirectory(prefix='x44-composed-') as name:
        d=Path(name)
        compose.stage(candidate/'CityPracticeStage.swift',d/'CityPracticeStage.swift')
        compose.reverse_stage(rRoot/'candidate/CityPracticeStage.swift',d/'CityPracticeStage.swift')
        compose.binder(candidate/'CityHeliosProductBindingX43.swift',d/'CityHeliosProductBindingX43.swift')
        compose.resources(rRoot/'candidate/CityHeliosRenderResourcesX43.swift',d/'CityHeliosRenderResourcesX43.swift')
        for f in d.iterdir():shutil.copyfile(f,candidate/f.name)
    # Only nonintersecting evaluated render owner deltas are copied.
    for n in ('CityHeliosControlledSourceView.swift','CityHeliosProductBindingX42.swift'):
        shutil.copyfile(rRoot/'candidate'/n,candidate/n)
    for path,digest in VISUAL:
        need(sha(path.read_bytes())==digest,'unreviewed visual loader owner '+path.name)
        need(not (candidate/path.name).exists(),'visual owner collision '+path.name)
        shutil.copyfile(path,candidate/path.name)
    names=[v['name'] for v in p['candidate']]+['CityHeliosRenderResourcesX43.swift']+[v[0].name for v in VISUAL]
    rows=physical.rows(candidate,names)
    prev={v['name']:v for v in p['candidate']};actual={v['name']:v for v in rows}
    renderRows={v['name']:v for v in r['candidate']}
    changed={k for k in prev if prev[k]!=actual[k]}
    need(changed=={'CityPracticeStage.swift','CityHeliosProductBindingX43.swift','CityHeliosProductBindingX42.swift','CityHeliosControlledSourceView.swift'},'unexpected X43 physical owner changed')
    need(actual['CityHeliosProductBindingX42.swift']==renderRows['CityHeliosProductBindingX42.swift'] and actual['CityHeliosControlledSourceView.swift']==renderRows['CityHeliosControlledSourceView.swift'],'unreviewed renderer nonintersecting delta')
    return {'schema':1,'base':'ec5add3f573fa263bf6162bc2562c1ef4ee79b00','physical_sha256':PHYS_SHA,'render_sha256':RENDER_SHA,
            'default_flags':p['default_flags'],'diagnostic_flags':p['diagnostic_flags'],'candidate':rows,
            'replaced_physical_owners':sorted(changed),'additive_owners':names[len(prev):],
            'activation':'One actual Stage, no second drawable/command owner. Explicit optional visual resources only; no Resume grant, app, IPA or GPU claim.'}
def verify(out,receipt,p,r,base):
    need(receipt==load(Q/'ExpectedGraph.v1.json'),'unexpected exact joined receipt')
    need(receipt['physical_sha256']==PHYS_SHA and receipt['render_sha256']==RENDER_SHA and receipt['default_flags']==p['default_flags'] and receipt['diagnostic_flags']==p['diagnostic_flags'],'source or flags drift')
    need(physical.rows(out/'baseline',[v['name'] for v in base['files']])==base['files'],'published baseline drift')
    need(physical.rows(out/'candidate',[v['name'] for v in receipt['candidate']])==receipt['candidate'],'joined graph bytes mismatch')
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--physical',type=Path);parser.add_argument('--render',type=Path);parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--verify-existing',action='store_true');parser.add_argument('--apple-sdk',action='store_true')
    a=parser.parse_args();out=a.output.resolve();p,r,before,base,baseFull=originals()
    if a.verify_existing:
        need(a.physical is None and a.render is None,'verification cannot replace source');receipt=load(out/'JoinedGraph.v1.json')
    else:
        need(a.physical is not None and a.render is not None,'provide exact independent X43 captures')
        receipt=generate(a.physical.resolve(),a.render.resolve(),out,p,r,before,base,baseFull)
        (out/'JoinedGraph.v1.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    verify(out,receipt,p,r,base)
    print('X44 joined graph baseline',len(base['files']),'candidate',len(receipt['candidate']),'receipt',sha(canonical(receipt)))
    physical.check_sdk(out,receipt,base,a.apple_sdk)
if __name__=='__main__':
    try:main()
    except(ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
