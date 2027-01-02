#!/usr/bin/env python3
"""Optional actual UIKit component witness on a real Apple Silicon simulator.
Not a City controller / product app; no Stage, renderer or device presentation.
Run separately from Metal/SDK. Missing simulator is a failure, never a pass.
"""
from pathlib import Path
import hashlib,json,plistlib,platform,re,shutil,subprocess,sys,time
assert __debug__ and sys.platform=='darwin' and platform.machine()=='arm64'
here=Path(__file__).resolve().parent
P=json.loads((here/'GRAPH.json').read_bytes());repo,graph,out=map(lambda x:Path(x).resolve(),sys.argv[1:]);assert not out.exists()
H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
leaves=sorted(graph.glob('*.swift'));r={p.name:H(p.read_bytes())for p in leaves};assert len(r)==len(list(graph.iterdir()))==460 and H(C(r))==P['candidate']
f=json.loads((here.parent/'city-camera-close-metal/PRODUCT-FLAGS.json').read_bytes());assert len(f)==len(set(f))==80 and H(C(f))=='114b3e7481c938b10117bf48366c8e3dd8ffbb2e97b92ba509c1ca1c5a09e279'
original=repo/'native/ios/solo/visible-runtime-candidate/ui-witness/UIKitWitnessHost.swift'
fixture=repo/'native/ios/solo/city-camera-close-source/CityCloseUIKitChecks.swift'
shortcut=here/'CityCameraShortcutUIKitChecks.swift'
assert H(shortcut.read_bytes())=='00d22ed9fec64fb65c92c198089cf4cb15ca79b03e0d1967baf570ff31a9d26b'
# Narrowly reuse the existing genuine application/window/foreground/landscape shell,
# preserving its hard-fail forbidden simulator drawable callback. Only swap suites.
assert H(original.read_bytes())=='695c3c6d404f459ffc0fb90f6fc566cfb98057519e5589e53887662581e8c880' and H(fixture.read_bytes())=='053e580fdf54dbe1ca0846ff37ded3f89395223cda40aa915a12749eb042ef3d'
s=original.read_text();a=s.index('    private func run(parent:UIViewController,scene:UIWindowScene) async {');b=s.index('    private func record(ok:Bool,error:String?)',a)
s=s[:a]+'''    private func run(parent:UIViewController,scene:UIWindowScene) async {
        do {
            suites["cityClose"]=try CityCloseUIKitChecks.run(in:parent.view)
            suites["cityCameraShortcut"]=try CityCameraShortcutUIKitChecks.run(in:parent.view)
            guard parent.view.subviews.isEmpty,parent.children.isEmpty,let s=window?.windowScene,s===scene,s.activationState == .foregroundActive,UIApplication.shared.applicationState == .active,s.interfaceOrientation.isLandscape else{throw NSError(domain:"City Close UI witness not active in exact landscape parent",code:1)}
            record(ok:true,error:nil)
        }catch{record(ok:false,error:String(reflecting:error))}
    }
'''+s[b:]
s=s.replace('highway-original-native-ui-simulator-witness-v1','highway-city-camera-hud-ui-simulator-witness-v1')
out.mkdir();host=out/'PrivateCityCameraHUDUIKitWitness.swift';host.write_text(s)
app=out/'PrivateCityCameraHUDUIKitWitness.app';app.mkdir();bundle='io.github.triple6xseven.highway.privatecitycamerahudwitness';revision=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',revision)
plist={'CFBundleExecutable':'CityCameraHUDUI','CFBundleName':'PrivateCityCameraHUDUIKitWitness','CFBundleIdentifier':bundle,'CFBundlePackageType':'APPL','CFBundleInfoDictionaryVersion':'6.0','CFBundleShortVersionString':'0.0.0','CFBundleVersion':'1','MinimumOSVersion':'16.0','CFBundleSupportedPlatforms':['iPhoneSimulator'],'UIDeviceFamily':[1],'UIRequiresFullScreen':True,'UIViewControllerBasedStatusBarAppearance':True,'UISupportedInterfaceOrientations':['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],'UIApplicationSceneManifest':{'UIApplicationSupportsMultipleScenes':False,'UISceneConfigurations':{'UIWindowSceneSessionRoleApplication':[{'UISceneConfigurationName':'UIKit view qualification only'}]}},'UILaunchScreen':{},'WitnessGraph':P['candidate'],'WitnessProductRevision':revision}
(app/'Info.plist').write_bytes(plistlib.dumps(plist))
def run(a,t=60,**kw):return subprocess.run(list(map(str,a)),check=True,timeout=t,**kw)
def ask(a,t=60):return subprocess.check_output(list(map(str,a)),text=True,timeout=t).strip()
def sim(*a,t=60):return run(['xcrun','simctl',*a],t)
installed=False;booted=False;udid=None
try:
    inventory=json.loads(ask(['xcrun','simctl','list','devices','available','--json'],240));options=[]
    for runtime,devices in inventory['devices'].items():
        m=re.fullmatch(r'com\.apple\.CoreSimulator\.SimRuntime\.iOS-(\d+)(?:-(\d+))?(?:-(\d+))?',runtime)
        if m is None or int(m.group(1))<16:continue
        for d in devices:
            if d.get('isAvailable') is True and d['name'].startswith('iPhone ') and d['state'] in ('Booted','Shutdown'):
                options.append(((d['state']=='Booted',tuple(int(v or '0')for v in m.groups()),'Max'in d['name'],d['name'],d['udid']),runtime,d))
    assert options,'No available actual iOS simulator; no UI qualification'
    _,runtime,device=max(options,key=lambda e:e[0]);udid=device['udid'];assert re.fullmatch(r'[0-9a-fA-F-]{36}',udid)
    if device['state']=='Shutdown':sim('boot',udid,t=120);booted=True
    sdk=ask(['xcrun','--sdk','iphonesimulator','--show-sdk-path']);target='arm64-apple-ios16.0-simulator'
    with (out/'UIKIT-RESULTS.txt').open('w')as log:
        run(['xcrun','--sdk','iphonesimulator','swiftc','-sdk',sdk,'-target',target,'-module-name','CityCameraHUDUIKitWitness','-swift-version','5','-parse-as-library','-Onone','-whole-module-optimization','-module-cache-path',out/'sim-cache',*[a for flag in f for a in ('-D',flag)],*leaves,fixture,shortcut,host,'-emit-executable','-o',app/'CityCameraHUDUI'],1800,stdout=log,stderr=subprocess.STDOUT)
    run(['/usr/bin/codesign','--force','--sign','-',app]);run(['/usr/bin/codesign','--verify','--strict',app]);assert ask(['/usr/bin/lipo','-archs',app/'CityCameraHUDUI'])=='arm64'
    sim('bootstatus',udid,'-b',t=960);sim('install',udid,app,t=120);installed=True
    data=Path(ask(['xcrun','simctl','get_app_container',udid,bundle,'data']));result=data/'Documents/ui-witness-result.json';assert not result.exists(),'stale test receipt'
    sim('launch','--terminate-running-process',udid,bundle);deadline=time.monotonic()+300
    while not result.is_file()and time.monotonic()<deadline:time.sleep(1)
    assert result.is_file(),'No fresh actual simulator result';raw=result.read_bytes();(out/'UIKIT-PROCESS-RECEIPT.json').write_bytes(raw);a=json.loads(raw)
    assert a['ok'] and a['schema']=='highway-city-camera-hud-ui-simulator-witness-v1' and a['graph']==P['candidate'] and a['sourceRevision']==revision and a['actualUIKitSimulator'] and a['foregroundActive'] and a['applicationActive'] and a['orientation'] in (3,4) and a['width']>a['height']>=240
    assert a['suites'].keys()=={'cityClose','cityCameraShortcut'} and a['suites']['cityClose']>=15 and a['suites']['cityCameraShortcut']>=16 and all(a[k] is False for k in ('productAppStarted','actualStage','actualMetalDisplayedFrame','physicalTouch','physicalIPhone'))
    a.update({'actualUIKitComponentOnly':True,'simulatorDevice':device['name'],'simulatorRuntime':runtime,'target':target,'sourceCount':460,'flagsSHA256':'114b3e7481c938b10117bf48366c8e3dd8ffbb2e97b92ba509c1ca1c5a09e279','componentFixtureSHA256':H(fixture.read_bytes()),'shortcutFixtureSHA256':H(shortcut.read_bytes()),'privateHostSHA256':H(host.read_bytes()),'productActivation':False})
    (out/'UIKIT-WITNESS-RECEIPT.json').write_bytes(C(a));print('CITY_CLOSE_ACTUAL_UIKIT_COMPONENT_PASS',P['candidate'],a['suites'],flush=True)
finally:
    if installed:
        subprocess.run(['xcrun','simctl','terminate',udid,bundle],timeout=30,check=False);subprocess.run(['xcrun','simctl','uninstall',udid,bundle],timeout=45,check=False)
    if booted:subprocess.run(['xcrun','simctl','shutdown',udid],timeout=60,check=False)
    shutil.rmtree(app,ignore_errors=True);shutil.rmtree(out/'sim-cache',ignore_errors=True)
