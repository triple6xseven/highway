"""X33 real iPhoneOS SDK and five actual shared-pass Metal libraries.
Only disposable owner overlays; tracked Stage, app, original shaders, project,
and public release aliases never change. No physical GPU/launch claim.
"""
import argparse,hashlib,importlib.util,json,os,platform,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1];FRAME=LAB/'frame';APP=LAB/'app';IOS=LAB.parent;ROOT=IOS.parents[1]
X32='fa816bd5069f6e05a76e22c346bb45e296877b43'
ASHLEY='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
ASHLEY_TREE='6bd93c11701b2041c759f6105c1597246fc93d60'
def git(*a):return subprocess.check_output(['git','-C',str(ROOT),*a])
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def verify_x32(p):
    if p.is_symlink() or p.read_bytes()!=git('show',X32+':'+str(p.relative_to(ROOT))):
        raise ValueError('X32 source drift: '+str(p.relative_to(ROOT)))
def swift_group(folder):
    files=sorted(folder.glob('City*.swift'))
    files=[f for f in files if not f.name.endswith(('Checks.swift','Tests.swift'))]
    if not files or any(f.is_symlink() for f in files):raise ValueError('candidate source set invalid: '+str(folder))
    return files
def main():
    if platform.system()!='Darwin':raise ValueError('actual Apple SDK required')
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--stage-flight',action='store_true',help='Include disposable X33 complete Stage flight and actual legacy Metal owners.')
    p.add_argument('--preview-app',action='store_true',help='Typecheck same-native-ID device preview app; no IPA or activation.')
    p.add_argument('--build-app',action='store_true',help='Build actual unsigned same-bundle optimized preview.')
    p.add_argument('--asset-root',type=Path)
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    if a.preview_app and not a.stage_flight:raise ValueError('preview app requires actual Stage flight')
    if a.build_app and not (a.preview_app and a.asset_root and a.output):raise ValueError('app build requires preview SDK and exact asset/output paths')
    prior=FRAME/'stage-composed-metal-x32/verify-apple-sources.py';verify_x32(prior)
    spec=importlib.util.spec_from_file_location('x32_sources',prior)
    x32=importlib.util.module_from_spec(spec);spec.loader.exec_module(x32)
    files=x32.load_x30()
    files=[f for f in files if f.name!='CityVehicleDrawContract.swift']
    for name in ['material','metal']:
        f=IOS/'renderer/materials'/('ZxcMaterialResource.swift' if name=='material' else 'ZxcMaterialMetal.swift')
        verify_x32(f);files.append(f)
    # NativeCityVehicleDraw references the real legacy opaque scenery owner
    # even in the candidate. Keep it real, not a Linux shim.
    legacy=[FRAME/'composite-metal/NativeCityCompositeMetal.swift',
            FRAME/'terrain/metal/NativeCityStockTerrainMetal.swift',
            IOS/'renderer/assets/contract/palm-pack/metal/NativePalmMetal.swift']
    for f in legacy:verify_x32(f);files.append(f)
    stage=LAB/'stage/CityPracticeStage.swift';verify_x32(stage)
    owner=APP/'stage-composed-source-binding'
    bind=owner/'CityStageComposedSourceBinding.swift';verify_x32(bind);files.append(bind)
    for folder in [FRAME/'advanced-pose-x32',FRAME/'advanced-chase-world-x32',FRAME/'advanced-look-x32']:
        for f in swift_group(folder):verify_x32(f);files.append(f)
    if git('rev-parse',ASHLEY+':native/ios/appearance').decode().strip()!=ASHLEY_TREE:raise ValueError('Ashley source owner drift')
    with tempfile.TemporaryDirectory(prefix='highway-x33-sdk-') as d:
        work=Path(d);player=work/'player';stage_path=work/'CityPracticeStage.swift';admission=work/'CityAdvancedViewAdmission.swift'
        if a.stage_flight:
            run(sys.executable,APP/'advanced-stage-flight-x33/make-stage-overlay.py',stage_path)
        else:
            run(sys.executable,owner/'make-stage-overlay.py',stage_path)
            if hashlib.sha256(stage_path.read_bytes()).hexdigest()!=x32.OVERLAY_SHA:raise ValueError('X31 Stage overlay drift')
        run(sys.executable,HERE/'make-admission-overlay.py',admission)
        run(sys.executable,FRAME/'advanced-player-draw-x33/make-player-overlays.py',player)
        files += [stage_path,admission,player/'CityVehicleDrawContract.swift',player/'NativeCityVehicleDraw.swift']
        for name in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcBodyAssetBinding.swift','ZxcAccessoryNativePack.swift','ZxcAccessoryMetal.swift','ZxcAccessoryKitStore.swift','ZxcBodyPresentation.swift','ZxcAppearanceSelectionOwner.swift']:
            f=work/name;f.write_bytes(git('show',ASHLEY+':native/ios/appearance/'+name));files.append(f)
        for folder in [FRAME/'advanced-player-draw-x33',FRAME/'advanced-sky-draw-x33',FRAME/'advanced-player-look-x33',HERE]:
            files+=swift_group(folder)
        flags=['HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33']
        if a.stage_flight:
            flags+=['HIGHWAY_CITY_STAGE_METAL','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW','HIGHWAY_CITY_STAGE_METAL_TEST']
        if a.preview_app:
            candidate=APP/'advanced-preview-adapter-x33';generated=work/'preview-app'
            run(sys.executable,candidate/'make-preview-app-overlays.py',generated)
            files=[f for f in files if f.name!='CityPracticeFrameEvents.swift']
            files += [generated/'CityPracticeFrameEvents.swift',generated/'CityPracticeStageAdapter.swift',candidate/'CityX33PreviewResources.swift']
            diag=APP/'advanced-preview-diagnostics-x33';diag_out=work/'diagnostic-controller'
            run(sys.executable,diag/'make-diagnostics-overlay.py',diag_out)
            files += [diag_out/'CityDevController.swift',diag/'CityX33PreviewDiagnosticUI.swift',diag/'CityX33PreviewDiagnostics.swift']
            target=LAB/'dev-app/TargetInputs.json';verify_x32(target)
            replaced={'CityPracticeStage.swift','CityVehicleDrawContract.swift','NativeCityVehicleDraw.swift','CityPracticeFrameEvents.swift','CityPracticeStageAdapter.swift','CityDevController.swift'}
            for name in json.loads(target.read_text())['swift']:
                f=IOS/name;verify_x32(f)
                if f.name not in replaced and f not in files:files.append(f)
        if len(set(files))!=len(files) or not all(f.is_file() for f in files):raise ValueError('source path graph invalid')
        sdk=run('xcrun','--sdk','iphoneos','--show-sdk-path',capture_output=True,text=True).stdout.strip()
        print('X33 actual iPhoneOS SDK candidate Swift inputs:',len(files),flush=True)
        run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck','-target','arm64-apple-ios16.0' if a.preview_app else 'arm64-apple-ios18.0','-sdk',sdk,'-module-cache-path',work/'modules',*[x for f in flags for x in ('-D',f)],*files)
        run('node',FRAME/'terrain/visual-context-draw/make-context-shader.mjs',work/'Terrain.metal')
        run('node',LAB/'world/vehicle-traffic-composed-metal/make-composed-traffic-shader.mjs',work/'Traffic.metal')
        shaders=[('Terrain',work/'Terrain.metal'),('Traffic',work/'Traffic.metal'),('Street',FRAME/'street-draw-x30/CityStreetDraw.metal'),('Player',player/'ZxcAdvancedPlayer.metal'),('Sky',FRAME/'advanced-sky-draw-x33/CityAdvancedSky.metal')]
        if a.build_app:shaders.append(('default',IOS/'renderer/materials/ZxcMaterialShaders.metal'))
        libs={}
        for name,f in shaders:
            air=work/(name+'.air');lib=work/(name+'.metallib')
            run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',f,'-o',air)
            run('xcrun','--sdk','iphoneos','metallib',air,'-o',lib)
            if not lib.is_file() or lib.stat().st_size==0:raise ValueError('missing actual Metal library '+f.name)
            libs[name]=lib
            print('X33 actual Metal library',lib.name,lib.stat().st_size,flush=True)
        if a.build_app:
            spec=importlib.util.spec_from_file_location('x33_product',HERE/'build-preview-product.py')
            mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
            build=work/'application';build.mkdir()
            mod.build(build,files,[f for f in flags if f!='HIGHWAY_CITY_STAGE_METAL_TEST'],a.asset_root.resolve(),libs,a.output.resolve())
    verify_x32(stage)
    print('X33 actual iPhoneOS SDK and five Metal libraries PASS; no GPU/installation/release claim',flush=True)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
