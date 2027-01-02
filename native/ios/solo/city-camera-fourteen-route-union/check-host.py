#!/usr/bin/env python3
"""One actual union Stage source compilation, no synthetic presentation or GPU."""
from pathlib import Path
import hashlib,json,subprocess,sys,os
assert __debug__
here=Path(__file__).resolve().parent;repo,base,resources,oracle,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();r={p.name:H(p.read_bytes())for p in base.glob('*.swift')};g=json.loads((here/'GRAPH.json').read_bytes());assert len(r)==len(list(base.iterdir()))==483 and H(C(r))==g['candidate'] and all(r[n]==v for n,v in g['cityOverlays'].items()) and all(r[n]==v for n,v in g['downhillChanges'].items())
assert H(oracle.read_bytes())=='09a101cd5245a748a5ffbd2ce2dc03b9ecc6dc3b50e192d9c6dc4abb9a17b781'
prior=repo/'native/ios/solo/city-west-orchid147';names=json.loads((prior/'HOST-ROSTER.json').read_bytes());flags=json.loads((prior/'HOST-FLAGS.json').read_bytes());assert len(names)==len(set(names))==258 and len(flags)==len(set(flags))==56
flags+=['HIGHWAY_CITY_WEST_ORCHID_147_VISUAL_SOURCE_QUALIFICATION','HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE','HIGHWAY_CITY_CLOSE_CHASE_SOURCE','HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED','HIGHWAY_NATIVE_EMBER_ROUTE','HIGHWAY_NATIVE_EMBER_PERIODIC_RENDER','HIGHWAY_NATIVE_AURORA_ROUTE','HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER'];names+=['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift','SaffronRoadRibbon.swift']+[n+'.swift' for name in ('Ember','Aurora') for n in (name+'PassRoute',name+'RailContact',name+'RouteData.generated','Grounded'+name+'Ride',name+'RuntimePackets',name+'RenderDomain',name+'RuntimeSceneRenderer')]
assert len(names)==len(set(names))==276 and len(flags)==len(set(flags))==66
currentNames=json.loads((here/'CITY-HOST-ROSTER.json').read_bytes());currentFlags=json.loads((here/'CITY-HOST-FLAGS.json').read_bytes());assert len(currentNames)==len(set(currentNames))==316 and set(names)<=set(currentNames) and len(currentFlags)==len(set(currentFlags))==88 and currentFlags[:66]==flags and H(C(currentFlags))=='70f69ea34fa50746b7e109d6bf9fef593c62afc298be0c8d92be4e954c6f9786';names=currentNames;flags=currentFlags
assert True and 'HIGHWAY_CITY_STAGE_HOST_ONLY'in flags and 'HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW'in flags and 'HIGHWAY_CITY_WET_FAUNA_SOURCE_CANDIDATE'in flags
out.mkdir()
extension=(repo/'native/ios/solo/city-observed137/frozen-source/StageHostExtension.swift.txt').read_bytes();assert H(extension)=='61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2';(out/'CityPracticeStage.swift').write_bytes((base/'CityPracticeStage.swift').read_bytes()+b'\n'+extension)
x41=subprocess.check_output(['git','-C',str(repo),'show','c2400efa5cdf94075fe21b2c36635b503bda8bf2:native/ios/city-lab/frame/helios-product-visual-admission-x41/CityHeliosProductVisualAdmission.swift']);assert H(x41)=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51';(out/'CityHeliosProductVisualAdmission.swift').write_bytes(x41)
fixture=(repo/'native/ios/appearance/tests/ZxcSelectionHostChecks.swift').read_bytes();assert H(fixture)=='b03ebc34c70043294cb47b4e255e03658f176a8ddf7131f23a3e6da4911b8f86'
s=(base/'ZxcX34KitFrame.swift').read_text();i=s.index('    static func supports(');j=s.index('    init(accepted:',i)
(out/'SelectionFixture.swift').write_text(fixture.decode().split('@main @MainActor enum ZxcSelectionHostChecks')[0]+'\n@MainActor enum ZxcX34KitFrame {\n'+s[i:j]+'}\n')
priorSources=[(repo/'native/ios/solo/city-camera-close-source/CloseCameraStageChecks-v2.swift','df5c9e20fa8763ea427e434e2e285ae98daae26bdc1aa8e2528724a7b30cfe87'),(repo/'native/ios/solo/city-camera-close-metal/PortraitIsolationChecks.swift','bea827cf23c9e5f757b8c5fbdc9faac009be596b07122343d9d4f2fb5858054d')]
# Local-only exact same repo fixture bytes may be supplied outside the Git checkout;
# runner always reads these pinned source paths from its immutable branch checkout.
if 'CITY_CLOSE_LOCAL_FIXTURES' in os.environ:
    f=Path(os.environ['CITY_CLOSE_LOCAL_FIXTURES']);priorSources=[(f/p.name,h)for p,h in priorSources]
for p,h in priorSources:
    b=p.read_bytes();assert H(b)==h and b.count(b'@main @MainActor enum ')==1;(out/p.name).write_bytes(b.replace(b'@main @MainActor enum ',b'@MainActor enum ',1))
(out/'UnionHostMain.swift').write_text('import Foundation\n@main @MainActor enum UnionHostMain {static func main()throws {try CloseCameraChecks.main();try PortraitIsolationChecks.main()}}\n')
paths=[out/n if n=='CityPracticeStage.swift' else base/n for n in names];assert all(p.is_file()for p in paths)
cmd=[os.environ.get('SWIFTC','swiftc'),'-Onone','-whole-module-optimization','-parse-as-library','-swift-version','5','-module-cache-path',str(out/'cache')]
if sys.platform.startswith('linux'):cmd+=['-use-ld=lld']
cmd += [x for f in flags for x in ('-D',f)]+list(map(str,paths))+[str(out/n)for n in ('SelectionFixture.swift','CityHeliosProductVisualAdmission.swift','CloseCameraStageChecks-v2.swift','PortraitIsolationChecks.swift','UnionHostMain.swift')]+['-o',str(out/'stage')]
subprocess.run(cmd,check=True)
env=dict(os.environ,CLOSE_CAMERA_ORACLE=str(oracle));result=subprocess.check_output([str(out/'stage'),str(resources)],env=env,text=True);print(result,end='',flush=True)
assert result.count('CITY_CLOSE_STAGE_SWITCH_PASS')==3 and result.count('ACTUAL_CITY_CLOSE_SOURCE_SMOKE_PASS')==2
line=next(x for x in result.splitlines()if x.startswith('CITY_CLOSE_SOURCE_COMPARISON ')).split();assert len(line)==12 and line[1:3]==['6970','599711'] and float(line[3])<=2e-7 and line[4:]==['failures','0','shortened','172','second','291','resets','26']
assert 'CITY_CLOSE_ACTUAL_STAGE_PORTRAIT_ISOLATION_PASS freshOwners=2 legalLandscapeSources=2 portraitFacadeRefusals=2 sameOwnerBrokenRefusals=2 actualGPU=false actualDrawable=false inputLease=false physicsTicks=0 physicalIPhone=false' in result
ownerRev=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip();assert ownerRev=='5051e54acc1c6deabf8920bbbe6a954010fc72ae';rev=os.environ['GITHUB_SHA'];assert len(rev)==40
(out/'PORTRAIT-RECEIPT.json').write_bytes(C({'sourceRevision':rev,'sourceGraph':g['candidate'],'actualStageHost':True,'selectedPhysicalDomain':147,'actualStageSourcePins':{n:r[n]for n in names},'stageAppendedHostExtensionSHA256':H(extension),'fixtureSHA256':priorSources[1][1],'flags':flags,'freshOwners':2,'legalLandscapeSources':2,'portraitFacadeRefusals':2,'sameOwnerBrokenRefusals':2,'portraitEcoExtentRejected':True,'actualGPU':False,'actualDrawable':False,'physicalIPhone':False,'inputLease':False,'physicsTicks':0,'productActivation':False}))
(out/'HOST-RECEIPT.json').write_bytes(C({'sourceRevision':rev,'sourceGraph':g['candidate'],'actualStageHost':True,'actualCitySourceComparisons':599711,'sourceSamples':6970,'maxDelta':float(line[3]),'shortenedRays':172,'secondRays':291,'resetCount':26,'actualStageRuns':3,'staleSourceRefusals':2,'portraitWitnessSHA256':H((out/'PORTRAIT-RECEIPT.json').read_bytes()),'sourceOracleSHA256':H(oracle.read_bytes()),'stageFixtureSHA256':priorSources[0][1],'actualStageSourcePins':{n:r[n]for n in names},'flags':flags,'rawHostSHA256':H(result.encode()),'actualGPU':False,'actualDrawable':False,'actualUIKit':False,'physicalIPhone':False,'productActivation':False}))
