#!/usr/bin/env python3
"""Read-only exact X35 product vs X40 joined nonactivation source graph.
No product build, signing, install, publishing, or expanded gameplay.
"""
import argparse, ast, hashlib, importlib.util, inspect, json, os, platform, re, runpy, subprocess, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
BASE='77631b4e98a22e63f1aa3300a02897752b070c2b'
PRODUCT='eb200f138079ed132900d3d88c0884c88f887fc0'
ADDITIVE='1ff7e316650b58575ec5a953b9366e63f4e57338'
TREES={BASE:'3f67c915c4c70b5605d2da21788dd21f57d697fe',PRODUCT:'ab0300e894cd0b7d6f3a1dd21dc3c367a97703e7',ADDITIVE:'d4a8c852b256ddbb6171db8d0ef3d048bec84d3b'}
CITY='native/ios/city-lab/'
APP=CITY+'app/'
PRODUCT_FILES={
 '.github/workflows/highway-native-frame-pacing-build-x35.yml',
 APP+'frame-pacing-product-x35/build-product-x35.py',
 APP+'frame-pacing-product-x35/verify-build-x35.py'}
BASE_GATE=APP+'frame-pacing-x35/verify-pacing-sdk.py'
CANDIDATE_GATE=APP+'helios-source-integration-x37/verify-x37-integrated-sdk.py'
CONTACT_HALO=CITY+'world/helios-contact-halo-x38/CityHeliosContactHalo.swift'
REPLACE={'CityTileArchive.swift','CityVehicleSession.swift','CityCheckpoint.swift','CityTrafficResponse.swift','CityVehicleTyres.swift'}
ADD={'CityTrafficOnlyTerrain.swift','CityHeliosAdmission.swift','CityHeliosFacadeSupplement.swift','CityHeliosFacadeHostPlan.swift',
     'Node24RelaxationExp.swift','CityHeliosControlledSourceView.swift','CityHeliosContactHalo.swift'}
STAGE_SHA='e6987b3663649f3bb21df53525ebb2a25cf199f184b6d3630aecfcab9e89efa7'
EXPECTED_GRAPH_SHA='9014d8f2ed876ba5171442bc3fe9c66d78aec22caa7c59dc407f4fa7056a39a2'
def need(x,message):
    if not x:raise ValueError(message)
def sha(b):return hashlib.sha256(b).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def git(repo,*a):return subprocess.check_output(['git','-C',str(repo),*a])
def text(repo,*a):return git(repo,*a).decode().strip()
def rows(repo,a,b):
    # NUL-delimited names; only strictly additive trees are allowed.
    data=git(repo,'diff','--name-status','-z',a,b).split(b'\0')
    need(data[-1]==b'' and len(data[:-1])%2==0,'unexpected tree diff shape')
    return {p.decode():s.decode() for s,p in zip(data[::2],data[1::2])}
def write_copy(out,src):
    need(not src.is_symlink() and src.is_file(),'unsafe source '+str(src))
    out.write_bytes(src.read_bytes())
def git_blob(repo,rev,p):return git(repo,'show',rev+':'+p)
def manifest_hash(manifest):
    return sha((json.dumps(manifest,sort_keys=True,separators=(',',':'))+'\n').encode())
def capture(repo,gate,destination,extra=()):
    """Observe the actual existing graph-only compiler call; do not rebuild
    a second source list. Read flags from that exact owner stack frame."""
    destination.mkdir()
    original=subprocess.run
    prior_argv=sys.argv
    seen=[]
    gate=(repo/gate).resolve()
    unify=(repo/(APP+'native-mode-product-x34/verify-unified-sdk.py')).resolve()
    def traced(cmd,*args,**kw):
        if len(cmd)>3 and cmd[:3]==['swiftc','-frontend','-parse']:
            need(not seen,'ambiguous parse graph')
            stack=inspect.currentframe().f_back
            owner=None
            while stack:
                if Path(stack.f_code.co_filename).resolve()==unify and stack.f_code.co_name=='main':
                    owner=stack;break
                stack=stack.f_back
            need(owner is not None,'canonical graph owner stack absent')
            files=[Path(x) for x in cmd[3:]]
            need(files==owner.f_locals['files'],'graph invocation differs from actual owner list')
            flags=list(owner.f_locals['flags'])
            need(flags and len(flags)==len(set(flags)),'invalid flag ownership')
            files += [repo/p for p in extra]
            names=[p.name for p in files]
            need(len(files)==len(set(files))==len(set(names)),'duplicate Swift input')
            need(all(p.suffix=='.swift' and p.is_file() and not p.is_symlink() for p in files),'invalid Swift leaf')
            mains=[]
            # Non-private top-level nominal declarations; actual Apple
            # module typecheck is still the authoritative redeclaration gate.
            nominal={}
            for f in files:
                content=f.read_bytes();s=content.decode()
                if re.search(r'(?m)^@main\b',s):mains.append(f.name)
                for m in re.finditer(r'(?m)^(?:(?:public|open|internal|final|indirect)\s+)*(?:struct|enum|class|protocol|typealias|actor)\s+([A-Za-z_][A-Za-z_0-9]*)\b',s):
                    nominal.setdefault(m.group(1),set()).add(f.name)
                write_copy(destination/f.name,f)
            need(mains==['UnifiedNativeModeApplication.swift'],'unexpected application owner '+str(mains))
            conflicts={k:sorted(v) for k,v in nominal.items() if len(v)>1}
            need(not conflicts,'cross-file nominal collision '+str(conflicts))
            graph={'flags':flags,'files':[{'name':f.name,'sha256':sha(f.read_bytes()),'bytes':f.stat().st_size} for f in files],
                   'entry':mains[0],'nonprivate_nominal_count':len(nominal)}
            # Actual lexical parsing with all product flags, not merely
            # filename checking. Do not mask failures or claim SDK typing.
            result=original(['swiftc','-frontend','-parse',*sum((['-D',f] for f in flags),[]),*map(str,files)],*args,**kw)
            seen.append(graph)
            return result
        return original(cmd,*args,**kw)
    try:
        subprocess.run=traced;sys.argv=[str(gate),'--graph-only']
        runpy.run_path(str(gate),run_name='__main__')
    finally:
        subprocess.run=original;sys.argv=prior_argv
    need(len(seen)==1,'no exact generated parse invocation')
    return seen[0]
def product_metadata(repo):
    # The published product verifier delegates the SAME graph generation
    # then projects only its final build owner. Inspect exact projection
    # without invoking that build branch.
    owner=repo/(APP+'frame-pacing-product-x35/build-product-x35.py')
    spec=importlib.util.spec_from_file_location('x41_x35_product_owner',owner)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    projection=mod.source()
    need("base.VERSION='0.1.4';base.BUILD='35'" in projection and 'X35BuildManifest.json' in projection
         and 'Highway-Native-Lab-X35-Preview-unsigned.ipa' in projection,'published version/IPA projection drift')
    # Original resource/icon owner remains exactly the same bytes.
    builder=repo/(CITY+'frame/stage-advanced-metal-x33/build-preview-product.py')
    assignments={}
    for node in ast.parse(builder.read_text()).body:
        if isinstance(node,ast.Assign) and len(node.targets)==1 and isinstance(node.targets[0],ast.Name):
            try:assignments[node.targets[0].id]=ast.literal_eval(node.value)
            except (TypeError,ValueError):pass
    need(assignments['BUNDLE']=='io.github.triple6xseven.highway.nativeprototype','bundle identity drift')
    iconbase=repo/'native/ios/platform/assets/NativeAppIcon.xcassets'
    icons=assignments['ICON_HASHES']
    for name,pin in icons.items():need(sha((iconbase/name).read_bytes())==pin,'icon bytes drift '+name)
    archive=repo/(CITY+'package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz')
    archive_sha=sha(archive.read_bytes())
    need(archive_sha=='bcef73c573bd56b6b8b69de6bfb90e022d4546967cfebc59a376ade46ad40ac8','preview resource archive drift')
    join=repo/(APP+'native-mode-integration-x34/SourceJoinManifest.json')
    # These are the exact inputs used by the original unified packager:
    # legacy resource inventory plus CityPopulation and canonical Canyon leaves.
    joined_manifest=json.loads(join.read_bytes())
    need(joined_manifest['bundleID']==assignments['BUNDLE'],'Canyon resource identity drift')
    resources=assignments['RESOURCES']+['CityPopulationAssetsV1']+[Path(row['path']).name for row in joined_manifest['canyonResources']]
    libraries=[]
    for node in ast.walk(ast.parse(projection)):
        if isinstance(node,ast.Assign) and len(node.targets)==1 and isinstance(node.targets[0],ast.Attribute):
            attr=node.targets[0]
            if isinstance(attr.value,ast.Name) and attr.value.id=='base' and attr.attr=='LIBS':
                libraries.append(ast.literal_eval(node.value))
    need(libraries==[['Terrain','Traffic','Street','Player','Sky','default','Buildings','Skyline','Palm','Parked']]
         and len(resources)==len(set(resources)),'published resource/library inventory drift')
    return {'version':'0.1.4','build':'35','bundleID':assignments['BUNDLE'],'executable':assignments['NAME'],
            'icon_sha256':icons,'legacy_resources':assignments['RESOURCES'],'product_resources':resources,'product_metal_libraries':libraries[0],'preview_archive_sha256':archive_sha,
            'mode_join_manifest_sha256':sha(join.read_bytes()),
            'product_projection_sha256':sha(projection.encode()),
            'product_paths_sha256':{p:sha((repo/p).read_bytes()) for p in sorted(PRODUCT_FILES)}}
def verify_manifest(manifest):
    expected=json.loads((HERE/'ExpectedGraph.v1.json').read_text())
    need(manifest_hash(expected)==EXPECTED_GRAPH_SHA,'committed graph digest drift')
    need(manifest==expected and manifest_hash(manifest)==EXPECTED_GRAPH_SHA,'exact prepared graph differs from pinned receipt')

def verify_output(out,manifest):
    # Independently validate every saved file, not just manifest filenames.
    for tag in ('baseline','union-preserved','candidate'):
        g=manifest['baseline' if tag=='union-preserved' else tag]
        entries={r['name']:r for r in g['files']}
        need(len(entries)==len(g['files']),'duplicate manifest name')
        folder=out/tag
        need(folder.is_dir() and not folder.is_symlink() and set(entries)=={p.name for p in folder.iterdir()},
             'saved graph inventory mismatch '+tag)
        for name,row in entries.items():
            f=folder/name
            need(f.is_file() and not f.is_symlink() and f.stat().st_size==row['bytes'] and sha(f.read_bytes())==row['sha256'],
                'saved graph bytes mismatch '+tag+'/'+name)
    return True

def typecheck(out,manifest):
    need(platform.system()=='Darwin','actual Apple SDK requires Darwin')
    xcode=subprocess.check_output(['xcodebuild','-version'],text=True)
    need('Xcode 26.6' in xcode.splitlines() and 'Build version 17F113' in xcode.splitlines(),'not exact published Apple toolchain')
    need(subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-version'],text=True).strip()=='26.5','not exact published iPhoneOS SDK')
    sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
    for tag in ('baseline','candidate'):
        g=manifest[tag]
        run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck',
            '-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',out/('modules-'+tag),
            *sum((['-D',f] for f in g['flags']),[]),*[out/tag/row['name'] for row in g['files']])
        print('X41 actual iPhoneOS Swift typecheck',tag,'PASS')
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo',type=Path,default=ROOT)
    parser.add_argument('--output',type=Path,required=True)
    parser.add_argument('--apple-sdk',action='store_true')
    parser.add_argument('--verify-existing',action='store_true',help='verify a transferred exact captured source graph before optional SDK typecheck')
    a=parser.parse_args();repo=a.repo.resolve();out=a.output.resolve()
    if a.apple_sdk:need(platform.system()=='Darwin','actual Apple SDK requires Darwin')
    if a.verify_existing:
        manifest=json.loads((out/'GraphManifest.v1.json').read_text())
        verify_manifest(manifest);verify_output(out,manifest)
        print('X41 transferred graph manifest/bytes sealed',EXPECTED_GRAPH_SHA)
        if a.apple_sdk:typecheck(out,manifest)
        else:print('X41 saved source verification only; Apple SDK typecheck not run.')
        return
    need(not out.exists(),'fresh output required')
    for rev,tree in TREES.items():need(text(repo,'rev-parse',rev+'^{tree}')==tree,'pinned commit tree drift')
    need(text(repo,'merge-base',PRODUCT,ADDITIVE)==BASE,'unexpected two-branch base')
    product=rows(repo,BASE,PRODUCT);added=rows(repo,BASE,ADDITIVE)
    need(set(product)==PRODUCT_FILES and set(product.values())=={'A'},'published product ownership drift')
    need(added and set(added.values())=={'A'} and not(set(product)&set(added)),'nonadditive X40 ownership overlap')
    out.mkdir()
    with tempfile.TemporaryDirectory(prefix='x41-product-graph-') as name:
        clone=Path(name)/'repo'
        run('git','clone','--quiet','--shared','--no-checkout',repo,clone)
        # Exact known public promisor remote; clone remains disposable.
        text(clone,'remote','set-url','origin','https://github.com/triple6xseven/highway')
        text(clone,'config','remote.origin.promisor','true')
        text(clone,'config','remote.origin.partialclonefilter','blob:none')
        text(clone,'switch','--detach',PRODUCT)
        meta=product_metadata(clone)
        baseline=capture(clone,BASE_GATE,out/'baseline')
        need(not text(clone,'status','--porcelain'),'original X35 checkout changed by graph capture')
        text(clone,'switch','--detach',ADDITIVE)
        # Add exactly the three X35 product-only entries to disposable index.
        for p in sorted(PRODUCT_FILES):
            dest=clone/p;need(not dest.exists(),'product leaf already exists '+p)
            dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(git_blob(clone,PRODUCT,p))
        text(clone,'add','--',*sorted(PRODUCT_FILES));union=text(clone,'write-tree')
        need(rows(clone,PRODUCT,union)==added,'union did not preserve all original product leaves')
        need(rows(clone,ADDITIVE,union)==product,'union changed X40 ownership')
        need(product_metadata(clone)==meta,'actual product identity/resources/packaging projection changed')
        # Prove the old product graph still resolves IDENTICALLY in the union.
        union_old=capture(clone,BASE_GATE,out/'union-preserved')
        need(union_old==baseline,'unchanged product graph drift')
        # Actual existing X37 nonactivation graph + isolated X38 read-only halo.
        # X38 stage replay overlays and X40 wet probes are test-only, not
        # linked into the product or used as a new authority.
        candidate=capture(clone,CANDIDATE_GATE,out/'candidate',(CONTACT_HALO,))
        old={r['name']:r for r in baseline['files']};new={r['name']:r for r in candidate['files']}
        changed={n for n in old.keys()&new.keys() if old[n]!=new[n]}
        need(not(old.keys()-new.keys()) and set(new)-set(old)==ADD and changed==REPLACE,'unexpected source-owner change')
        need(candidate['flags']==baseline['flags'],'candidate altered app feature flags')
        stage=out/'candidate/CityPracticeStage.swift'
        need(sha(stage.read_bytes())==STAGE_SHA,'actual populated product stage changed')
        session=(out/'candidate/CityVehicleSession.swift').read_text()
        need(session.count('guard archive.scope != .qualifiedHeliosX36 else {throw CityTileError.unsupportedSource}')==1,
             'lost explicit nonactivation guard')
        # No fixture/main from independent wet/source replay gates linked.
        need(not any(n.endswith(('Checks.swift','Tests.swift','Fixture.swift')) for n in new),'test owner in product source graph')
        manifest={'schema':1,'product_commit':PRODUCT,'additive_commit':ADDITIVE,'common_base':BASE,
            'union_tree':union,'native_product':meta,'baseline':baseline,'candidate':candidate,
            'replaced_owners':sorted(changed),'additive_owners':sorted(set(new)-set(old)),
            'x40_integration':'No new shader implementation; wet-raster proof remains separate test gate. No expanded activation.'}
        verify_manifest(manifest)
        (out/'GraphManifest.v1.json').write_text(json.dumps(manifest,indent=2,sort_keys=True)+'\n')
        print('X41 EXACT PRODUCT GRAPH',len(old),'unchanged in disposable union',union)
        print('X41 CANDIDATE GRAPH',len(new),'replacements',sorted(changed),'additions',sorted(set(new)-set(old)))
        print('X41 manifest canonical SHA256',manifest_hash(manifest))
    verify_output(out,manifest)
    if a.apple_sdk:typecheck(out,manifest)
    else:print('X41 Linux lexical/parser/ownership proof only; Apple SDK typecheck not run.')
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
