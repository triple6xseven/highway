"""Actual complete X30 CPU owner and Apple SDK/Metal source frame entry."""
import importlib.util
import os
from pathlib import Path
import platform
import subprocess
import sys
import tempfile

HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
WORLD=LAB/'world'; FRAME=LAB/'frame'; TERRAIN=FRAME/'terrain'; APP=LAB/'app'; RENDERER=LAB.parent/'renderer'
ASSETS=RENDERER/'assets/contract'; PALM=ASSETS/'palm-pack'; INPUT=LAB.parent/'platform/input'
sys.dont_write_bytecode=True

def component(env,default):
    # Independent worktree owner paths are only for pre-integration tests.
    return Path(os.environ.get(env,default)).resolve()

def run(*a,**kw):
    return subprocess.run(list(map(str,a)),check=True,**kw)

def sources(apple):
    owner=WORLD/'vehicle-traffic-material-metal/verify.py'
    spec=importlib.util.spec_from_file_location('x30_traffic_x29_sources',owner)
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    files=mod.sources()
    if files[-1].name!='MaterialHostChecks.swift':raise ValueError('unexpected original test main')
    files=list(files[:-1])
    files += [
        RENDERER/'NativeRendererMath.swift',FRAME/'vehicle-pose/CityVehiclePose.swift',
        ASSETS/'NativeAssetCatalog.swift',FRAME/'CityFrameBinding.swift',TERRAIN/'CityTerrainPack.swift',
        PALM/'NativePalmPack.swift',PALM/'NativePalmInstance.swift',PALM/'metal/NativePalmDrawContract.swift',
        LAB/'visual-replay/CityVisualReplay.swift',TERRAIN/'metal/CityStockTerrainContract.swift',
        FRAME/'composite-metal/CityCompositeAdmission.swift',FRAME/'vehicle-draw/CityVehicleDrawContract.swift',
        FRAME/'chase-camera/CityChaseWorld.swift',FRAME/'chase-camera/CityChaseCamera.swift',
        FRAME/'composite-metal/CitySharedChaseView.swift',FRAME/'live-material-qualification/CityLiveClearMaterial.swift',
        LAB/'package/CityPracticeResourceBundle.swift',LAB/'package/advanced-v1/CityPracticeAdvancedResourcesV1.swift',
        APP/'CityPracticeFrameEvents.swift',APP/'CityPracticeInputBinding.swift',
        INPUT/'LandscapeArrowInput.swift',INPUT/'LandscapeArrowData.generated.swift',INPUT/'surface/ArrowTouchDispatch.swift',
        LAB/'stage/CityPracticeStage.swift',APP/'qualified-recovery-adapter/CityQualifiedRecoveryAdapter.swift',
        TERRAIN/'visual-context-selection/CityTerrainVisualSelection.swift',
        TERRAIN/'visual-context-resource/CityTerrainVisualResource.swift',
        WORLD/'vehicle-street-visual-qualification/CityStreetVisualQualification.swift',
        WORLD/'vehicle-street-mesh-qualification/CityStreetMeshPack.swift',
        WORLD/'street-advert-texture/CityStreetAdvertAtlas.swift']
    terrain=component('X30_TERRAIN_OWNER',TERRAIN/'visual-context-draw')
    traffic=component('X30_TRAFFIC_OWNER',WORLD/'vehicle-traffic-composed-metal')
    street=component('X30_STREET_OWNER',FRAME/'street-draw-x30')
    source=component('X30_SOURCE_OWNER',APP/'logical-frame-admission')
    resource=component('X30_RESOURCE_OWNER',LAB/'package/composed-visual-v1')
    root=component('X30_COORDINATOR_OWNER',FRAME/'x30-shared-metal-coordinator')
    files += [terrain/'CityTerrainContextDrawPlan.swift',traffic/'CityTrafficFullContextAuthority.swift',
        traffic/'CityTrafficComposedPlan.swift',street/'CityStreetDrawPlan.swift',source/'CityLogicalFrameAdmission.swift',
        resource/'CityComposedVisualResources.swift',root/'CityX30SharedPassTransaction.swift',
        HERE/'PerspectiveSceneChecks.swift']
    if apple:
        files += [terrain/'CityTerrainContextMetal.swift',traffic/'CityTrafficComposedMetal.swift',
            WORLD/'street-advert-texture/CityStreetAdvertMetal.swift',street/'CityStreetDrawMetal.swift',
            root/'CityX30SharedMetalCoordinator.swift',HERE/'MetalTarget.swift']
    paths=list(dict.fromkeys(Path(p).resolve() for p in files))
    if not all(p.is_file() for p in paths):raise ValueError('missing exact composed source path: '+str([p for p in paths if not p.is_file()]))
    return paths

def main():
    if len(sys.argv)<2:raise ValueError('host-fixture <perspective.json> <composed-root> <legacy-root> <advanced-root> | iphoneos | macos-metal <same four args>')
    action=sys.argv[1]
    if action not in ('host-fixture','iphoneos','macos-metal'):raise ValueError('wrong scene gate')
    apple=action!='host-fixture'
    if apple and platform.system()!='Darwin':raise ValueError('actual Apple SDK/Mac device required; no fallback')
    if action=='iphoneos' and len(sys.argv)!=2 or action!='iphoneos' and len(sys.argv)!=6:raise ValueError('wrong scene gate inputs')
    cc=[os.environ.get('SWIFTC','swiftc')] if not apple else ['xcrun','--sdk','iphoneos' if action=='iphoneos' else 'macosx','swiftc']
    definitions=['HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY',
      'HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY',
      'HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY']
    if apple:definitions+=['HIGHWAY_X30_QA_METAL']
    flags=[x for d in definitions for x in ('-D',d)]
    files=sources(apple)
    print(f'X30_QA_SCENE {action}, compiling {len(files)} distinct owner sources (one main)',flush=True)
    with tempfile.TemporaryDirectory() as work:
        tmp=Path(work)
        common=['-swift-version','5','-parse-as-library','-module-cache-path',tmp/'modules',*flags,*files]
        if action=='iphoneos':
            sdk=run('xcrun','--sdk','iphoneos','--show-sdk-path',capture_output=True,text=True).stdout.strip()
            run(*cc,*common,'-target','arm64-apple-ios18.0','-sdk',sdk,'-typecheck')
        else:
            run(*cc,'-Onone','-whole-module-optimization',*common,'-o',tmp/'scene')
        libs=[]
        if apple:
            terrain=component('X30_TERRAIN_OWNER',TERRAIN/'visual-context-draw')
            traffic=component('X30_TRAFFIC_OWNER',WORLD/'vehicle-traffic-composed-metal')
            street=component('X30_STREET_OWNER',FRAME/'street-draw-x30')
            run('node',terrain/'make-context-shader.mjs',tmp/'Terrain.metal')
            run('node',traffic/'make-composed-traffic-shader.mjs',tmp/'Traffic.metal')
            sdk_name='iphoneos' if action=='iphoneos' else 'macosx'
            for name,shader in [('Terrain',tmp/'Terrain.metal'),('Traffic',tmp/'Traffic.metal'),('Street',street/'CityStreetDraw.metal')]:
                lib=tmp/(name+'.metallib');air=tmp/(name+'.air')
                run('xcrun','--sdk',sdk_name,'metal','-fno-fast-math','-c',shader,'-o',air)
                run('xcrun','--sdk',sdk_name,'metallib',air,'-o',lib)
                if lib.stat().st_size==0:raise ValueError('empty actual Metal library')
                libs.append(lib)
        if action=='iphoneos':
            print('X30_QA_ACTUAL_IPHONEOS_COMPOSED_SDK_PASS: complete actual coordinator + harness + 3 libraries; not GPU proof')
        else:
            run(tmp/'scene',*map(Path,sys.argv[2:]),*libs)
if __name__=='__main__':
    main()
