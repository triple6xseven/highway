#!/usr/bin/env python3
"""One actual private simulator outer menu/showroom/source-camera Stage witness; never a player app, physical display or product package."""
from pathlib import Path
import hashlib,json,math,plistlib,platform,re,shutil,subprocess,sys,time,uuid
here=Path(__file__).resolve().parent
assert __debug__ and sys.platform=='darwin' and platform.machine()=='x86_64' and len(sys.argv)==8
selected,sdkproof,stock,assets,msl,oracle,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists();out.mkdir()
H=lambda b:hashlib.sha256(b).hexdigest(); C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
manifest=json.loads((here/'OUTER-GRAPH.json').read_bytes());flags=manifest['simulatorOuterWitnessFlags'];leaves=sorted(selected.glob('*.swift'));roster={p.name:H(p.read_bytes())for p in leaves}
assert len(leaves)==len(list(selected.iterdir()))==manifest['leaves']==479 and H(C(roster))==manifest['simulatorOuterWitnessGraph'] and flags==manifest['deviceFlags']+['HIGHWAY_NATIVE_ACADEMY_UI_WITNESS','HIGHWAY_NATIVE_ACADEMY_CAMERA_UI_WITNESS','HIGHWAY_NATIVE_ACADEMY_OUTER_UI_WITNESS']
assert len(flags)==len(set(flags))==90 and 'HIGHWAY_NATIVE_ACADEMY_PRODUCT' not in flags and not manifest['productActivation']
proof=json.loads((sdkproof/'SDK-RECEIPT.json').read_bytes());assert proof['sourceGraph']==manifest['devicePrivateGraph'] and proof['flags']==manifest['deviceFlags'] and proof['actualAppleSDKTypecheck'] and not proof['productActivation']
def run(args,timeout,**kwargs):return subprocess.run(args,check=True,timeout=timeout,**kwargs)
def query(args,timeout=60):return subprocess.check_output(args,timeout=timeout,text=True).strip()
def sim(*args,timeout=60):return run(['xcrun','simctl',*args],timeout)
def ask(*args,timeout=60):return query(['xcrun','simctl',*args],timeout)
repo=Path(query(['git','-C',str(here),'rev-parse','--show-toplevel']));rev=query(['git','-C',str(here),'rev-parse','HEAD']);assert re.fullmatch('[a-f0-9]{40}',rev) and proof['qualificationRevision']==rev==proof['exactDeviceSourceRevision']
pins=json.loads((here/'RESOURCE-PINS.json').read_bytes());bundle='io.github.triple6xseven.highway.privateacademycityouterstage';app=out/'PrivateAcademyCityOuterStageWitness.app';app.mkdir()
for file,pin in {**pins['existingRequiredWitnessSubset'],**pins['newSourceResourceLeaves']}.items():
    p=assets/file;b=p.read_bytes();assert len(b)==pin['bytes'] and H(b)==pin['sha256'],file;q=app/file;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(b)
for file,d in pins['stockBaseWitnessLeaves'].items():
    b=(stock/file).read_bytes();assert H(b)==d,file;(app/file).write_bytes(b)
# Actual simulator-compiled named libraries, not device MTLB substitution.
source=repo/'native/ios/solo'
compiled={}
for library,items in pins['simulatorExistingMetalSourcePins'].items():
    air=[]
    for i,(name,sha) in enumerate(items.items()):
        p=source/name;assert H(p.read_bytes())==sha,name;q=out/(library+str(i)+'.air');run(['xcrun','--sdk','iphonesimulator','metal','-c',str(p),'-o',str(q)],180);air.append(q)
    q=app/(library+'.metallib');run(['xcrun','--sdk','iphonesimulator','metallib',*map(str,air),'-o',str(q)],180);b=q.read_bytes();assert b[:4]==b'MTLB';compiled[q.name]=H(b)
assert H(msl.read_bytes())==pins['MSLSourceSHA256'];switchair=out/'SwitchbackScene.air';q=app/'SwitchbackScene.metallib';run(['xcrun','--sdk','iphonesimulator','metal','-c',str(msl),'-o',str(switchair)],180);run(['xcrun','--sdk','iphonesimulator','metallib',str(switchair),'-o',str(q)],180);b=q.read_bytes();assert b[:4]==b'MTLB';compiled[q.name]=H(b)
# Full original showroom source capsule, including driver and the authentic
# remaining source mesh. Its existing Academy overlap must be byte-identical.
showroom_source=source/'original-gameplay-product'
run([sys.executable,'-B',str(here/'restore-showroom.py'),str(showroom_source),str(app)],60)
x=showroom_source/'OriginalShowroom.metal.txt';raw=x.read_bytes();assert H(raw)==pins['originalShowroomMetalSourceSHA256'];showroom_msl=out/'OriginalShowroom.metal';showroom_msl.write_bytes(raw);air=out/'OriginalShowroom.air';q=app/'OriginalShowroom.metallib';run(['xcrun','--sdk','iphonesimulator','metal','-c',str(showroom_msl),'-o',str(air)],180);run(['xcrun','--sdk','iphonesimulator','metallib',str(air),'-o',str(q)],180);b=q.read_bytes();assert b[:4]==b'MTLB';compiled[q.name]=H(b)
plist={'CFBundleExecutable':'AcademyWitness','CFBundleName':'PrivateAcademyCityOuterStageWitness','CFBundleIdentifier':bundle,'CFBundlePackageType':'APPL','CFBundleInfoDictionaryVersion':'6.0','CFBundleShortVersionString':'0.0.0','CFBundleVersion':'1','MinimumOSVersion':'16.0','CFBundleSupportedPlatforms':['iPhoneSimulator'],'UIDeviceFamily':[1],'UIRequiresFullScreen':True,'UIViewControllerBasedStatusBarAppearance':True,'UISupportedInterfaceOrientations':['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],'UIApplicationSceneManifest':{'UIApplicationSupportsMultipleScenes':False,'UISceneConfigurations':{'UIWindowSceneSessionRoleApplication':[{'UISceneConfigurationName':'Private actual Academy Stage witness'}]}},'UILaunchScreen':{},'WitnessGraph':manifest['simulatorOuterWitnessGraph'],'WitnessRevision':rev,'ExactDeviceGraph':manifest['devicePrivateGraph'],'ExactDeviceSourceRevision':rev,'HighwayNativeSourceRevision':rev,'HighwaySourceRevision':rev}
(app/'Info.plist').write_bytes(plistlib.dumps(plist))
sdk=query(['xcrun','--sdk','iphonesimulator','--show-sdk-path']);compiler=query(['xcrun','--sdk','iphonesimulator','swiftc','--version']);target='x86_64-apple-ios16.0-simulator';witness=[here/'AcademyOuterUIKitWitnessHost.swift',here/'AcademyOuterStageCameraUIKitChecks.swift',here/'AcademyOuterUIKitChecks.swift'];
for name,sha in pins['cityUIKitComponents'].items():
    p=source/name;assert H(p.read_bytes())==sha,name;witness.append(p)
assert not {p.name for p in witness}&set(roster)
booted=False;installed=False;udid=None
try:
    # Start with genuine available inventory, not guessed device identifiers.
    inventory=json.loads(ask('list','devices','available','--json',timeout=300));options=[]
    for runtime,devices in inventory['devices'].items():
        m=re.fullmatch(r'com\.apple\.CoreSimulator\.SimRuntime\.iOS-(\d+)(?:-(\d+))?(?:-(\d+))?',runtime)
        if not m or int(m.group(1))<16:continue
        for d in devices:
            if d.get('isAvailable') is not True or not d['name'].startswith('iPhone ') or d['state'] not in ('Booted','Shutdown'):continue
            model=re.search(r'\d+',d['name']);key=(d['state']=='Booted',tuple(int(v or 0)for v in m.groups()),'Max'in d['name'],'Pro'in d['name'],int(model.group())if model else 0,d['name']);options.append((key,runtime,d))
    assert options,'No actual available iOS iPhone simulator';_,runtime,device=max(options,key=lambda e:e[0]);udid=device['udid'];assert re.fullmatch('[a-fA-F0-9-]{36}',udid)
    print('ACADEMY_ACTUAL_SIMULATOR_SELECTED',device['name'],runtime,device['state'],flush=True)
    if device['state']=='Shutdown':sim('boot',udid,timeout=120);booted=True
    # One full graph link for the genuinely different Intel simulator target.
    run(['xcrun','--sdk','iphonesimulator','swiftc','-sdk',sdk,'-target',target,'-module-name','HighwayAcademyWitness','-swift-version','5','-parse-as-library','-Onone','-whole-module-optimization','-module-cache-path',str(out/'sim-cache'),*[a for flag in flags for a in ('-D',flag)],*map(str,leaves),*map(str,witness),'-emit-executable','-o',str(app/'AcademyWitness')],2400)
    assert query(['/usr/bin/lipo','-archs',str(app/'AcademyWitness')])=='x86_64';run(['/usr/bin/codesign','--force','--sign','-',str(app)],45);run(['/usr/bin/codesign','--verify','--strict',str(app)],45)
    print('ACADEMY_ACTUAL_SIMULATOR_LINK_PASS',manifest['simulatorOuterWitnessGraph'],flush=True)
    sim('bootstatus',udid,'-b',timeout=960);print('ACADEMY_ACTUAL_SIMULATOR_BOOT_CONFIRMED',device['name'],runtime,flush=True)
    sim('install',udid,str(app),timeout=120);installed=True
    path=Path(ask('get_app_container',udid,bundle,'data'))/'Documents'/'academy-stage-result.json';assert not path.exists(),'stale witness data'
    sim('launch','--terminate-running-process',udid,bundle,timeout=60)
    deadline=time.monotonic()+540
    while not path.is_file() and time.monotonic()<deadline:time.sleep(1)
    assert path.is_file(),'No fresh receipt from actual Academy UIKit process'
    payload=path.read_bytes();(out/'UIKIT-PROCESS-RECEIPT.json').write_bytes(payload);result=json.loads(payload)
    assert result['ok'] is True,result
    assert result['schema']=='private-actual-academy-city-union-outer-stage-simulator-v1' and result['graph']==manifest['simulatorOuterWitnessGraph'] and result['sourceRevision']==rev and result['deviceGraph']==manifest['devicePrivateGraph'] and result['exactDeviceSourceRevision']==rev and result['checks']==1
    assert all(result[k] is True for k in ('actualUIKitSimulator','actualApplicationStageController','actualSimulatorMTKViewGPUCompletedDrawable','actualCameraStampedDrawable','actualOuterMenuPath','actualShowroomGPUCompletedTransition','foregroundActive','applicationActive')) and result['orientation'] in (3,4)
    assert all(result[k] is False for k in ('actualPhysicalPresentedTime','physicalTouch','physicalIPhone','productAppStarted','productActivation'))
    expected_trace_sha='23ccf59099d6fe99a79fb4ee607496748d81bb31223a46d736ff04d64b74324b'
    raw=oracle.read_bytes();assert H(raw)==expected_trace_sha
    doc=json.loads(raw);source=next(r['expected']for r in doc['rows']if r['name']=='lesson7-success' and r['draw']==0 and r['tick']==0 and r['reset'])
    camera=result['cameraProof'];assert set(camera)=={'initial','retried','returned'}
    def close(a,b,eps=1e-10):return math.isfinite(a) and math.isfinite(b) and abs(a-b)<=eps*max(1,abs(b))
    def vector(a,b,eps=1e-10):return len(a)==len(b) and all(close(x,y,eps) for x,y in zip(a,b))
    for tag,p in camera.items():
        uuid.UUID(p['generation']);uuid.UUID(p['submission']);assert p['tick']==0 and type(p['width']) is int and type(p['height']) is int and p['width']>p['height']>0
        aspect=p['width']/p['height'];half=math.tan(source['fov']*math.pi/360);px,py=1/(aspect*half),1/half;shift=2*source['screenHorizon']-1;near=0.1;far=520;z=far/(near-far);eye=source['eye']
        assert vector(p['sourceEye'],eye) and all(close(p[k],source[j])for k,j in [('fov','fov'),('screenHorizon','screenHorizon'),('shaderHorizon','shaderHorizon'),('sourceSun','sun')]) and close(p['sourceScale'],max(1.31,aspect)) and p['sourceDt']==p['flow']==0 and p['noisePhase']>=0
        assert vector(p['sourceProjection'],[px,py,0,shift,-(far+near)/(far-near),-2*far*near/(far-near)])
        clip=[px,0,0,0,0,py,0,0,0,shift,z,-1,0,-py*eye[1]-shift*eye[2],near*z-z*eye[2],eye[2]]
        assert vector(p['encodedEye'],eye,3e-6) and vector(p['encodedAxes'],[1,0,0,0,1,0,0,0,-1],3e-6) and vector(p['encodedHalfTan'],[aspect*half,half],3e-6) and vector(p['encodedClip'],clip,3e-6)
        assert close(p['encodedHorizon'],source['shaderHorizon']) and close(p['encodedSun'],source['sun']) and close(p['encodedScale'],max(1.31,aspect))
    assert camera['initial']['generation']!=camera['retried']['generation']==camera['returned']['generation'] and len({p['submission'] for p in camera.values()})==3
    assert camera['retried']['noisePhase']>=camera['initial']['noisePhase'] and camera['returned']['noisePhase']==camera['retried']['noisePhase']
    outer=result['outerProof'];assert outer['cameraProof']==camera and outer['resourceNegatives']==6 and outer['menuOffers']==8 and outer['cityCloseComponent']>=15 and outer['cityShortcutComponent']>=16 and outer['academyResultComponent']>=6
    assert all(outer[k] is True for k in ('actualOuterLease','actualShowroomRetiredBeforeStage','actualReturnedLessons','actualOuterDrain','staleMenuActionRefused'))
    showroom=outer['showroom'];assert showroom['submitted']>0 and showroom['completed']>0 and showroom['completed']<=showroom['submitted'] and showroom['physicalPresented']==0 and showroom['ownsResources'] is True
    result['actualCityUIKitComponentsOnly']=True;result['actualAcademyResultUIKitComponentOnly']=True;result['actualShowroomPhysicalPresentedTime']=False
    result['independentOriginalCameraTraceSHA256']=expected_trace_sha
    result.update({'simulatorDevice':device['name'],'simulatorRuntime':runtime,'simulatorTarget':target,'simulatorCompiler':compiler,'sourceCount':len(leaves),'witnessSourceSHA256':{p.name:H(p.read_bytes())for p in witness},'witnessExecutableSHA256':H((app/'AcademyWitness').read_bytes()),'actualSDKReceiptSHA256':H((sdkproof/'SDK-RECEIPT.json').read_bytes()),'simulatorLibrariesSHA256':compiled,'actualCameraPixelsCompared':False,'physicalDisplayClaim':False,'packageCreated':False,'releaseQualified':False})
    (out/'UIKIT-WITNESS-RECEIPT.json').write_bytes(C(result));print('ACTUAL_PRIVATE_ACADEMY_CITY_UNION_OUTER_SHOWROOM_CAMERA_STAGE_SIMULATOR_PASS',manifest['simulatorOuterWitnessGraph'],device['name'],runtime,'no physical presentedTime, no activation',flush=True)
finally:
    if installed:
        subprocess.run(['xcrun','simctl','terminate',udid,bundle],timeout=30,check=False);subprocess.run(['xcrun','simctl','uninstall',udid,bundle],timeout=45,check=False)
    if booted:subprocess.run(['xcrun','simctl','shutdown',udid],timeout=60,check=False)
    # No installable test shell retained in artifacts.
    shutil.rmtree(app,ignore_errors=True);shutil.rmtree(out/'sim-cache',ignore_errors=True)
