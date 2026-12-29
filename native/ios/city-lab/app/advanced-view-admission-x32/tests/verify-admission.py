"""X32 actual source-only host gate; disposable Stage overlay, never production activation."""
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE=Path(__file__).resolve().parent
ADMISSION=HERE.parent
LAB=ADMISSION.parents[1]
ROOT=LAB.parents[2]
BASE=LAB/'stage/CityPracticeStage.swift'
BINDING=LAB/'app/stage-composed-source-binding'
STAGE_SHA='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88'
BINDER_SHA='497beb9bbeb45ec3ac5f1972b3faa1ef32a90ac8b5360671e4a8d909f57b899e'
OVERLAY_SHA='0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540'
SOURCE_SHA='af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e'
OBSTACLE_SHA='ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182'
sys.dont_write_bytecode=True
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def sources():
    path=LAB/'frame/x30-composition-qualification/verify-perspective-scene.py'
    spec=importlib.util.spec_from_file_location('x30_source_list',path)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return [p for p in module.sources(False) if p.name not in {'PerspectiveSceneChecks.swift','CityPracticeStage.swift'}]
def owner_path(env,default):
    return Path(os.environ.get(env,default)).resolve()
def main():
    if len(sys.argv)!=6 and not(len(sys.argv)==7 and sys.argv[6]=='--negative-control'):raise ValueError('usage: verify-admission.py exact-x32-source.json legacy-root advanced-root composed-root exact-obstacle-archive.json [--negative-control]')
    source,legacy,advanced,composed,obstacles=map(Path,sys.argv[1:6])
    if sha(BASE)!=STAGE_SHA or sha(BINDING/'CityStageComposedSourceBinding.swift')!=BINDER_SHA:raise ValueError('wrong reviewed X31 Stage/binder')
    if sha(source)!=SOURCE_SHA or sha(obstacles)!=OBSTACLE_SHA:raise ValueError('wrong exact X32 source input')
    root=json.loads(source.read_text())
    actual=next(t for t in root['traces'] if t['name']=='recover-orbital-stopped')
    # Preserve the actual pinned witness's first complete genuine source row.
    # No generated/heuristic camera substitute. Only the unrelated large
    # remainder is omitted to bound host test consumption.
    first={'pin':root['pin'],'tree':root['tree'],'traces':[{'name':actual['name'],'start':actual['start'],'rows':[actual['rows'][0]]}]}
    swift=os.environ.get('SWIFTC','swiftc')
    flags=[x for f in ('HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY',
                        'HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY',
                        'HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK',
                        'HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE') for x in ('-D',f)]
    with tempfile.TemporaryDirectory(prefix='x32-typed-admission-') as d:
        tmp=Path(d);admission=ADMISSION/'CityAdvancedViewAdmission.swift'
        common=[swift,'-Onone','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-cache-path',tmp/'modules']
        run(*common,admission,HERE/'PublicationGateChecks.swift','-o',tmp/'gate');run(tmp/'gate')
        row=tmp/'first-source-row.json';row.write_text(json.dumps(first,separators=(',',':')))
        overlay=tmp/'CityPracticeStage.proposed.swift'
        run(sys.executable,BINDING/'make-stage-overlay.py',overlay)
        if sha(overlay)!=OVERLAY_SHA:raise ValueError('wrong reviewed X31 disposable Stage overlay')
        with overlay.open('a') as f:f.write('\n'+(HERE/'StagePoseFactoryForHost.swift.txt').read_text())
        ash='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
        if run('git','-C',ROOT,'rev-parse',ash+':native/ios/appearance',capture_output=True,text=True).stdout.strip()!='6bd93c11701b2041c759f6105c1597246fc93d60':raise ValueError('wrong pinned appearance owner')
        appearance=[]
        for name in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcAppearanceSelectionOwner.swift','tests/ZxcSelectionHostChecks.swift']:
            raw=run('git','-C',ROOT,'show',ash+':native/ios/appearance/'+name,capture_output=True,text=True).stdout
            if name.startswith('tests/'):
                anchor='@main @MainActor enum ZxcSelectionHostChecks'
                if raw.count(anchor)!=1:raise ValueError('pinned appearance host-only resource fixture drift')
                raw=raw.split(anchor)[0];name='StoreFixture.swift'
            p=tmp/name;p.write_text(raw);appearance.append(p)
        pose=owner_path('X32_POSE_SOURCE',LAB/'frame/advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift')
        chase=owner_path('X32_CHASE_SOURCE',LAB/'frame/advanced-chase-world-x32')
        material=owner_path('X32_MATERIAL_SOURCE',LAB/'frame/advanced-look-x32/CityAdvancedClearMaterial.swift')
        # Snapshot actual owner files once for deterministic independent tests,
        # not writable copies of another agent's workspace. Report exact input.
        frozen=[]
        for p in (pose,chase/'CityAdvancedChaseCamera.swift',chase/'CityAdvancedChaseWorld.swift',material):
            target=tmp/p.name;target.write_bytes(p.read_bytes());frozen.append(target)
            print(p.name,sha(target),flush=True)
        fs=sources()+[overlay,BINDING/'CityStageComposedSourceBinding.swift',*appearance,*frozen,admission,HERE/'AdvancedViewAdmissionChecks.swift']
        print('X32 actual same-existing-Stage source compiler input',len(fs),'files, one main',flush=True)
        run(*common,*flags,*fs,'-o',tmp/'actual')
        run(tmp/'actual',row,legacy,advanced,composed,obstacles)
        forbidden=tmp/'ForbiddenCapabilities.swift';forbidden.write_bytes((HERE/'ForbiddenCapabilities.swift.txt').read_bytes())
        denied=subprocess.run(list(map(str,[swift,'-swift-version','5','-parse-as-library','-typecheck',
            '-module-cache-path',tmp/'modules',*flags,*fs[:-1],forbidden])),capture_output=True,text=True)
        if denied.returncode==0 or "inaccessible due to 'fileprivate' protection level" not in denied.stderr or "assigning non-escaping parameter 'current' to an '@escaping' closure" not in denied.stderr:
            raise ValueError('private receipt or synchronous current capability forged, or wrong diagnostic: '+denied.stderr[-3000:])
        print('X32_ADMISSION_COMPILER_NEGATIVES_PASS private candidate mint and escaped current callback rejected',flush=True)
        if len(sys.argv)==7:
            # Actual compiled mutant of this newly qualified source. Its
            # foreign-stage host receipt deliberately has all the same
            # numeric values and exact material/camera IDs, but comes
            # from a second distinct native physical session. The source
            # gate must uniquely detect the removed actual owner comparison.
            text=admission.read_text()
            anchor='stamp.bindingID==binding.bindingID,stamp.physicalOwner==p.physicalOwner,'
            if text.count(anchor)!=1:raise ValueError('physical owner mutation anchor drift')
            mutant=tmp/'CityAdvancedViewAdmission.mutant.swift'
            mutant.write_text(text.replace(anchor,'stamp.bindingID==binding.bindingID,',1))
            candidates=[mutant if p==admission else p for p in fs]
            run(*common,*flags,*candidates,'-o',tmp/'mutant')
            red=subprocess.run(list(map(str,[tmp/'mutant',row,legacy,advanced,composed,obstacles])),capture_output=True,text=True)
            if red.returncode==0 or 'same-numeric foreign native physical owner denied' not in red.stdout:
                raise ValueError('wrong physical owner compiled mutant failure: '+red.stdout+red.stderr)
            print('X32_ADMISSION_COMPILED_MUTANT_RED exact physical owner comparison removed',flush=True)

    if sha(BASE)!=STAGE_SHA or sha(BINDING/'CityStageComposedSourceBinding.swift')!=BINDER_SHA:raise ValueError('tracked base changed')
if __name__=='__main__':main()
