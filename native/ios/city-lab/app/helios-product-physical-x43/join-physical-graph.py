"""Generate/verify prospective exact X43 physical Stage product graph.

The captured baseline and X42 shell/binder remain unchanged. X43 adds
no new flags or shell activation. Actual Apple SDK check is explicit.
"""
from pathlib import Path
from hashlib import sha256
import argparse,json,os,platform,shutil,subprocess,sys,tempfile
Q=Path(__file__).resolve().parent
OLD=Q.parent/'helios-product-binding-x42'
WORLD=Q.parent.parent/'world'
PHYSICAL=WORLD/'helios-tile132-qualification-x42'
PREV='32117412434a2d403bd7e1e7f5f4b03f16b8bbfb2b91782526c7d1786237deea'
BASE='9014d8f2ed876ba5171442bc3fe9c66d78aec22caa7c59dc407f4fa7056a39a2'
ADD='CityHeliosProductBindingX43.swift'
REPLACE={'CityTileArchive.swift','CityGroundedWallResponse.swift','CityVehicleSession.swift',
         'CityGreenStart.swift','CityCheckpoint.swift','CityHeliosAdmission.swift','CityPracticeStage.swift'}
def need(x,msg):
    if not x:raise ValueError(msg)
def canon(m):return (json.dumps(m,sort_keys=True,separators=(',',':'))+'\n').encode()
def sha(b):return sha256(b).hexdigest()
def load(path):return json.loads(Path(path).read_bytes())
def rows(directory,names):
    need(directory.is_dir() and not directory.is_symlink(),'graph folder unavailable')
    need(len(names)==len(set(names)) and set(names)=={p.name for p in directory.iterdir()},'graph inventory mismatch')
    found=[]
    for n in names:
        f=directory/n;need(f.is_file() and not f.is_symlink(),'nonregular graph leaf '+n)
        b=f.read_bytes();found.append({'name':n,'bytes':len(b),'sha256':sha(b)})
    return found
def prior():
    old=load(OLD/'ExpectedGraph.v1.json');base=load(Q.parent/'x41-product-graph'/'ExpectedGraph.v1.json')
    need(sha(canon(old))==PREV and sha(canon(base))==BASE,'prior receipt drift')
    return old,base['baseline']
def verify_prior(root,old,base):
    need(load(root/'BindingGraph.v1.json')==old,'X42 prior source receipt mismatch')
    for folder,g in [('baseline',base['files']),('candidate',old['candidate'])]:
        need(rows(root/folder,[x['name'] for x in g])==g,'X42 prior bytes changed '+folder)
def run(*a):subprocess.run(list(map(str,a)),check=True)
def generate(root,out,old,base):
    verify_prior(root,old,base)
    out.mkdir(parents=True,exist_ok=False)
    shutil.copytree(root/'baseline',out/'baseline')
    candidate=out/'candidate';shutil.copytree(root/'candidate',candidate)
    with tempfile.TemporaryDirectory(prefix='x43-physical-owners-') as name:
        tmp=Path(name)
        for f,version in [('CityTileArchive','X36'),('CityVehicleSession','X36'),
                           ('CityGreenStart','X36'),('CityCheckpoint','X36'),('CityPracticeStage','X41')]:
            shutil.copyfile(candidate/(f+'.swift'),tmp/(f+version+'.swift'))
        run(sys.executable,PHYSICAL/'make-overlays.py',tmp)
        run(sys.executable,PHYSICAL/'make-session-scope.py',tmp)
        run(sys.executable,Q/'make-stage-scope.py',tmp)
        for f in REPLACE|{ADD}:shutil.copyfile(tmp/f,candidate/f)
    names=[r['name'] for r in old['candidate']]+[ADD]
    current=rows(candidate,names)
    previous={r['name']:r for r in old['candidate']};new={r['name']:r for r in current}
    need(set(new)-set(previous)=={ADD} and set(previous)-set(new)==set(),'owner add/remove mismatch')
    need({k for k in previous if previous[k]!=new[k]}==REPLACE,'owner replacement mismatch')
    return {'schema':1,'prior_manifest_sha256':PREV,'base':'30e784efd9a676519fb8994695ed15dfe292a144',
            'default_flags':old['default_flags'],'diagnostic_flags':old['diagnostic_flags'],
            'candidate':current,'replaced_owners':sorted(REPLACE),'additive_owners':[ADD],
            'activation':'No new flags, app/shell activation, release or IPA. Old X42 diagnostic remains renderer blocked; X43 binder is prospective.'}
def verify(out,receipt,old,base):
    need(load(Q/'ExpectedGraph.v1.json')==receipt,'X43 receipt drift')
    need(receipt['prior_manifest_sha256']==PREV and receipt['default_flags']==old['default_flags'] and
         receipt['diagnostic_flags']==old['diagnostic_flags'],'old scope or flags drift')
    need(rows(out/'baseline',[r['name'] for r in base['files']])==base['files'],'published baseline drift')
    need(rows(out/'candidate',[r['name'] for r in receipt['candidate']])==receipt['candidate'],'X43 candidate byte mismatch')
def check_sdk(out,receipt,base,apple):
    if apple:
        need(platform.system()=='Darwin','Apple SDK requires Darwin')
        xcode=subprocess.check_output(['xcodebuild','-version'],text=True).splitlines()
        need('Xcode 26.6' in xcode and 'Build version 17F113' in xcode,'wrong Apple toolchain')
        need(subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-version'],text=True).strip()=='26.5','wrong iPhoneOS SDK')
        sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    for tag,folder,owners,flags in [('baseline','baseline',base['files'],base['flags']),
         ('candidate-default','candidate',receipt['candidate'],receipt['default_flags']),
         ('candidate-old-opt-in','candidate',receipt['candidate'],receipt['diagnostic_flags'])]:
        defs=sum((['-D',f] for f in flags),[])
        paths=[out/folder/r['name'] for r in owners]
        if apple:
            run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck',
                '-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',out/('modules-'+tag),*defs,*paths)
            print('X43 actual iPhoneOS typecheck',tag,'PASS')
        else:
            run(os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-swift-version','5',*defs,*paths)
            print('X43 Linux lexical/parser',tag,'PASS (not Apple SDK proof)')
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source',type=Path,help='verified X42 binding graph root')
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--verify-existing',action='store_true')
    parser.add_argument('--apple-sdk',action='store_true')
    a=parser.parse_args();out=a.output.resolve();old,base=prior()
    if a.verify_existing:
        need(a.source is None,'verification does not accept replacement source')
        receipt=load(out/'PhysicalGraph.v1.json')
    else:
        need(a.source is not None,'provide exact X42 transferred graph')
        receipt=generate(a.source.resolve(),out,old,base)
        (out/'PhysicalGraph.v1.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    verify(out,receipt,old,base)
    print('X43 exact prospective graph baseline',len(base['files']),'X43',len(receipt['candidate']),'receipt',sha(canon(receipt)))
    check_sdk(out,receipt,base,a.apple_sdk)
if __name__=='__main__':
    try:main()
    except(ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
