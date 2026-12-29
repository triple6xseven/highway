"""Exact X42 source graph -> X43 same-Stage render bridge source only."""
from pathlib import Path
from hashlib import sha256
import argparse,importlib.util,json,os,platform,shutil,subprocess,sys,tempfile
Q=Path(__file__).resolve().parent
X42=Q.parent/'helios-product-binding-x42'
OLD_SHA='32117412434a2d403bd7e1e7f5f4b03f16b8bbfb2b91782526c7d1786237deea'
CHANGED={'CityPracticeStage.swift','CityHeliosControlledSourceView.swift','CityHeliosProductBindingX42.swift'}
ADD='CityHeliosRenderResourcesX43.swift'
def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def sha(b):return sha256(b).hexdigest()
def need(x,message):
    if not x:raise ValueError(message)
def load(p):return json.loads(p.read_bytes())
def run(*a):subprocess.run(list(map(str,a)),check=True)
sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location('x42join',X42/'join-binding-graph.py')
x42=importlib.util.module_from_spec(spec);spec.loader.exec_module(x42)
def original():
    old=load(X42/'ExpectedGraph.v1.json');need(sha(canonical(old))==OLD_SHA,'prior X42 receipt drift')
    baseline=x42.old_manifest();return old,baseline
def generate(source,out,old,baseline):
    need(load(source/'BindingGraph.v1.json')==old,'prior captured receipt changed')
    x42.verify(source,old,baseline)
    out.mkdir(parents=True,exist_ok=False)
    shutil.copytree(source/'baseline',out/'baseline');folder=out/'candidate';shutil.copytree(source/'candidate',folder)
    with tempfile.TemporaryDirectory(prefix='x43-owners-') as name:
        tmp=Path(name)
        for script,owner in [('make-stage-bridge.py','CityPracticeStage.swift'),('make-palette-overlay.py','CityHeliosControlledSourceView.swift'),('make-binding-host-overlay.py','CityHeliosProductBindingX42.swift')]:
            run(sys.executable,Q/script,folder/owner,tmp/owner);shutil.copyfile(tmp/owner,folder/owner)
    shutil.copyfile(Q/ADD,folder/ADD)
    candidate=x42.rows(folder,[r['name'] for r in old['candidate']]+[ADD])
    a={r['name']:r for r in old['candidate']};b={r['name']:r for r in candidate}
    need(set(b)-set(a)=={ADD} and set(a)-set(b)==set() and {n for n in a if a[n]!=b[n]}==CHANGED,'unexpected owner changes')
    return {'schema':1,'base':'30e784efd9a676519fb8994695ed15dfe292a144','prior_sha256':OLD_SHA,
            'candidate':candidate,'default_flags':old['default_flags'],'diagnostic_flags':old['diagnostic_flags'],
            'replaced_owners':sorted(CHANGED),'additive_owners':[ADD],
            'activation':'No new run/visual permission, no package, no shader or app activation. Real same Stage typed join required.'}
def verify(out,receipt,old,baseline):
    need(receipt==load(Q/'ExpectedGraph.v1.json'),'unexpected exact X43 graph receipt')
    need(receipt['prior_sha256']==OLD_SHA and receipt['default_flags']==old['default_flags'] and receipt['diagnostic_flags']==old['diagnostic_flags'],'old flags drift')
    need(x42.rows(out/'baseline',[r['name'] for r in baseline['baseline']['files']])==baseline['baseline']['files'],'released graph drift')
    need(x42.rows(out/'candidate',[r['name'] for r in receipt['candidate']])==receipt['candidate'],'X43 source bytes changed')
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path);parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--verify-existing',action='store_true');parser.add_argument('--apple-sdk',action='store_true')
    a=parser.parse_args();out=a.output.resolve();old,baseline=original()
    if a.verify_existing:
        need(a.source is None,'no replacement source during verify');receipt=load(out/'RenderGraph.v1.json')
    else:
        need(a.source is not None,'provide exact X42 capture');receipt=generate(a.source.resolve(),out,old,baseline)
        (out/'RenderGraph.v1.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    verify(out,receipt,old,baseline)
    print('X43 graph candidate',len(receipt['candidate']),'receipt',sha(canonical(receipt)))
    x42.check_sdk(out,receipt,baseline,a.apple_sdk)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
