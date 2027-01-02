#!/usr/bin/env python3
"""Additive existing product Apple job witness: real private Mac Metal,
exact same current source with camera flag OFF (A) / ON (B). No player
app, UIKit/device install or IPA. --check-plan is strictly Linux syntax
and input pins. Never call it an Apple pass.
"""
from pathlib import Path
import hashlib,json,os,platform,plistlib,re,shutil,subprocess,sys,zipfile
here=Path(__file__).resolve().parent
args=sys.argv[1:];planonly=bool(args and args[0]=='--check-plan');args=args[1:]if planonly else args
assert len(args)==4,'[--check-plan] EXACT_SELECTED_GRAPH PRODUCT_RECIPE_DIR COMPLETE_PRODUCT_ASSET_ROOT FRESH_OUTPUT'
g,product,assets,out=map(lambda x:Path(x).resolve(),args)
assert not out.exists();out.mkdir(parents=True)
h=lambda raw:hashlib.sha256(raw).hexdigest()
digest=lambda p:h(p.read_bytes())
def pin(p,v):
    actual=digest(p);assert actual==v,(str(p),actual,v)
    return p
def run(cmd,log,timeout=1800):
    print('RUN',*[str(x) for x in cmd],flush=True)
    with log.open('w')as f:subprocess.run(list(map(str,cmd)),check=True,stdout=f,stderr=subprocess.STDOUT,timeout=timeout)
recipe=json.loads((here/'RECIPE-PINS.json').read_text())
required_recipe={'run.py','host-packets.py','extract-renderer.py','RealCameraEntry.swift','CameraAcceptanceDrive.swift','HostCameraPackets.swift','AppleDownhillCamera.swift',
    'CANDIDATE-FLAGS.json','ROSTER-pins.json','RESOURCE-pins.json','draw-extract.json','HOST-CAMERA-FRAMES.json','HOST-CAMERA-DRIVES.json','HOST-CAMERA-PINS.json',
    'default-metal/NativeShaders.metal','default-metal/ZxcMaterialShaders.metal','default-metal/CanyonScenery.metal'}
assert set(recipe)==required_recipe
for n,v in recipe.items():pin(here/n,v)
graph='5076d3b8cf1c9e78ee935704730ea43f4e27ddc64b1b9a316b588876428ea1df'
manifest_file=product/'GRAPH.json'
m=json.loads(manifest_file.read_text())
# Exact root next-candidate schema; never accept an already activated or
# release-qualified product manifest as this private source qualification.
assert m.get('schema')=='highway-native-next-candidate-apple-v1'
assert m.get('baseGraph')=='8a6f99f9ba4d5310efca568bd39e97b9de3363b612a6f18ffe0f48a05f0c8beb'
assert all(m.get(k) is False for k in ('productActivation','releaseQualified','readyForIntegratedLink','physicalIPhone'))

roster={p.name:digest(p)for p in g.glob('*.swift')}
assert len(roster)==len(list(g.iterdir()))==m['sourceCount']==432 and m['productGraph']==graph
assert h((json.dumps(roster,sort_keys=True,separators=(',',':'))+'\n').encode())==graph
flags=json.loads((product/'PRODUCT-FLAGS.json').read_text());want=json.loads((here/'CANDIDATE-FLAGS.json').read_text())
assert len(flags)==len(set(flags))==60 and flags==want
camera='HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA';plate='HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE'
assert camera in flags and plate in flags and 'HIGHWAY_CONTACT_SUPPORT_HOST_ONLY' not in flags
required=set('HIGHWAY_RESTRICTED_PRACTICE HIGHWAY_NATIVE_SAFFRON_ROUTE HIGHWAY_NATIVE_SAFFRON_UPRIGHT HIGHWAY_NATIVE_SAFFRON_PURE_ROLL HIGHWAY_NATIVE_SAFFRON_PERIODIC_RENDER HIGHWAY_NATIVE_FOXFIRE_ROUTE HIGHWAY_NATIVE_FOXFIRE_UPRIGHT HIGHWAY_NATIVE_FOXFIRE_PURE_ROLL HIGHWAY_NATIVE_FOXFIRE_PERIODIC_RENDER HIGHWAY_NATIVE_ORIGINAL_MENU HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW HIGHWAY_TIDAL_LIVE_CANDIDATE HIGHWAY_NATIVE_CANYON_PERIODIC_RENDER'.split())
assert required.issubset(flags)
baseline_flags=[f for f in flags if f!=camera];assert len(baseline_flags)==59 and plate in baseline_flags
source_pins=json.loads((here/'ROSTER-pins.json').read_text())
leaves=[pin(g/n,v)for n,v in source_pins['mac'].items()];assert len(leaves)==75
render=pin(g/'NativeRenderer.swift',source_pins['nativeRenderer'])
# Exact existing actual product constructor + scene/vehicle draw closure,
# only extension to the existing private wrapper initializer supplies the
# already present source camera preference arguments. Actual draw bytes
# remain exactly the earlier Downhill real-encoder witness.
generated=out/'GeneratedProductEncoding.swift'
run([sys.executable,here/'extract-renderer.py',render,generated],out/'draw-extract.json',30)
extract=json.loads((out/'draw-extract.json').read_text())
assert extract==json.loads((here/'draw-extract.json').read_text())
assert extract['actualFullDrawSHA256']=='2b00d7dbeb68a414abd5ab53e1d848d6be15b84b0525fa8243576cf776878d80'
witness=[here/n for n in ('RealCameraEntry.swift','CameraAcceptanceDrive.swift','AppleDownhillCamera.swift')]
assert not set(p.name for p in witness)&set(roster)
leaves += [generated,*witness]
asset_pins=json.loads((here/'RESOURCE-pins.json').read_text())
asset_paths={n:pin(assets/n,v)for n,v in asset_pins.items()};assert len(asset_paths)==14
default_pins={'NativeShaders.metal':'52de3744dcdf199fb519d5d65a841b478beb748961662de5fcf04519fb787ccf','ZxcMaterialShaders.metal':'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659','CanyonScenery.metal':'d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4'}
shaders={'default':[pin(here/'default-metal'/n,v)for n,v in default_pins.items()]}
actual_shader_plan={r['library']:r for r in json.loads((product/'METAL-SOURCES.json').read_text())}
for n,v in {'SaffronScene':'a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd','FoxfireScene':'f81dee1e988c90d36a2879fa324feed28cc7bf885753c8f0d46917b3a3e29db3'}.items():
    s=actual_shader_plan[n];assert s['sha256']==v and not s.get('includes') and not s.get('additionalSources')
    shaders[n]=[pin(product/s['source'],v)]
frame_pins=json.loads((here/'HOST-CAMERA-PINS.json').read_text())
hf=pin(here/'HOST-CAMERA-FRAMES.json',frame_pins['HOST-CAMERA-FRAMES.json'])
hd=pin(here/'HOST-CAMERA-DRIVES.json',frame_pins['HOST-CAMERA-DRIVES.json'])
frames=json.loads(hf.read_text());drives=json.loads(hd.read_text())
assert len(frames)==24 and len(drives)==4 and len({(r['routeKey'],r['label'])for r in frames})==24
assert sum('saffron' in r for r in frames)==16 and sum('foxfire' in r for r in frames)==4
assert [r['ticks']for r in drives]==[4000,6000,6000,754] and drives[-1]['sourceFallbacks']==371
expected_keys={r['routeKey']+'/'+r['label'] for r in frames}
plan={'schema':'native-downhill-camera-apple-plan-v1','graph':graph,'sourceCount':432,'candidateGraphManifestSHA256':digest(manifest_file),'productActivation':False,'cameraFlag':camera,'plateFlagRetainedInBoth':True,
      'candidateFlags':flags,'oldChaseFlags':baseline_flags,'actualSourceLeaves':{p.name:digest(p)for p in leaves},
      'metalPins':{n:{p.name:digest(p)for p in ps}for n,ps in shaders.items()},'resourcePins':asset_pins,'hostPacketSHA256':digest(hf),'hostDriveSHA256':digest(hd),'hostSelectedKeys':sorted(expected_keys),
      'actualRendererExtract':extract,'recipePinsSHA256':digest(here/'RECIPE-PINS.json'),'width':448,'height':207,'formats':['BGRA8Unorm_srgb','depth32Float'],
      'comparison':'old camera flag OFF A1, current ON B stock A/A + alternates, same old A2; exact raw BGRA/depth and actual Apple SIMD words',
      'mode':'host-parse-only'if planonly else 'actual-macos-private-offscreen',
      'actualApple':False,'actualUIKit':False,'actualMetal':False,'physicalIPhone':False,'productApp':False,'releaseQualified':False}
(out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
def fd(fs):return [a for f in fs for a in ('-D',f)]
if planonly:
    sc=os.getenv('SWIFTC','swiftc')
    run([sc,'-frontend','-parse',*fd(flags),*leaves],out/'candidate-swift-parse.log',90)
    run([sc,'-frontend','-parse',*fd(baseline_flags),*leaves],out/'baseline-swift-parse.log',90)
    print('CAMERA_COMBINED432_APPLE_CHECK_PLAN_PASS actualApple=false actualMetal=false');sys.exit(0)
assert platform.system()=='Darwin' and platform.machine()=='x86_64','actual existing macos-26-intel runner only'
run(['xcodebuild','-version'],out/'xcode.log',30)
try:rev=subprocess.check_output(['git','-C',str(product),'rev-parse','HEAD'],text=True,stderr=subprocess.DEVNULL).strip()
except subprocess.CalledProcessError:rev=os.environ.get('GITHUB_SHA','')
assert re.fullmatch('[a-f0-9]{40}',rev),'actual CI checkout revision required; no fabricated build identity'
# Same real freshly compiled macOS MSL/MTLB for both programs, never
# loading iPhoneOS metallib on Mac. Both private apps have identical files.
apps=[]
def bundle(label):
    app=out/('Camera'+label+'Acceptance.app');contents=app/'Contents';resources=contents/'Resources';binaries=contents/'MacOS'
    resources.mkdir(parents=True);binaries.mkdir();apps.append(app)
    exe=binaries/'CameraAcceptance'
    with (contents/'Info.plist').open('wb')as f:plistlib.dump({'CFBundlePackageType':'APPL','CFBundleExecutable':exe.name,'CFBundleIdentifier':'test.highway.native.camera.'+label.lower(),'CFBundleVersion':'1','CFBundleShortVersionString':'0.0.0','HighwayNativeSourceRevision':rev,'HighwaySourceRevision':rev},f)
    return resources,exe
ra,ea=bundle('A');rb,eb=bundle('B')
try:
    for n,p in asset_paths.items():shutil.copyfile(p,ra/n)
    for n,paths in shaders.items():
        airs=[]
        for i,p in enumerate(paths):
            src=out/(n+'-'+str(i)+'.metal');src.write_bytes(p.read_bytes());a=out/(n+'-'+str(i)+'.air');airs.append(a)
            run(['xcrun','-sdk','macosx','metal','-c',src,'-o',a],out/(n+'-'+str(i)+'.metal.log'),300)
        lib=ra/(n+'.metallib');run(['xcrun','-sdk','macosx','metallib',*airs,'-o',lib],out/(n+'.metallib.log'),300);assert lib.read_bytes()[:4]==b'MTLB'
    for p in ra.iterdir():os.link(p,rb/p.name)
    mp={n:digest(ra/(n+'.metallib'))for n in shaders}
    assert mp=={n:digest(rb/(n+'.metallib'))for n in shaders}
    (out/'MAC-METAL-PINS.json').write_text(json.dumps(mp,sort_keys=True,indent=2)+'\n')
    sc=['xcrun','-sdk','macosx','swiftc','-target','x86_64-apple-macos13.0','-O','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-name','HighwayDownhillCameraEvidence']
    run([*sc,*fd(baseline_flags),*leaves,'-o',ea],out/'A-apple-swift-compile.log',1800)
    run([*sc,*fd(flags),*leaves,'-o',eb],out/'B-apple-swift-compile.log',1800)
    exe_pins={'A':digest(ea),'B':digest(eb)}
    # Same actual device/library/scene resources; A1 → B(A/A for each
    # actual selected frame) → A2. Old stock is feature-off actual source.
    for phase,exe in [('A1',ea),('B',eb),('A2',ea)]:
        run([exe,phase,out/phase,hf,hd],out/(phase+'-actual-metal.log'),1800)
    receipts={n:json.loads((out/n/'ACTUAL-CAMERA-RECEIPT.json').read_text())for n in ('A1','B','A2')}
    assert len({r['actualMetalDevice']for r in receipts.values()})==1
    for phase,r in receipts.items():
        assert r['phase']==phase and r['actualAppleMac'] is True and r['actualMetal'] is True and r['actualAppleSIMD'] is True
        assert all(r[k] is False for k in ('actualUIKit','physicalIPhone','productAppStarted','releaseQualified','productActivation'))
        assert r['actualCommands']==r['completed']==(118 if phase=='B' else 46)
        assert r['frames']==(60 if phase=='B'else 24) and r['stockFrames']==24
        assert r['nonGPUSourceObservations']>0 and r['verifiedSourceMatrices']>r['actualCommands']
        assert r['actualFallbacks']==(6 if phase=='B'else 0) and r['actualRecovered']==(6 if phase=='B'else 0) and r['actualAlternates']==(30 if phase=='B'else 0)
    evidence={p:json.loads((out/p/'ACTUAL-CAMERA-FRAMES.json').read_text())for p in receipts}
    old={p:{r['key']:r for r in rs if r['stock']}for p,rs in evidence.items()}
    assert all(set(v)==expected_keys for v in old.values())
    def bytes_for(phase,row):
        n=row['baseName'];d=out/phase
        packet=(d/(n+'-packet.json')).read_bytes();assert h(packet)==row['captureSHA256']
        color=(d/(n+'-a.bgra')).read_bytes();depth=(d/(n+'-a.depth32')).read_bytes()
        cb=(d/(n+'-b.bgra')).read_bytes();db=(d/(n+'-b.depth32')).read_bytes()
        assert len(color)==len(depth)==448*207*4 and color==cb and depth==db
        assert h(color)==row['colorSHA256']==row['repeatColorSHA256'] and h(depth)==row['depthSHA256']==row['repeatDepthSHA256']
        assert row['aaColor']==row['aaDepth']==0 and len(row['actualCameraWords'])==30
        return packet,color,depth,tuple(row['actualCameraWords'])
    for k in sorted(expected_keys):
        a,b,c=(bytes_for(p,old[p][k])for p in ('A1','B','A2'))
        assert a==b==c,('real old stock Apple SIMD/BGRA/depth ABBA mismatch',k)
    alt=[r for r in evidence['B']if not r['stock']];assert len(alt)==36
    fallback=0;recovered=0;active=0
    for r in alt:
        actual=bytes_for('B',r);baseline=bytes_for('A1',old['A1'][r['key']])
        assert actual[0]==baseline[0],('actual same Apple Stage packet',r['key'],r['scenario'])
        if r['fallback']:
            assert r['label'].endswith('-refused') and not r['active'] and actual==baseline and r['stockColorDelta']==r['stockDepthDelta']==0
            fallback+=1
        else:
            assert r['active'] and actual[1]!=baseline[1] and actual[2]!=baseline[2] and actual[3]!=baseline[3]
            assert r['stockColorDelta']>448*207//100 and r['stockDepthDelta']>0
            active+=1;recovered+=r['label'].endswith('-recovered')
    assert (fallback,recovered,active)==(6,6,30)
    verified={'schema':'native-downhill-camera-actual-apple-combined432-v1','graph':graph,'flags':flags,'baselineFlags':baseline_flags,'sourceRevision':rev,
              'actualAppleMac':True,'actualAppleSIMD':True,'actualMetal':True,'actualUIKit':False,'physicalIPhone':False,'productAppStarted':False,'releaseQualified':False,'productActivation':False,
              'device':receipts['B']['actualMetalDevice'],'selectedStockABBAViews':24,'exactAppleStockFloatWords':24*30,'actualAlternateViews':active,
              'actualFallbackViews':fallback,'actualRecoveredViews':recovered,'actualCommands':sum(r['actualCommands']for r in receipts.values()),'actualSourceMatrixChecks':sum(r['verifiedSourceMatrices']for r in receipts.values()),
              'planSHA256':digest(out/'PLAN.json'),'realPhaseReceiptsSHA256':{p:digest(out/p/'ACTUAL-CAMERA-RECEIPT.json')for p in receipts},'macLibrariesSHA256':mp,'privateExecutablesSHA256':exe_pins}
    (out/'RUN-RECEIPT.json').write_text(json.dumps(verified,sort_keys=True,indent=2)+'\n')
    print('ACTUAL_APPLE_DOWNHILL_CAMERA_ABBA_PASS',graph,24,active,fallback,recovered)
finally:
    # Preserve raw necessary evidence, including partially failed A/A. Do
    # not retain private executable/app as a shareable product artifact.
    with zipfile.ZipFile(out/'RAW-CAMERA-EVIDENCE.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6)as z:
        for phase in ('A1','B','A2'):
            folder=out/phase
            if folder.exists():
                for p in sorted(folder.iterdir()):
                    if p.is_file():z.write(p,p.relative_to(out))
    for app in apps:shutil.rmtree(app,ignore_errors=True)
