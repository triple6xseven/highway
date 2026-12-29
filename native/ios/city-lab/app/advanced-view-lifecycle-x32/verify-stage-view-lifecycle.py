"""Actual Stage baseline + isolated read-only X32 pose lifecycle probe."""
import argparse,hashlib,importlib.util,os,subprocess,sys,tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1];ROOT=LAB.parents[2]
BASE=LAB/'stage/CityPracticeStage.swift'
BINDER=HERE.parent/'stage-composed-source-binding'
POSE=Path(os.environ.get('X32_POSE_SOURCE',LAB/'frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift')).resolve()
STAGE_SHA='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88'
BINDER_SHA='497beb9bbeb45ec3ac5f1972b3faa1ef32a90ac8b5360671e4a8d909f57b899e'
OVERLAY_SHA='0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540'
POSE_SHA='847b15d544fe59cc94e8b7450037208159b6174400c60526218ef86d7e2c723c'
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def sources():
    p=LAB/'frame/x30-composition-qualification/verify-perspective-scene.py'
    spec=importlib.util.spec_from_file_location('x30_pinned_sources',p)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
    result=[p for p in m.sources(False) if p.name not in {'PerspectiveSceneChecks.swift','CityPracticeStage.swift'}]
    if not all(p.is_relative_to(ROOT) for p in result):raise ValueError('use exact local X30/X31 owner files; no foreign source overrides')
    return result
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('recover',type=Path);parser.add_argument('visual',type=Path);parser.add_argument('legacy',type=Path);parser.add_argument('advanced',type=Path)
    parser.add_argument('composed',type=Path);parser.add_argument('eco',type=Path)
    parser.add_argument('--negative-controls',action='store_true');parser.add_argument('--jobs',type=int,choices=(1,2),default=1)
    parser.add_argument('--baseline-only',action='store_true')
    a=parser.parse_args()
    for p,want in [(BASE,STAGE_SHA),(a.recover,'02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7'),
          (a.visual,'acefe3aac8917c42255c9d3d910f8679d57bd5dc76fb495b6e5cbbf82498c767'),
          (a.eco,'0bc83beca55d0fd57373e177c58ae63dc1ee40396b28e698b5c0980f636d6356')]:
        if p.is_symlink() or sha(p)!=want:raise ValueError('exact X32 review input: '+p.name)
    run('python3',LAB/'package/prepare_city_assets.py','verify',a.legacy)
    run('python3',LAB/'package/advanced-v1/prepare_advanced_city_assets.py','verify',a.advanced)
    args=[a.recover,a.visual,a.legacy,a.advanced,a.composed,a.eco]
    for line in (LAB/'world/platform-qualification/swift-sha256.txt').read_text().splitlines():
        h,rel=line.split('  ');p=ROOT/rel
        if p.is_symlink() or sha(p)!=h:raise ValueError('physical owner source mismatch: '+rel)
    swift=os.environ.get('SWIFTC','swiftc')
    run(swift,'--version')
    fs=sources()
    flags=[x for f in ('HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY',
                        'HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY',
                        'HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY') for x in ('-D',f)]
    with tempfile.TemporaryDirectory(prefix='x32-stage-view-') as d:
        tmp=Path(d)
        common=[swift,'-Onone','-whole-module-optimization','-swift-version','5','-parse-as-library',*flags,*fs,HERE/'StageViewLifecycleChecks.swift']
        def compile_and_run(stage,bin,extra=(),test=True):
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
        x31=tmp/'X31Stage.swift';run('python3',BINDER/'make-stage-overlay.py',x31)
        if sha(x31)!=OVERLAY_SHA:raise ValueError('wrong exact X31 Stage overlay')
        overlay=tmp/'X32Stage.swift';run('python3',HERE/'make-review-overlay.py',x31,overlay)
        pose=tmp/'CityAdvancedVehiclePoseBinding.swift';pose.write_bytes(POSE.read_bytes())
        binder=tmp/'CityStageComposedSourceBinding.swift';binder.write_bytes((BINDER/'CityStageComposedSourceBinding.swift').read_bytes())
        if sha(pose)!=POSE_SHA or sha(binder)!=BINDER_SHA:raise ValueError('wrong frozen X31/X32 independent source owner')
        print('CITY_X32_FROZEN_POSE_SOURCE',sha(pose),flush=True)
        extra=['-D','HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST',pose,binder]
        result=compile_and_run(overlay,tmp/'proposed',extra)
        print(result,end='',flush=True)
        key=lambda s:[l for l in s.splitlines() if l.startswith('CITY_X32_BASELINE_SOURCE_PASS')]
        if len(key(baseline))!=1 or key(baseline)!=key(result):raise ValueError('review altered physics/stock outcome')
        print('CITY_X32_EXACT_BASELINE_MATCH',flush=True)
        if a.negative_controls:
            source=overlay.read_text();pose_source=pose.read_text()
            mutants=[
                ('skipWarp',pose_source,'lastWarp==nil || warpChanged || resetView','lastWarp==nil || resetView','actual source warp must force reset on same-time view',True),
                ('lostEpochHook',source,'        x32InvalidateReview()','        // x32InvalidateReview() omitted negative control','actual Stage epoch cut must revoke local advanced pose run',False),
                ('lostRetireHook',source,'        x32RetireReview()\n        #endif\n        _=try session.retire(lease:session.lease)','        // x32RetireReview omitted negative control\n        #endif\n        _=try session.retire(lease:session.lease)','actual Restart must retire old review owner',False),
                ('lostReadGuard',source,'acceptingFrame=true;defer{acceptingFrame=false}\n        return try source.withAccepted(frame.safe,run:frame.poseRun,read)','return try source.withAccepted(frame.safe,run:frame.poseRun,read)','guarded read cannot mutate Stage',False),
            ]
            def mutate(row):
                name,text,old,new,why,pose_case=row
                if text.count(old)!=1:raise ValueError('wrong mutation anchor: '+name)
                q=tmp/(name+'.swift');q.write_text(text.replace(old,new,1));binary=tmp/(name+'.bin')
                if pose_case:
                    compile_and_run(overlay,binary,['-D','HIGHWAY_X32_ADVANCED_LIFECYCLE_HOST',q,binder],test=False)
                else:compile_and_run(q,binary,extra,test=False)
                got=subprocess.run([str(binary),*map(str,args)],capture_output=True,text=True)
                if got.returncode==0 or why not in got.stdout+got.stderr:raise ValueError('mutation did not fail target '+name+' '+got.stdout+got.stderr)
                return ('CITY_X32_COMPILED_MUTANT_RED',name,why)
            with ThreadPoolExecutor(max_workers=a.jobs) as pool:
                for outcome in pool.map(mutate,mutants):print(*outcome,flush=True)
    if sha(BASE)!=STAGE_SHA:raise ValueError('tracked Stage touched')
if __name__=='__main__':main()
