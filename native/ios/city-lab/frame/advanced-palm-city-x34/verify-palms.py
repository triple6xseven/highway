"""Actual original source and native host/Apple SDK qualification, no device claim."""
import argparse,hashlib,importlib.util,os,platform,subprocess,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent;FRAME=HERE.parent;LAB=FRAME.parent;ROOT=LAB.parents[2];WORLD=LAB/'world'
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def import_owner(name,path):
    spec=importlib.util.spec_from_file_location(name,path);obj=importlib.util.module_from_spec(spec);spec.loader.exec_module(obj);return obj
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('mode',choices=['host','mutants','iphoneos']);p.add_argument('--west',type=Path);p.add_argument('--actual',type=Path);p.add_argument('--population',type=Path);a=p.parse_args()
    if a.mode=='iphoneos' and platform.system()!='Darwin':raise ValueError('actual Apple SDK required; no Metal shim')
    if a.mode!='iphoneos' and not a.west:raise ValueError('exact X25 terrain-west.json required for genuine archive admission')
    if bool(a.actual)!=bool(a.population):raise ValueError('actual X32 source+X34 population fixtures are paired')
    mod=import_owner('x30',FRAME/'x30-composition-qualification/verify-perspective-scene.py')
    fs=[f for f in mod.sources(False) if f.name!='PerspectiveSceneChecks.swift']
    defs=['HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY',
        'HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY']
    with tempfile.TemporaryDirectory(prefix='x34-palm-') as name:
        t=Path(name);src=HERE/'CityAdvancedPalmCatalogue.swift';tests=HERE/'PalmCityHostChecks.swift'
        if a.mode=='iphoneos':
            # Exact existing X33 Apple source graph plus our typed packet and
            # original NativePalmMetal. Use genuine X32 typed Stage overlay;
            # no fake framework/SDK or Linux stand-in for this gate.
            before=import_owner('admission',LAB/'app/advanced-view-admission-x32/tests/verify-admission.py')
            fs=before.sources();stage=t/'CityPracticeStage.swift'
            run(sys.executable,LAB/'app/stage-composed-source-binding/make-stage-overlay.py',stage)
            if sha(stage)!=before.OVERLAY_SHA:raise ValueError('wrong original Stage overlay')
            ash='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f'
            def git(*args):return subprocess.check_output(['git','-C',str(ROOT),*args])
            if git('rev-parse',ash+':native/ios/appearance').decode().strip()!='6bd93c11701b2041c759f6105c1597246fc93d60':raise ValueError('wrong appearance tree')
            appearance=[]
            for f in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcBodyAssetBinding.swift','ZxcAccessoryNativePack.swift','ZxcAccessoryMetal.swift','ZxcAccessoryKitStore.swift','ZxcBodyPresentation.swift','ZxcAppearanceSelectionOwner.swift']:
                path=t/f;path.write_bytes(git('show',ash+':native/ios/appearance/'+f));appearance.append(path)
            fs += [stage,LAB/'app/stage-composed-source-binding/CityStageComposedSourceBinding.swift',*appearance,
                FRAME/'advanced-pose-x32/CityAdvancedVehiclePoseBinding.swift',FRAME/'advanced-chase-world-x32/CityAdvancedChaseCamera.swift',
                FRAME/'advanced-chase-world-x32/CityAdvancedChaseWorld.swift',FRAME/'advanced-look-x32/CityAdvancedClearMaterial.swift',
                LAB/'app/advanced-view-admission-x32/CityAdvancedViewAdmission.swift',mod.PALM/'metal/NativePalmMetal.swift',src,HERE/'CityAdvancedPalmPacket.swift',HERE/'CityAdvancedPalmMetal.swift']
            flags=[x for f in ['HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK'] for x in ('-D',f)]
            sdk=run('xcrun','--sdk','iphoneos','--show-sdk-path',capture_output=True,text=True).stdout.strip()
            run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-target','arm64-apple-ios18.0','-sdk',sdk,'-module-cache-path',t/'modules','-typecheck',*flags,*fs)
            run('xcrun','--sdk','iphoneos','metal','-fno-fast-math','-c',mod.PALM/'metal/PalmMaterial.metal','-o',t/'Palm.air')
            run('xcrun','--sdk','iphoneos','metallib',t/'Palm.air','-o',t/'Palm.metallib');assert (t/'Palm.metallib').stat().st_size>0
            print('X34_PALM_APPLE_SDK_PASS actual typed renderer and original Palm metallib; not actual GPU')
            return
        run('node',HERE/'generate-palms.mjs',t/'source');run('node',HERE/'generate-palms.mjs',t/'repeat')
        for f in ['PalmCityPlacements.json','PalmCitySourceCases.json']:
            if sha(t/'source'/f)!=sha(t/'repeat'/f):raise ValueError('nondeterministic source fixture '+f)
        if (t/'source/PalmCityPlacements.json').read_bytes()!=(HERE/'fixtures/PalmCityPlacements.json').read_bytes():raise ValueError('tracked actual source fixture drift')
        swift=os.environ.get('SWIFTC','swiftc');flags=[x for f in defs for x in ('-D',f)]
        common=[swift,'-Onone','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-cache-path',t/'modules',*flags,*fs]
        binary=t/'checks';args=[HERE/'fixtures/PalmCityPlacements.json',t/'source/PalmCitySourceCases.json',a.west,WORLD/'fixtures/HeliosOrbitalTiles.json']
        if a.actual:args += [a.actual,a.population]
        run(*common,src,tests,'-o',binary);run(binary,*args)
        if a.mode=='mutants':
            for tag,old,new,want in [
                ('source-sha','CityArchiveDigest.hex(data)==sourceSHA256','true','invalid source admitted same-size changed visual metadata'),
                ('distance','if d>limit{continue}','if false{continue}','exact ordered source rows'),
                ('hide-damage','time-hit.at<16{continue}','time-hit.at<0{continue}','invalidSource'),
                ('capacity','if visible.count>Self.ecoCapacity{visible.sort','if false{visible.sort','exact ordered source rows'),
                ('foreign-hit','guard physicalIDs.contains(h.id),','guard true,','invalid source admitted event 0'),
            ]:
                code=src.read_text();assert code.count(old)==1,tag;mutant=t/'CityAdvancedPalmCatalogue.mutant.swift';mutant.write_text(code.replace(old,new,1))
                run(*common,mutant,tests,'-o',binary);r=subprocess.run(list(map(str,[binary,*args])),capture_output=True,text=True)
                if r.returncode==0 or want not in r.stdout:raise ValueError('wrong red '+tag+': '+r.stdout+r.stderr)
                print('X34_PALM_COMPILED_MUTANT_RED',tag,want,flush=True)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
