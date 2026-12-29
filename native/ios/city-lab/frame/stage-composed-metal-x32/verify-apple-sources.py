"""Typecheck the isolated X32 source composition on actual iPhoneOS SDK.
No device run, no activated Stage/app, no fake Metal or appearance store.
Only exact read-only X31 and Ashley owner source plus X32 candidates.
"""
import argparse
import hashlib
import importlib.util
import os
import platform
import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
IOS=LAB.parent
ROOT=IOS.parents[1]
APP=LAB/'app'
FRAME=LAB/'frame'
X31='6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c'
ASHLEY='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
ASHLEY_APPEARANCE='6bd93c11701b2041c759f6105c1597246fc93d60'
STAGE_SHA='e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88'
OVERLAY_SHA='0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540'

def git(*args):
    return subprocess.check_output(['git','-C',str(ROOT),*args])

def run(*args,**kwargs):
    return subprocess.run(list(map(str,args)),check=True,**kwargs)

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def verify_base(path):
    rel=str(path.relative_to(ROOT));expected=git('show',X31+':'+rel)
    if path.is_symlink() or path.read_bytes()!=expected:raise ValueError('X31 source drift: '+rel)

def load_x30():
    file=FRAME/'x30-composition-qualification/verify-perspective-scene.py'
    verify_base(file)
    spec=importlib.util.spec_from_file_location('x30_pinned_sources',file)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    # The original owner code supplies the compile-path graph. No override
    # environment is permitted for this combined exact public SDK gate.
    if any(k.startswith('X30_') and k.endswith('_OWNER') for k in os.environ):
        raise ValueError('source owner override forbidden')
    skip={'PerspectiveSceneChecks.swift','MetalTarget.swift','CityX30SharedMetalCoordinator.swift','CityLogicalFrameAdmission.swift','CityPracticeStage.swift'}
    files=[p for p in module.sources(True) if p.name not in skip]
    for p in files:verify_base(p)
    return files

def main():
    if platform.system()!='Darwin':raise ValueError('actual Apple SDK required')
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--resources-only',action='store_true',help='Only compile the reusable resource owner, not the combined typed advanced path.')
    a=p.parse_args()
    stage=LAB/'stage/CityPracticeStage.swift'
    if sha(stage)!=STAGE_SHA:raise ValueError('tracked Stage modified')
    files=load_x30()
    for name in ['material','metal']:
        f=IOS/'renderer/materials'/('ZxcMaterialResource.swift' if name=='material' else 'ZxcMaterialMetal.swift')
        verify_base(f);files.append(f)
    with tempfile.TemporaryDirectory(prefix='highway-x32-sdk-') as tmp:
        work=Path(tmp)
        overlay=work/'CityPracticeStage.swift'
        binder=APP/'stage-composed-source-binding'
        for f in [binder/'CityStageComposedSourceBinding.swift',binder/'make-stage-overlay.py',binder/'StageComposedCapability.swift.txt']:verify_base(f)
        run(sys.executable,binder/'make-stage-overlay.py',overlay)
        if sha(overlay)!=OVERLAY_SHA:raise ValueError('X31 Stage overlay drift')
        files += [overlay,binder/'CityStageComposedSourceBinding.swift',HERE/'CityStageComposedMetalResources.swift']
        flags=['-D','HIGHWAY_CITY_CHASE_VIEW']
        if not a.resources_only:
            if git('rev-parse',ASHLEY+':native/ios/appearance').decode().strip()!=ASHLEY_APPEARANCE:raise ValueError('wrong foreign source owner')
            foreign=['BodyKitSelection.swift','BodyLookBook.swift','ZxcBodyAssetBinding.swift','ZxcAccessoryNativePack.swift','ZxcAccessoryMetal.swift','ZxcAccessoryKitStore.swift','ZxcBodyPresentation.swift','ZxcAppearanceSelectionOwner.swift']
            for name in foreign:
                path=work/name;path.write_bytes(git('show',ASHLEY+':native/ios/appearance/'+name));files.append(path)
            # List only actual production candidate declarations, never host
            # test mains, controlled source fixture or synthetic store.
            groups=[FRAME/'advanced-pose-x32',FRAME/'advanced-chase-world-x32',FRAME/'advanced-look-x32',APP/'advanced-view-admission-x32']
            for folder in groups:
                candidates=sorted(folder.glob('City*.swift'))
                candidates=[f for f in candidates if not f.name.endswith(('Checks.swift','Tests.swift'))]
                if not candidates or any(f.is_symlink() for f in candidates):raise ValueError('missing exact X32 candidate: '+str(folder))
                files+=candidates
            flags+=['-D','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','-D','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE']
        if len(set(files))!=len(files) or not all(f.is_file() for f in files):raise ValueError('source path graph invalid')
        sdk=run('xcrun','--sdk','iphoneos','--show-sdk-path',capture_output=True,text=True).stdout.strip()
        print('X32 actual iPhoneOS SDK candidate Swift inputs:',len(files),flush=True)
        run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck','-target','arm64-apple-ios18.0','-sdk',sdk,'-module-cache-path',work/'modules',*flags,*files)
    if sha(stage)!=STAGE_SHA:raise ValueError('tracked Stage modified')
    print('X32 actual iPhoneOS SDK source-only '+('resource owner' if a.resources_only else 'advanced pose/view/material/admission/Metal source')+' typecheck PASS; no GPU or activation')

if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
