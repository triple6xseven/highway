"""Private actual Apple offscreen scope39 replay. No IPA, no product selector.
Usage: run.py [--check-plan] REPO OWNER BUILD51_GRAPH REGISTRY FACADES DAMAGE38 SCOPE39 HEIGHT_ROOT ROAD_ROUTE ORBITAL_ROUTE PHYSICAL_OVERLAY STAGE_OVERLAY
"""
from pathlib import Path
import hashlib,sys,platform,subprocess,tempfile,json,importlib.util,os
sys.dont_write_bytecode=True
os.environ["PYTHONDONTWRITEBYTECODE"]="1"
from probe import source,edit
HERE=Path(__file__).resolve().parent
GRAPH='379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408'
def sha(b):return hashlib.sha256(b).hexdigest()
def exact(path,wanted):
    b=path.read_bytes()
    if sha(b)!=wanted:raise ValueError(f'pinned input drift {path}')
    return b
def run(*a):subprocess.run(list(map(str,a)),check=True)
def load(name,path):
    spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def main():
    check=sys.argv[1:2]==['--check-plan']
    args=sys.argv[2:] if check else sys.argv[1:]
    if len(args)!=12:raise SystemExit(__doc__)
    repo,owner,graph,registry,facades,damage,north,height_root,road,orbital,physical_overlay,stage_overlay=map(lambda p:Path(p).resolve(),args)
    assert check or platform.system()=='Darwin','real Mac Metal required'
    solo=repo/'native/ios/solo'
    base=solo/'city-asterion-product-drawable'
    profilePath=solo/'city-stage-latency/apple-profile.py'
    exact(profilePath,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29')
    profile=load('stageProfile',profilePath)
    sys.path.insert(0,str(base))
    import overlay
    files={p.name:p.read_bytes() for p in graph.iterdir()}
    assert len(files)==316 and overlay.digest(files)==GRAPH,'exact Build51 graph'
    damage_bytes=exact(damage,'52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4')
    exact(north,'df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22')
    exact(road,'2befc73beb426e3f5aa38a8e3a174f0bb7217d2151e20a8bfd6a09a4cb41c06a')
    exact(orbital,'99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf')
    hb=exact(height_root/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
    hj=exact(height_root/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
    build=load('northBuild39',solo/'product-package/build.py')
    plan=load('northPlan',base/'package-plan.py')
    with tempfile.TemporaryDirectory(prefix='hwy-north115-metal-') as name:
        d=Path(name)
        test_graph=d/'test-graph'
        run(sys.executable,HERE/'metal-overlay.py',graph,physical_overlay,stage_overlay,test_graph)
        def merged(n):return test_graph/n if (test_graph/n).is_file() else graph/n
        merged_files={n:merged(n).read_bytes() for n in files}
        _,manifest,*_=build.assembly.prepare(owner,d)
        flags=manifest['default_flags']+[overlay.FLAG,'HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE']
        rows,old_shader,shader_paths=build.assembly.asset_and_shaders(owner,d)
        assert build.assembly.sha(build.assembly.canonical(rows))==build.recipe.RESOURCE_SHA
        assert build.assembly.sha(build.assembly.canonical(old_shader))==build.recipe.SHADER_SHA
        prior=d/'old-facades'
        run(sys.executable,owner/'native/ios/city-lab/frame/helios-facade-loader-x36/prepare.py','--prepare',prior)
        extra=plan.plan(owner,registry,facades,prior)
        extra['CityHeliosPhysicalAssetsX44/terrain-asterion-38.json']=damage_bytes
        full=plan.asset_rows(rows,extra)
        shader_paths,shader_rows=plan.shaders(owner,d,shader_paths)
        assert len(full)==95 and plan.sha(plan.canonical(full))==profile.RESOURCE
        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==profile.SHADER
        physical=d/'CityHeliosPhysicalAssetsX44';physical.mkdir()
        for n,b in extra.items():
            if n.startswith('CityHeliosPhysicalAssetsX44/'):(d/n).write_bytes(b)
        hp=d/'CityFullHeightStoreV1';hp.mkdir()
        (hp/'height.bin').write_bytes(hb);(hp/'height.json').write_bytes(hj)
        names={r['name'] for r in manifest['candidate']}
        assert len(names)==192 and build.gpu.EXCLUDED<=names
        additional=set("CityMechanicalConfigurationX44.swift NativeGarageInitialAppearance.swift CityBuildingGlowOrder.swift CityBuildingGlowFrameMetal.swift CityBuildingGlowMetal.swift CityLandmarkDrawData.swift CityLandmarksMetal.swift NativeRelicHunt.swift NativeRelicCatalog.generated.swift NativeRelicDrawPlan.swift NativeCityRelicProgress.swift CityHeliosProductBindingX44.swift CityX44StreetPlacements.swift CityStreetSharedPacket.swift CityAsterionSourcePalette.swift CityBiomeAir.swift CityAsterionScenePacket.swift CityAsterionSceneMetal.swift CityAsterionParkedSort.swift CityAsterionCorePacket.swift CityAsterionDecoration.swift CityFacadeDynamic.swift CityBiomeAirMetal.swift CityShelterLedger.swift CityFirstPresentationGate.swift CityDriveLaunchReceipt.swift CityAsterionPresentationProof.swift CityPracticeFrameEvents.swift CityFullHeightStore.swift CityFullGroundSampler.swift NativeCityMap.swift NativeCityMapSource.generated.swift".split())
        include=(names-build.gpu.EXCLUDED)|additional
        assert include<=set(files)
        selected=[]
        for n in sorted(include):
            p=merged(n)
            if n=='CityX33PreviewResources.swift':
                p=d/n;p.write_text(edit(merged(n).read_text(),build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n'))
            selected.append(p)
        generated=d/'North115AppleProbe.swift';generated.write_text(source(repo))
        print('NORTH115_APPLE_PLAN_PASS '+json.dumps({'baseline':GRAPH,'privateTestGraph':overlay.digest(merged_files),'resourcePlan':profile.RESOURCE,'shaderPlan':profile.SHADER,'macSwift':len(selected),'probeSHA':sha(generated.read_bytes()),'changed':sorted(n for n,v in merged_files.items() if v!=files[n]),'shippingGateChanged':False},sort_keys=True),flush=True)
        if check:return
        # The already-qualified unchanged Build51 SDK graph need not be repeated.
        # Typecheck the actual private changed graph.
        # Neither path generates an IPA, alters a shipped menu or grants display.
        sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
        for label,sources,sdkflags in (
            ('private',[merged(n) for n in sorted(files)],flags+['HIGHWAY_CITY_STAGE_METAL_TEST','HIGHWAY_CITY_STAGE_NORTH115_METAL']),):
            run('xcrun','--sdk','iphoneos','swiftc','-target','arm64-apple-ios16.0','-sdk',sdk,'-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',d/('ios-cache-'+label),*[x for f in sdkflags for x in ('-D',f)],*sources)
            print('NORTH115_IOS16_SDK_PASS variant='+label+' noIPA=true physicalDevice=false',flush=True)
        maclibs=d/'maclibs';maclibs.mkdir()
        for title,sources in shader_paths.items():
            airs=[]
            for j,src in enumerate(sources):
                air=d/f'{title}-mac-{j}.air'
                run('xcrun','--sdk','macosx','metal','-std=metal3.0','-mmacosx-version-min=13.0','-fno-fast-math','-c',src,'-o',air)
                airs.append(air)
            run('xcrun','--sdk','macosx','metallib',*airs,'-o',maclibs/(title+'.metallib'))
        macflags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST','HIGHWAY_CITY_STAGE_NORTH115_METAL']
        run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macflags for x in ('-D',f)],*selected,generated,'-o',d/'probe')
        run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,north,hp,road,orbital)
if __name__=='__main__':main()
