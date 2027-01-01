"""Actual Build51 City Expanded ground-contact paired Mac Metal qualification.
No IPA, live Stage changes, repo writes or drawable entitlement.
Usage: run.py [--check-plan] ashleyRepo ownerRepo build51Graph registry facades damage38 route heightRoot resultDirectory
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
    if len(args)!=9:raise SystemExit(__doc__)
    repo,owner,graph,registry,facades,damage,route,height_root,result=map(lambda p:Path(p).resolve(),args)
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
    exact(route,'1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293')
    hb=exact(height_root/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
    hj=exact(height_root/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
    contact=repo/'native/ios/nextgen/city-contact'
    build=load('contactBuild39',solo/'product-package/build.py')
    plan=load('contactPlan',base/'package-plan.py')
    with tempfile.TemporaryDirectory(prefix='hwy-contact-scene-') as name:
        d=Path(name)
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
        # Exact same 13 original shader libraries; a fourteenth test-only
        # library differs in Terrain only. Compare the actual original and
        # candidate renderer bindings, not a synthetic stand-alone kernel.
        assert len(shader_paths['Terrain'])==1
        paired=d/'contact-overlay'
        run(sys.executable,contact/'prepare-candidate.py',shader_paths['Terrain'][0],graph/'CityTerrainContextMetal.swift',paired)
        candidate=paired/'CityTerrainContextCandidate.metal'
        exact(candidate,'53914b8ec2c5219ac6d8c0074735cf9ca2419ffde2cde68918818fc24d05eddf')
        exact(paired/'CityTerrainContextMetal.swift','3c2f897660dad50ccff39f8e71b69b4f39e124e9b75febd99d0394b0ab4e7051')
        # Test-only selection in the isolated emitted owner. In A, old
        # library AND no new fragment constant bind. In O, actual candidate
        # library with exactly .disabled. E alone supplies live pose data.
        s=(paired/'CityTerrainContextMetal.swift').read_text()
        s=edit(s,'''        #if HIGHWAY_CITY_CONTACT_RECEIVER_CANDIDATE
        let contact=CityGroundContact.make(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,
            floor:g.y,gx:g.gx,gz:g.gz,isTerrain:g.kind == .terrain)
        #else
        let contact=CityGroundContact.Uniform.disabled // paired identity control
        #endif''','''        let contact=CityContactSceneSwitch.enabled ? CityGroundContact.make(x:b.x,z:b.z,altitude:b.altitude,azimuth:b.azimuth,
            floor:g.y,gx:g.gx,gz:g.gz,isTerrain:g.kind == .terrain) : .disabled''')
        s=edit(s,'''        var localContact=contact
        e.setFragmentBytes(&localContact,length:32,index:2)''','''        if CityContactSceneSwitch.candidate {
            var localContact=contact
            e.setFragmentBytes(&localContact,length:32,index:2)
        }''')
        # Single-threaded @MainActor test; no public/live flag.
        s+='\n@MainActor enum CityContactSceneSwitch { static var candidate=false;static var enabled=false }\n'
        (paired/'CityTerrainContextMetal.swift').write_text(s)
        names={r['name'] for r in manifest['candidate']}
        assert len(names)==192 and build.gpu.EXCLUDED<=names
        additional=set("CityMechanicalConfigurationX44.swift NativeGarageInitialAppearance.swift CityBuildingGlowOrder.swift CityBuildingGlowFrameMetal.swift CityBuildingGlowMetal.swift CityLandmarkDrawData.swift CityLandmarksMetal.swift NativeRelicHunt.swift NativeRelicCatalog.generated.swift NativeRelicDrawPlan.swift NativeCityRelicProgress.swift CityHeliosProductBindingX44.swift CityX44StreetPlacements.swift CityStreetSharedPacket.swift CityAsterionSourcePalette.swift CityBiomeAir.swift CityAsterionScenePacket.swift CityAsterionSceneMetal.swift CityAsterionParkedSort.swift CityAsterionCorePacket.swift CityAsterionDecoration.swift CityFacadeDynamic.swift CityBiomeAirMetal.swift CityShelterLedger.swift CityFirstPresentationGate.swift CityDriveLaunchReceipt.swift CityAsterionPresentationProof.swift CityPracticeFrameEvents.swift CityFullHeightStore.swift CityFullGroundSampler.swift".split())
        include=(names-build.gpu.EXCLUDED)|additional
        assert include<=set(files) and {'CityTerrainContextMetal.swift','CityFullHeightStore.swift','CityFullGroundSampler.swift'}<=include
        selected=[]
        for n in sorted(include):
            p=graph/n
            if n=='CityX33PreviewResources.swift':
                p=d/n;p.write_text(edit((graph/n).read_text(),build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n'))
            elif n=='CityPracticeStage.swift':
                ext=exact(solo/'city-expanded-admission/AppleQualificationExtension.swift.txt','45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab').decode()
                p=d/n;p.write_text((graph/n).read_text()+'\n'+ext)
            elif n=='CityTerrainContextMetal.swift':p=paired/n
            selected.append(p)
        exact(contact/'CityGroundContact.swift','1742f70bb71e74136295c1c043211cbbaf19df438a4c1888fc766e05284a99dd')
        selected.append(contact/'CityGroundContact.swift')
        generated=d/'ContactSceneProbe.swift';generated.write_text(source(repo))
        identities={'baseGraph':GRAPH,'resourcePlan':profile.RESOURCE,'originalShaderPlan':profile.SHADER,
                    'originalTerrainSHA':sha(shader_paths['Terrain'][0].read_bytes()),'candidateTerrainSHA':sha(candidate.read_bytes()),
                    'testOwnerSHA':sha((paired/'CityTerrainContextMetal.swift').read_bytes()),'probeSHA':sha(generated.read_bytes()),
                    'macSwiftFiles':len(selected),'sourceFiles':{p.name:sha(p.read_bytes()) for p in selected}}
        assert identities['originalTerrainSHA']=='efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146'
        if check:
            print('CONTACT_FULL_SCENE_PLAN_PASS '+json.dumps(identities,sort_keys=True));return
        maclibs=d/'maclibs';maclibs.mkdir()
        all_paths=dict(shader_paths);all_paths['TerrainContactCandidate']=[candidate]
        assert len(all_paths)==14
        for title,sources in all_paths.items():
            airs=[]
            for j,src in enumerate(sources):
                air=d/f'{title}-mac-{j}.air'
                run('xcrun','--sdk','macosx','metal','-std=metal3.0','-mmacosx-version-min=13.0','-fno-fast-math','-c',src,'-o',air)
                airs.append(air)
            run('xcrun','--sdk','macosx','metallib',*airs,'-o',maclibs/(title+'.metallib'))
        run('xcrun','--sdk','iphoneos','metal','-std=metal3.0','-mios-version-min=16.0','-fno-fast-math','-c',candidate,'-o',d/'contact-ios.air')
        run('xcrun','--sdk','iphoneos','metallib',d/'contact-ios.air','-o',d/'contact-ios.metallib')
        compatibility=load('contactCompat16',solo/'metal-deployment-hotfix/compat.py')
        identities['candidateIOS16AIR']=compatibility.verify_metal((d/'contact-ios.metallib').read_bytes())
        identities['macLibrarySHA']={p.name:sha(p.read_bytes()) for p in sorted(maclibs.glob('*.metallib'))}
        macflags=[f for f in flags if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
        run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',d/'mac-cache',*[x for f in macflags for x in ('-D',f)],*selected,generated,'-o',d/'probe')
        result.mkdir()
        (result/'identities.json').write_text(json.dumps(identities,sort_keys=True,indent=2)+'\n')
        run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,route,result)
        run(sys.executable,HERE/'compare.py',result)
if __name__=='__main__':main()
