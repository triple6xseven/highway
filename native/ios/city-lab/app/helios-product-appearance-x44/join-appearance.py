"""Read-only, exact Ashley six-seam transfer into the joined X44 source graph.
No application install, activation, packaging or appearance save mutation.
"""
import argparse, hashlib, importlib.util, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
REPO=LAB.parents[2]
ASH="57c57ab3fd3b55f94b47ab5e1af6a4a4807943fa"
PATCH="native/ios/appearance/city/tests/qualify-x34.py"
PATCH_SHA="8cd985f2214dbadf3ccc663d3844f9015c94a94e39bcc5c3a97c768a9b585d71"
JOINED_SHA="2da9c34ed24e97a0c3aa8b348dcf7053f3078bf387e350a84b68333b4c5c0e8a"
REPLACEMENTS=[
 "appearance/ZxcAccessoryMetal.swift","appearance/ZxcAccessoryKitStore.swift","appearance/ZxcAppearanceSelectionOwner.swift"]
ADDITIONS=[
 "appearance/city/ZxcCityOpaqueKit.swift","appearance/city/ZxcX34KitFrame.swift",
 "appearance/garage/NativeGarageKitStore.swift","appearance/garage/NativeGarageEditSession.swift",
 "appearance/integration/ZxcGaragePresentationBinding.swift","appearance/integration/NativeGaragePreviewReceiptGate.swift",
 "appearance/integration/ZxcNativeGarageHost.swift","appearance/integration/ZxcX34GarageReceiptBridge.swift",
 "appearance/ui/GarageBodyBoardModel.swift","appearance/ui/ZxcBodyBoardCatalog.swift","appearance/ui/NativeGarageBodyBoardController.swift",
 "appearance/looks/NativeBodyLookShelfStore.swift","appearance/finish/NativeVehicleFinish.swift",
 "appearance/finish/session/NativeFinishFileStore.swift","appearance/finish/session/NativeFinishEditSession.swift",
 "appearance/finish/ui/FinishHexEditor.swift","appearance/finish/ui/NativeFinishBoardController.swift",
 "core/tuning/TuningSelection.swift","core/tuning/TuningSetup.swift","core/tuning/TuningStockData.generated.swift",
 "appearance/tuning/NativeGarageTuningStore.swift","appearance/tuning/NativeGarageTuningEditSession.swift",
 "appearance/tuning/NativeGarageSetupHandoff.swift","appearance/tuning/ui/GarageTuningCatalog.swift",
 "appearance/tuning/ui/GarageTuningControlModel.swift","appearance/tuning/ui/NativeGarageTuningBoardController.swift"]
TUNING_PINS={"TuningSelection.swift":"834e3621a2008b2c618f437c783acdb616c996b3cacd9f443617194422debd35",
 "TuningSetup.swift":"5d1685ce2fed8113282d980eed98e044754ec99ed112e195949662a0c5fce5ae",
 "TuningStockData.generated.swift":"c9074e7fec863f824420ee3a73876bcfcac0a9dccfd7903d6c09fc15355ad818"}
def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(v):return (json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def load(p):return json.loads(p.read_bytes())
def need(v,m):
    if not v:raise ValueError(m)
def mod(path,name):
    sp=importlib.util.spec_from_file_location(name,path);obj=importlib.util.module_from_spec(sp);sp.loader.exec_module(obj);return obj
joined=mod(HERE.parent/'helios-product-joined-x44/join-graph.py','joined44')
def git_source(repo,path):
    return subprocess.check_output(['git','-C',str(repo),'show',ASH+':'+path])
def rows(root,names):
    need(len(names)==len(set(names)),'duplicate named owner')
    need(set(p.name for p in root.iterdir())==set(names),'wrong owner inventory')
    result=[]
    for n in names:
        p=root/n;need(p.is_file() and not p.is_symlink(),'unsafe owner '+n)
        b=p.read_bytes();result.append(dict(name=n,bytes=len(b),sha256=sha(b)))
    return result
def generate(source,out,repo):
    prior=load(source/'JoinedGraph.v1.json')
    p,r,_,base,_=joined.originals()
    need(sha(canonical(prior))==JOINED_SHA,'unreviewed joined Stage graph')
    joined.verify(source,prior,p,r,base)
    out.mkdir(parents=True,exist_ok=False)
    shutil.copytree(source/'baseline',out/'baseline');candidate=out/'candidate';shutil.copytree(source/'candidate',candidate)
    patch=git_source(repo,PATCH);need(sha(patch)==PATCH_SHA,'Ashley exact transform changed')
    with tempfile.TemporaryDirectory(prefix='x44-appearance-transform-') as name:
        patchfile=Path(name)/'qualify-x34.py';patchfile.write_bytes(patch)
        transform=mod(patchfile,'ashley_exact_transform')
        need(len(transform.PINS)==6,'wrong Ashley seam count')
        for n,d in transform.PINS.items():
            f=candidate/n;old=f.read_bytes()
            need(sha(old)==d,'joined seam drift '+n)
            try:transform.transform(n,old+b'\n')
            except ValueError:pass
            else:raise ValueError('changed original seam admitted '+n)
            f.write_text(transform.transform(n,old))
    names=[v['name'] for v in prior['candidate']]
    for path in REPLACEMENTS+ADDITIONS:
        n=Path(path).name;f=candidate/n
        need(f.exists()==(path in REPLACEMENTS),'missing or colliding exact owner '+n)
        b=git_source(repo,'native/ios/'+path)
        if path.startswith('core/tuning/'):need(sha(b)==TUNING_PINS[n],'tuning source changed')
        f.write_bytes(b)
    names+=[Path(v).name for v in ADDITIONS]
    cur=rows(candidate,names)
    prev={x['name']:x for x in prior['candidate']}
    changed={x['name'] for x in cur if x['name'] in prev and x!=prev[x['name']]}
    need(changed==set(transform.PINS)|{Path(v).name for v in REPLACEMENTS},'unexpected source change: '+str(changed))
    mains=[n for n in names if any(line.startswith('@main') for line in (candidate/n).read_text().splitlines())]
    need(mains==['UnifiedNativeModeApplication.swift'],'single existing application entry')
    need(sha((candidate/'CityPracticeStage.swift').read_bytes())=='47dfe827ce70621151d6e4ac50a1bc993faee10f5a4be1c62158447a8bb11db2','joined Stage changed')
    return {'schema':1,'ashley':ASH,'transformSHA':PATCH_SHA,'priorSHA':JOINED_SHA,
        'default_flags':prior['default_flags'],'diagnostic_flags':prior['diagnostic_flags'],
        'replacements':sorted(changed),'additions':[Path(v).name for v in ADDITIONS],
        'candidate':cur,'activation':'Prospective exact existing Ashley source representation only; no garage install/open/draw/physics/save/IPA activation.'}
def verify(out,receipt):
    need(receipt==load(HERE/'ExpectedGraph.v1.json'),'unreviewed graph receipt')
    p,r,_,base,_=joined.originals()
    need(rows(out/'baseline',[v['name'] for v in base['files']])==base['files'],'published baseline drift')
    need(rows(out/'candidate',[v['name'] for v in receipt['candidate']])==receipt['candidate'],'candidate byte/inventory drift')
    return base
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--source',type=Path);parser.add_argument('--repo',type=Path,default=REPO)
    parser.add_argument('--output',type=Path,required=True);parser.add_argument('--verify-existing',action='store_true');parser.add_argument('--apple-sdk',action='store_true')
    a=parser.parse_args();out=a.output.resolve()
    if a.verify_existing:
        need(a.source is None,'verification cannot replace source');receipt=load(out/'AppearanceGraph.v1.json')
    else:
        need(a.source is not None,'provide exact joined graph');receipt=generate(a.source.resolve(),out,a.repo.resolve())
        (out/'AppearanceGraph.v1.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    base=verify(out,receipt)
    print('X44 Ashley exact source graph',len(base['files']),len(receipt['candidate']),sha(canonical(receipt)))
    joined.physical.check_sdk(out,receipt,base,a.apple_sdk)
if __name__=='__main__':
    try:main()
    except(ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
