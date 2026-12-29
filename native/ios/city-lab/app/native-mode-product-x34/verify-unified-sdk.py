"""Actual Apple SDK typecheck of unified Canyon and populated native City.
Optional optimized same-ID unsigned product; no install, physical GPU, server, or stable alias activation.
"""
import argparse,hashlib,importlib.util,json,platform,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
PRODUCT=Path(__file__).resolve().parent
LAB=PRODUCT.parents[1];FRAME=LAB/'frame';APP=LAB/'app';IOS=LAB.parent;ROOT=IOS.parents[1]
HERE=FRAME/'stage-populated-metal-x34'
BASE='60f19a3af4cd176c6677045c095b4a65c8c8aff2'
ASHLEY='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
ASHLEY_TREE='6bd93c11701b2041c759f6105c1597246fc93d60'
def git(*a):return subprocess.check_output(['git','-C',str(ROOT),*a])
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def verify(p):
    if p.is_symlink() or p.read_bytes()!=git('show',BASE+':'+str(p.relative_to(ROOT))):raise ValueError('X33 source drift '+str(p))
def group(p):
    q=[x for x in sorted(p.glob('City*.swift')) if not x.name.endswith(('Checks.swift','Tests.swift'))]
    if not q or any(x.is_symlink() for x in q):raise ValueError('missing current source owner '+str(p))
    return q
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--graph-only',action='store_true')
    parser.add_argument('--asset-root',type=Path)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args();graph_only=args.graph_only
    if bool(args.asset_root)!=bool(args.output) or (graph_only and args.output):raise ValueError('build requires asset root, output and actual SDK')
    if not graph_only and platform.system()!='Darwin':raise ValueError('actual Apple SDK required')
    prior=FRAME/'stage-composed-metal-x32/verify-apple-sources.py';verify(prior)
    s=importlib.util.spec_from_file_location('x32_source_graph',prior);mod=importlib.util.module_from_spec(s);s.loader.exec_module(mod)
    files=mod.load_x30()
    replaced={'CityVehicleDrawContract.swift','CityTerrainContextMetal.swift','CityStreetDrawMetal.swift','CityStreetDrawPlan.swift','CityStreetVisualQualification.swift','CityPracticeFrameEvents.swift'}
    files=[f for f in files if f.name not in replaced]
    legacy=[FRAME/'composite-metal/NativeCityCompositeMetal.swift',FRAME/'terrain/metal/NativeCityStockTerrainMetal.swift',
      IOS/'renderer/assets/contract/palm-pack/metal/NativePalmMetal.swift',IOS/'renderer/materials/ZxcMaterialResource.swift',
      IOS/'renderer/materials/ZxcMaterialMetal.swift',APP/'stage-composed-source-binding/CityStageComposedSourceBinding.swift',
      FRAME/'stage-advanced-metal-x33/CityX33SharedPassTransaction.swift']
    for f in legacy:verify(f);files.append(f)
    for folder in [FRAME/'advanced-pose-x32',FRAME/'advanced-chase-world-x32',FRAME/'advanced-look-x32',
                   FRAME/'advanced-player-draw-x33',FRAME/'advanced-sky-draw-x33',FRAME/'advanced-player-look-x33']:
        for f in group(folder):
            verify(f)
            if f.name!='CityAdvancedSkyMetal.swift':files.append(f)
    if git('rev-parse',ASHLEY+':native/ios/appearance').decode().strip()!=ASHLEY_TREE:raise ValueError('Ashley owner drift')
    with tempfile.TemporaryDirectory(prefix='highway-x34-sdk-') as name:
        work=Path(name);player=work/'player';skyStreet=work/'sky-street';app=work/'app';diag=work/'diagnostics';street=work/'cached-street'
        stage=work/'CityPracticeStage.swift';admission=work/'CityAdvancedViewAdmission.swift';terrain=work/'CityTerrainContextMetal.swift';render=work/'CityStageAdvancedMetalResources.swift'
        run(sys.executable,HERE/'make-populated-stage-overlay.py',stage)
        run(sys.executable,FRAME/'stage-advanced-metal-x33/make-admission-overlay.py',admission)
        run(sys.executable,FRAME/'advanced-player-draw-x33/make-player-overlays.py',player)
        run(sys.executable,HERE/'make-terrain-lanes-overlay.py',terrain)
        run(sys.executable,HERE/'make-sky-street-shared-overlays.py',skyStreet)
        run(sys.executable,HERE/'make-populated-renderer-overlay.py',render)
        run(sys.executable,HERE/'make-populated-app-overlay.py',app)
        run(sys.executable,APP/'advanced-preview-diagnostics-x33/make-diagnostics-overlay.py',diag)
        proposal=work/'street.diff'
        run(sys.executable,FRAME/'advanced-frame-cpu-profile-x34/make-street-pair.py',street,'--proposal',proposal)
        if hashlib.sha256(proposal.read_bytes()).hexdigest()!='3d47e7fa4c4efc45cadd4954e5023bdfe69baa5d0451d908c61f8ac2086b7921':raise ValueError('street cache candidate changed')
        streetCat=work/'CityStreetVisualQualification.swift';streetPlan=work/'CityStreetDrawPlan.swift'
        oldPlan=FRAME/'street-draw-x30/CityStreetDrawPlan.swift'
        oldcat=LAB/'world/vehicle-street-visual-qualification/CityStreetVisualQualification.swift'
        verify(oldPlan);verify(oldcat)
        cat=(street/'CityStreetVisualQualification.cached-probe.swift').read_text().split('\n#if HIGHWAY_X34_STREET_PAIR')[0]
        candidate=(street/'CityStreetDrawPlanCachedProbe.swift').read_text()
        anchor='struct CityStreetDrawPlanCachedProbe {'
        plan=oldPlan.read_text().split('struct CityStreetDrawPlan {')[0]+candidate[candidate.index(anchor):].replace(anchor,'struct CityStreetDrawPlan {',1)
        streetCat.write_text(cat);streetPlan.write_text(plan)
        files += [stage,admission,terrain,render,streetCat,streetPlan,skyStreet/'CityAdvancedSkyMetal.swift',skyStreet/'CityStreetDrawMetal.swift',
            player/'CityVehicleDrawContract.swift',player/'NativeCityVehicleDraw.swift',app/'CityPracticeSurface.swift',
            app/'CityPracticeStageAdapter.swift',app/'CityPracticeFrameEvents.swift',app/'CityX33PreviewResources.swift',
            diag/'CityDevController.swift',APP/'advanced-preview-diagnostics-x33/CityX33PreviewDiagnosticUI.swift',
            APP/'advanced-preview-diagnostics-x33/CityX33PreviewDiagnostics.swift',APP/'source-eco-resolution-x34/CitySourceEcoResolution.swift']
        for name in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcBodyAssetBinding.swift','ZxcAccessoryNativePack.swift','ZxcAccessoryMetal.swift','ZxcAccessoryKitStore.swift','ZxcBodyPresentation.swift','ZxcAppearanceSelectionOwner.swift']:
            f=work/name;f.write_bytes(git('show',ASHLEY+':native/ios/appearance/'+name));files.append(f)
        for folder in [FRAME/'advanced-palm-city-x34',LAB/'world/city-buildings-visual-x34',LAB/'world/city-skyline-visual-x34',
                       LAB/'world/vehicle-traffic-parked-x34',HERE]:
            files+=group(folder)
        target=LAB/'dev-app/TargetInputs.json';verify(target)
        replaced |= {'CityPracticeStage.swift','NativeCityVehicleDraw.swift','CityPracticeStageAdapter.swift','CityDevController.swift','CityPracticeSurface.swift','CityX33PreviewResources.swift'}
        for name in json.loads(target.read_text())['swift']:
            f=IOS/name;verify(f)
            if f.name not in replaced and f not in files:files.append(f)
        flags=['HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE',
               'HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33','HIGHWAY_CITY_STAGE_METAL','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE',
               'HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW','HIGHWAY_X34_SHARED_FACADE']
        if len(set(files))!=len(files) or not all(f.is_file() for f in files):raise ValueError('source graph invalid')
        mode=APP/'native-mode-product-x34/join-unified-source.py'
        spec=importlib.util.spec_from_file_location('unified_join',mode)
        join=importlib.util.module_from_spec(spec);spec.loader.exec_module(join)
        files,flags=join.join(work/'unified',files,flags,app)
        if graph_only:
            run('swiftc','-frontend','-parse',*files)
            print('Source graph + Swift lexical parse only:',len(files),'inputs')
            return
        sdk=run('xcrun','--sdk','iphoneos','--show-sdk-path',capture_output=True,text=True).stdout.strip()
        print('X34 unified populated iPhoneOS SDK Swift inputs:',len(files),flush=True)
        run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck','-target','arm64-apple-ios16.0','-sdk',sdk,'-module-cache-path',work/'modules',*[x for f in flags for x in ('-D',f)],*files)
        run('node',FRAME/'terrain/visual-context-draw/make-context-shader.mjs',work/'Terrain.metal')
        run('node',LAB/'world/vehicle-traffic-composed-metal/make-composed-traffic-shader.mjs',work/'Traffic.metal')
        shaders=[('Terrain',work/'Terrain.metal'),('Traffic',work/'Traffic.metal'),('Street',FRAME/'street-draw-x30/CityStreetDraw.metal'),
          ('Player',player/'ZxcAdvancedPlayer.metal'),('Sky',FRAME/'advanced-sky-draw-x33/CityAdvancedSky.metal'),

          ('Buildings',LAB/'world/city-buildings-visual-x34/CityBuildingsVisual.metal'),
          ('Skyline',LAB/'world/city-skyline-visual-x34/CitySkyline.metal'),
          ('Palm',IOS/'renderer/assets/contract/palm-pack/metal/PalmMaterial.metal'),
          ('Parked',LAB/'world/vehicle-traffic-parked-x34/CityParkedTraffic.metal')]
        default_airs=[]
        for i,f in enumerate(join.default_library_sources()):
            air=work/('default-'+str(i)+'.air')
            run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',f,'-o',air)
            default_airs.append(air)
        default=work/'default.metallib'
        run('xcrun','--sdk','iphoneos','metallib',*default_airs,'-o',default)
        if not default.is_file() or default.stat().st_size==0:raise ValueError('missing actual canonical Canyon + City default library')
        print('Unified actual default Metal library',default.stat().st_size,flush=True)
        libs={'default':default}
        for title,f in shaders:
            air=work/(title+'.air');lib=work/(title+'.metallib')
            run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',f,'-o',air)
            run('xcrun','--sdk','iphoneos','metallib',air,'-o',lib)
            if not lib.is_file() or lib.stat().st_size==0:raise ValueError('missing actual library')
            libs[title]=lib
            print('X34 actual Metal library',lib.name,lib.stat().st_size,flush=True)
        if args.output:
            spec=importlib.util.spec_from_file_location('unified_build',PRODUCT/'build-unified-product.py')
            product=importlib.util.module_from_spec(spec);spec.loader.exec_module(product)
            build=work/'application';build.mkdir()
            product.build(build,files,flags,args.asset_root.resolve(),libs,args.output.resolve())
    print('X34 populated native app actual iPhoneOS SDK and ten Metal libraries PASS; no GPU or app installation')
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
