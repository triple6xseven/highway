"""Exact X41 source capture -> independent X42 diagnostic graph.
No package, app build, signing, installation, or published graph mutation.
"""
from pathlib import Path
from hashlib import sha256
import argparse, json, os, platform, shutil, subprocess, sys, tempfile
Q=Path(__file__).resolve().parent
OLD=Q.parent/'x41-product-graph'
X36=Q.parent/'helios-driving-replay-x36'
X41=Q.parent/'helios-product-session-x41'
OLD_SHA='9014d8f2ed876ba5171442bc3fe9c66d78aec22caa7c59dc407f4fa7056a39a2'
NEW_FLAG='HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC'
REPLACE={'CityGreenStart.swift','CityVehicleSession.swift','CityPracticeStage.swift',
         'UnifiedNativeModeApplication.swift','CityModeStageController.swift'}
ADD='CityHeliosProductBindingX42.swift'
def need(x,message):
    if not x:raise ValueError(message)
def canonical(d):return (json.dumps(d,sort_keys=True,separators=(',',':'))+'\n').encode()
def sha(b):return sha256(b).hexdigest()
def load(path):return json.loads(path.read_bytes())
def rows(directory,ordered):
    need(directory.is_dir() and not directory.is_symlink(),'graph folder unavailable')
    need(len(ordered)==len(set(ordered)) and set(ordered)=={p.name for p in directory.iterdir()},'graph inventory mismatch')
    found=[]
    for n in ordered:
        f=directory/n;need(f.is_file() and not f.is_symlink(),'nonregular graph leaf '+n)
        b=f.read_bytes();found.append({'name':n,'bytes':len(b),'sha256':sha(b)})
    return found
def old_manifest():
    m=load(OLD/'ExpectedGraph.v1.json')
    need(sha(canonical(m))==OLD_SHA,'old receipt drift')
    return m
def verify_prior(root,m):
    need(load(root/'GraphManifest.v1.json')==m,'prior source graph receipt mismatch')
    for tag in ('baseline','union-preserved','candidate'):
        g=m['baseline' if tag=='union-preserved' else tag]
        need(rows(root/tag,[r['name'] for r in g['files']])==g['files'],'prior byte proof mismatch '+tag)
def run(*a):subprocess.run(list(map(str,a)),check=True)
def generate(root,out,m):
    verify_prior(root,m)
    out.mkdir(parents=True,exist_ok=False)
    shutil.copytree(root/'baseline',out/'baseline')
    candidate=out/'candidate';shutil.copytree(root/'candidate',candidate)
    with tempfile.TemporaryDirectory(prefix='x42-binding-owners-') as name:
        tmp=Path(name)
        run(sys.executable,X36/'make-overlays.py',tmp)
        run(sys.executable,X41/'make-product-stage-overlay.py',candidate/'CityPracticeStage.swift',tmp/'CityPracticeStage.swift')
        run(sys.executable,Q/'make-shell-overlays.py',candidate,tmp)
        for owner in REPLACE:shutil.copyfile(tmp/owner,candidate/owner)
    shutil.copyfile(Q/ADD,candidate/ADD)
    old=m['candidate'];names=[r['name'] for r in old['files']]+[ADD]
    current=rows(candidate,names)
    previous={r['name']:r for r in old['files']};new={r['name']:r for r in current}
    need(set(new)-set(previous)=={ADD} and set(previous)-set(new)==set(),'owner add/remove mismatch')
    need({k for k in previous if previous[k]!=new[k]}==REPLACE,'owner replacement mismatch')
    need(sha((candidate/'CityPracticeStage.swift').read_bytes())=='ef17325d71a6f6908c3fb23e8c0c6d78ffdedee54d3ae9c0446210a5b578b554','X41 actual populated stage changed')
    return {'schema':1,'prior_manifest_sha256':OLD_SHA,'base':'374ff5795a0d04923d187716cd58708c8c1cbd8e',
            'default_flags':old['flags'],'diagnostic_flags':old['flags']+[NEW_FLAG],
            'candidate':current,'replaced_owners':sorted(REPLACE),'additive_owners':[ADD],
            'activation':'Explicit private diagnostic only. Renderer gate unavailable; no IPA or package.'}
def verify(out,receipt,m):
    need(load(Q/'ExpectedGraph.v1.json')==receipt,'X42 exact candidate receipt drift')
    need(receipt['prior_manifest_sha256']==OLD_SHA and receipt['default_flags']==m['candidate']['flags'] and
         receipt['diagnostic_flags']==m['candidate']['flags']+[NEW_FLAG],'flag or old source drift')
    need(rows(out/'baseline',[r['name'] for r in m['baseline']['files']])==m['baseline']['files'],'released baseline changed')
    need(rows(out/'candidate',[r['name'] for r in receipt['candidate']])==receipt['candidate'],'X42 candidate byte mismatch')
def check_sdk(out,receipt,m,apple):
    if apple:
        need(platform.system()=='Darwin','Apple SDK requires Darwin')
        xcode=subprocess.check_output(['xcodebuild','-version'],text=True).splitlines()
        need('Xcode 26.6' in xcode and 'Build version 17F113' in xcode,'wrong Apple toolchain')
        need(subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-version'],text=True).strip()=='26.5','wrong iPhoneOS SDK')
        sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    for tag,folder,owners,flags in (
        ('baseline','baseline',m['baseline']['files'],m['baseline']['flags']),
        ('candidate-default','candidate',receipt['candidate'],receipt['default_flags']),
        ('candidate-opt-in','candidate',receipt['candidate'],receipt['diagnostic_flags'])):
        defs=sum((['-D',f] for f in flags),[])
        paths=[out/folder/r['name'] for r in owners]
        if apple:
            run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck',
                '-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',out/('modules-'+tag),*defs,*paths)
            print('X42 actual iPhoneOS typecheck',tag,'PASS')
        else:
            run(os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-swift-version','5',*defs,*paths)
            print('X42 Linux lexical/parser',tag,'PASS (not Apple SDK proof)')
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,help='verified X41 GraphManifest root')
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--verify-existing',action='store_true')
    parser.add_argument('--apple-sdk',action='store_true')
    a=parser.parse_args();out=a.output.resolve();m=old_manifest()
    if a.verify_existing:
        need(a.source is None,'verification does not accept a replacement source')
        receipt=load(out/'BindingGraph.v1.json')
    else:
        need(a.source is not None,'provide exact X41 transferred graph')
        receipt=generate(a.source.resolve(),out,m)
        (out/'BindingGraph.v1.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    verify(out,receipt,m)
    print('X42 exact graph baseline',len(m['baseline']['files']),'X42',len(receipt['candidate']),
          'receipt',sha(canonical(receipt)))
    check_sdk(out,receipt,m,a.apple_sdk)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
