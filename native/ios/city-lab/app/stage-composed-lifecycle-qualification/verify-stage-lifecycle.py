"""Actual unchanged baseline and disposable Stage-candidate source lifecycle gate."""
import argparse,hashlib,importlib.util,os,subprocess,sys,tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1];ROOT=LAB.parents[2]
BASE=LAB/'stage/CityPracticeStage.swift'
BINDING=Path(os.environ.get('X31_BINDING_SOURCE',HERE.parent/'stage-composed-source-binding')).resolve()
STAGE_SHA='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88'
def hashfile(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw): return subprocess.run(list(map(str,a)),check=True,**kw)
def sources():
    p=LAB/'frame/x30-composition-qualification/verify-perspective-scene.py'
    spec=importlib.util.spec_from_file_location('x30_pinned_sources',p)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
    return [p for p in m.sources(False) if p.name not in {'PerspectiveSceneChecks.swift','CityPracticeStage.swift'}]
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('recover',type=Path);parser.add_argument('legacy',type=Path);parser.add_argument('advanced',type=Path)
    parser.add_argument('composed',type=Path);parser.add_argument('perspective',type=Path)
    parser.add_argument('--baseline-only',action='store_true');parser.add_argument('--negative-controls',action='store_true');parser.add_argument('--jobs',type=int,choices=(1,2),default=1)
    a=parser.parse_args()
    if hashfile(BASE)!=STAGE_SHA:raise ValueError('reviewed existing Stage changed')
    if hashfile(a.recover)!='02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7':raise ValueError('wrong original Recover tape')
    if hashfile(a.perspective)!='0bc83beca55d0fd57373e177c58ae63dc1ee40396b28e698b5c0980f636d6356':raise ValueError('wrong actual Eco source witness')
    run('python3',LAB/'package/prepare_city_assets.py','verify',a.legacy)
    run('python3',LAB/'package/advanced-v1/prepare_advanced_city_assets.py','verify',a.advanced)
    args=[a.recover,a.legacy,a.advanced,a.composed,a.perspective]
    for line in (LAB/'world/platform-qualification/swift-sha256.txt').read_text().splitlines():
        sha,rel=line.split('  ');p=ROOT/rel
        if p.is_symlink() or hashfile(p)!=sha:raise ValueError('physical owner source mismatch: '+rel)
    swift=os.environ.get('SWIFTC','swiftc')
    run(swift,'--version')
    fs=sources()
    flags=[x for f in ('HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY',
                        'HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY',
                        'HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY') for x in ('-D',f)]
    with tempfile.TemporaryDirectory(prefix='x31-lifecycle-') as d:
        tmp=Path(d)
        common=[swift,'-Onone','-whole-module-optimization','-swift-version','5','-parse-as-library',*flags,*fs,HERE/'StageLifecycleChecks.swift']
        def compile_and_run(stage,bin,extra=(),test=True):
            # Private module cache even when optional independent mutants run in parallel.
            run(*common,'-module-cache-path',tmp/(bin.name+'-modules'),stage,*extra,'-o',bin)
            if test:
                result=subprocess.run([str(bin),*map(str,args)],capture_output=True,text=True)
                if result.returncode:
                    print(result.stdout+result.stderr,flush=True)
                    raise ValueError('actual host gate failed')
                return result.stdout
        baseline=compile_and_run(BASE,tmp/'baseline')
        print(baseline,end='',flush=True)
        if a.baseline_only:return
        # The independent owner generator pins and creates a disposable
        # Stage copy. This qualification NEVER writes the tracked Stage.
        overlay=tmp/'CityPracticeStage.proposed.swift'
        if hashfile(BINDING.parent.parent/'stage/CityPracticeStage.swift')!=STAGE_SHA:raise ValueError('different Stage base in binding owner')
        run('python3',BINDING/'make-stage-overlay.py',overlay)
        if hashfile(overlay)!='0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540' or hashfile(BINDING/'CityStageComposedSourceBinding.swift')!='497beb9bbeb45ec3ac5f1972b3faa1ef32a90ac8b5360671e4a8d909f57b899e':
            raise ValueError('frozen X31 independent Stage owner source changed')
        ash='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
        if run('git','-C',ROOT,'rev-parse',ash+':native/ios/appearance',capture_output=True,text=True).stdout.strip()!='6bd93c11701b2041c759f6105c1597246fc93d60':
            raise ValueError('Ashley immutable source identity')
        appearance=[]
        for name in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcAppearanceSelectionOwner.swift','tests/ZxcSelectionHostChecks.swift']:
            raw=run('git','-C',ROOT,'show',ash+':native/ios/appearance/'+name,capture_output=True,text=True).stdout
            if name.startswith('tests/'):
                anchor='@main @MainActor enum ZxcSelectionHostChecks'
                if raw.count(anchor)!=1:raise ValueError('pinned appearance fixture drift')
                raw=raw.split(anchor)[0];name='StoreFixture.swift'
            p=tmp/name;p.write_text(raw);appearance.append(p)
        # Snapshot the qualified foreign owner bytes once. No running mutant
        # can consume later changes in another agent's workspace.
        frozen=tmp/'CityStageComposedSourceBinding.swift'
        frozen.write_bytes((BINDING/'CityStageComposedSourceBinding.swift').read_bytes())
        if hashfile(frozen)!='497beb9bbeb45ec3ac5f1972b3faa1ef32a90ac8b5360671e4a8d909f57b899e':
            raise ValueError('candidate binder changed while preparing')
        extra=['-D','HIGHWAY_X31_STAGE_LIFECYCLE',frozen,*appearance]
        print('X31 exact candidate binder SHA',hashfile(frozen),flush=True)
        result=compile_and_run(overlay,tmp/'proposed',extra)
        print(result,end='',flush=True)
        key=lambda s:[l for l in s.splitlines() if l.startswith('CITY_X31_UNCHANGED_')]
        if len(key(baseline))!=2 or key(baseline)!=key(result):raise ValueError('candidate changed existing native source behavior')
        print('CITY_X31_BASELINE_OVERLAY_EXACT_PASS',flush=True)
        if a.negative_controls:
            source=overlay.read_text()
            binding_source=frozen.read_text()
            mutants=[
                ('reuseOldCamera',source,'self.composedLatestID==value.receiptID &&','true &&','same-clock superseded source receipt denied before resolve'),
                ('preemptRecover',source,'guard live(request),receipt.stageID==stageID,receipt.epoch==epoch,receipt.run==request,','revokeComposedFrame()\n        guard live(request),receipt.stageID==stageID,receipt.epoch==epoch,receipt.run==request,','failed Recover must not cut current composed receipt'),
                ('lostInvalidate',source,'epoch=UUID();revokeComposedFrame()','epoch=UUID()','actual Recover hook clears source generations without replacing physical owner'),
                ('lostReadGuard',source,'acceptingFrame=true;defer{acceptingFrame=false}\n        guard binding.current(frame)else{return nil}','guard binding.current(frame)else{return nil}','guarded prepare rejects reentrant Stage mutation'),
                ('lostRestartRetire',source,'retireComposedBinding()\n        _=try session.retire(lease:session.lease)','_=try session.retire(lease:session.lease)','actual Restart retires old same-session source binding before replacement'),
                ('lostCloseRetire',source,'clearEpoch();retireComposedBinding();phase = .retired','clearEpoch();phase = .retired','actual close retires source binding'),
                ('widenReach',binding_source,'t.reach==292.0+172.0*0.08,','true,','widened shader Float32 must not authorize source reach'),
                ('duplicateCache',binding_source,'cache=terrainCache','cache=CityTerrainVisualSelectionCache(resource.terrain.selection)','exact supplied terrain cache owns actual composed selection'),
                ('weakOwner',source,'composedInvalidate={candidate.invalidate()}\n        composedRetire={candidate.retire()}','composedInvalidate={[weak candidate] in candidate?.invalidate()}\n        composedRetire={[weak candidate] in candidate?.retire()}','Stage must own source binding even if caller drops external reference')]
            def mutate(row):
                name,text,old,new,why=row
                if text.count(old)!=1:raise ValueError('wrong mutation anchor: '+name)
                q=tmp/(name+'.swift');q.write_text(text.replace(old,new,1));binary=tmp/(name+'.bin')
                if name in ('widenReach','duplicateCache'):
                    altered=['-D','HIGHWAY_X31_STAGE_LIFECYCLE',q,*appearance]
                    compile_and_run(overlay,binary,altered,test=False)
                else:
                    compile_and_run(q,binary,extra,test=False)
                result=subprocess.run([str(binary),*map(str,args)],capture_output=True,text=True)
                if result.returncode==0 or why not in result.stdout+result.stderr:
                    raise ValueError('mutation did not fail target '+name+' '+result.stdout+result.stderr)
                return ('CITY_X31_COMPILED_MUTANT_RED',name,why)
            with ThreadPoolExecutor(max_workers=a.jobs) as pool:
                for outcome in pool.map(mutate,mutants):print(*outcome,flush=True)
    if hashfile(BASE)!=STAGE_SHA:raise ValueError('tracked Stage touched')
if __name__=='__main__':main()
