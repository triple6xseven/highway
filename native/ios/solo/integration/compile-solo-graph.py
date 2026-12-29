#!/usr/bin/env python3
"""Build the exact single X44 product source graph with separately owned Solo modules.
Compile-only candidate. Never links an app, creates a Stage, installs gameplay,
changes the common owner, packages an IPA, modifies main or enables a mode.
"""
import argparse, importlib.util, json, os, re, subprocess, sys, tempfile
from pathlib import Path, PurePosixPath
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[3]
BASE_PATH=ROOT/'native/ios/appearance/integration/x39/verify-wave.py'
spec=importlib.util.spec_from_file_location('ashley_pinned_wave',BASE_PATH)
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
SOLO='native/ios/solo/'
MODULES=('settings/','launch/','events/','records/','highway/','vehicle-audio/','vehicle-materials/')

def check_solo(repo,paths,existing):
    base.need(type(paths) is list and 0<len(paths)<=160 and all(type(p) is str for p in paths),"bounded explicit Solo source list required")
    base.need(len(paths)==len(set(paths)),"duplicate Solo path")
    seen=set(existing)
    for rel in paths:
        name=Path(rel).name
        base.need(rel.startswith(SOLO) and any(rel[len(SOLO):].startswith(s) for s in MODULES),"unowned Solo path: "+rel)
        base.need(re.fullmatch(r"[A-Za-z0-9._-]+\.swift",name)!=None and not {"test","tests","fixtures","tools"}.intersection(p.lower() for p in PurePosixPath(rel).parts),"nonproduction input: "+rel)
        base.need(name not in seen,"competing source owner: "+name)
        buf=base.read_regular(repo,rel)
        base.need(not re.search(rb"(?<![A-Za-z0-9_])@(?:main|UIApplicationMain)\b",buf),"new app entry forbidden")
        seen.add(name)
    return sorted(paths)

def prepare(x,combined,repo,solo):
    base.need(base.git(x,"rev-parse","HEAD").decode().strip()==base.X44,"unexpected X44 revision")
    cfg=base.read_regular(x,base.CFG)
    base.need(base.sha(cfg)==base.CFG_SHA,"mechanical config drift")
    m=base.load(combined/'CombinedGraph.v1.json');base.need(base.sha(base.canonical(m))==base.COMBINED,"wrong combined source receipt")
    bm=json.loads(base.git(x,"show",base.X44+":native/ios/city-lab/app/x41-product-graph/ExpectedGraph.v1.json"));base.need(base.sha(base.canonical(bm))==base.BASE,"wrong baseline source receipt")
    base.graph_files(combined/'baseline',bm['baseline']['files'])
    src=base.graph_files(combined/'candidate',m['candidate']);base.need(len(src)==192 and len(bm['baseline']['files'])==152,"wrong graph shape")
    appearance=base.source_plan(repo,base.load(repo/'native/ios/appearance/integration/x39/owner-guard-sources.json'),src)
    expected={row['name']:row['sha256'] for row in m['candidate']}
    for rel in [*appearance,base.BRIDGE]:
        p=repo/rel;src[p.name]=p;expected[p.name]=base.sha(base.read_regular(repo,rel))
    p=x/base.CFG;base.need(p.name not in src,"duplicate config owner");src[p.name]=p;expected[p.name]=base.CFG_SHA
    base.need(len(src)==222,"prior Ashley graph drift")
    solo=check_solo(repo,solo,src)
    for rel in solo:
        p=repo/rel;src[p.name]=p;expected[p.name]=base.sha(base.read_regular(repo,rel))
    return src,expected,m['default_flags'],m['diagnostic_flags']

def run(x,combined,repo,solo,output,apple=False):
    base.need(not output.exists() and repo not in output.parents and x not in output.parents and not output.is_symlink(),"new output outside checkouts required")
    sources,expected,flags,diagnostic=prepare(x,combined,repo,solo)
    output.mkdir(parents=True)
    with tempfile.TemporaryDirectory(prefix='highway-solo-compile-') as tmp:
        work=Path(tmp);snapshot=work/'candidate';snapshot.mkdir();inputs=[]
        for name,path in sources.items():
            b=base.read_regular(path.parent,name);base.need(base.sha(b)==expected[name],"source changed before snapshot: "+name)
            p=snapshot/name;p.write_bytes(b);inputs.append(str(p))
        def defs(fs):return [v for f in fs for v in ('-D',f)]
        if apple:
            sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
            sdkversion=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-version'],text=True).strip()
            xcode=subprocess.check_output(['xcodebuild','-version'],text=True).strip().replace('\n',' / ')
            cmd=['xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',str(work/'modules'),'-parse-as-library','-swift-version','5']
            # Exact original two flag sets; actual optimized code generation
            # once for default. No linker, container, executable or IPA is produced.
            subprocess.run([*cmd,'-typecheck',*defs(diagnostic),*inputs],check=True)
            obj=output/'HighwaySoloX44Candidate.o'
            subprocess.run([*cmd,'-O','-whole-module-optimization','-emit-object','-module-name','HighwaySoloX44Candidate','-o',str(obj),*defs(flags),*inputs],check=True)
            kind=subprocess.check_output(['file',str(obj)],text=True).strip()
            base.need('Mach-O 64-bit object arm64' in kind and obj.stat().st_size>0,"not an ARM64 iPhoneOS object")
            objhash=base.sha(obj.read_bytes());bytesize=obj.stat().st_size
        else:
            sdkversion=xcode=objhash=None;bytesize=0
            cmd=[os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-swift-version','5']
            for fs in (flags,diagnostic):subprocess.run([*cmd,*defs(fs),*inputs],check=True)
    report=dict(owner=base.X44,combined=base.COMBINED,ashleyHead=base.git(repo,'rev-parse','HEAD').decode().strip(),priorInputs=222,soloInputs=len(solo),totalInputs=len(sources),sourceSHA=base.sha(base.canonical(expected)),inputSHA256=expected,defaultFlags=flags,diagnosticFlags=diagnostic,appleSDK=sdkversion,xcode=xcode,optimizedObjectSHA256=objhash,optimizedObjectBytes=bytesize,linked=False,ipa=False,runtime=False,physicalDevice=False)
    (output/'receipt.json').write_text(json.dumps(report,indent=2,sort_keys=True)+'\n')
    print('ASHLEY_SOLO_GRAPH_PASS',json.dumps({k:v for k,v in report.items() if k!='inputSHA256'},sort_keys=True))

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('x44',type=Path);p.add_argument('combined',type=Path);p.add_argument('manifest',type=Path);p.add_argument('output',type=Path);p.add_argument('--apple',action='store_true');p.add_argument('--ashley',type=Path,default=ROOT);a=p.parse_args()
    run(a.x44.resolve(),a.combined.resolve(),a.ashley.resolve(),base.load(a.manifest),a.output.resolve(),a.apple)
