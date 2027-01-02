#!/usr/bin/env python3
"""Private actual UIKit test-view proof on the existing Apple product job.

Not a player app, not an IPA, and never part of iPhoneOS selected sources.
Only the actual UIKit source views and real durable/control owners run; no
device Stage, renderer, displayed-frame lease, physical touch, or GPU claim.
"""
from pathlib import Path
import hashlib,json,math,plistlib,platform,re,shutil,subprocess,sys,time

here=Path(__file__).resolve().parent
assert len(sys.argv)==5, "usage: run-ui-witness.py SELECTED_GRAPH PRODUCT_LINK RESTORED_RESOURCES OUTPUT"
graph,link,resources,out=(Path(v).resolve() for v in sys.argv[1:])
assert sys.platform=="darwin" and platform.machine()=="arm64", "this witness requires the standard Apple Silicon macos-26 simulator runner"
assert graph.is_dir() and link.is_dir() and resources.is_dir() and not out.exists()
out.mkdir(parents=True)
digest=lambda b:hashlib.sha256(b).hexdigest()
raw_manifest=(here.parent/"GRAPH.json").read_bytes()
manifest=json.loads(raw_manifest)
flags=json.loads((here.parent/"PRODUCT-FLAGS.json").read_bytes())
leaves=sorted(graph.glob("*.swift"))
roster={p.name:digest(p.read_bytes()) for p in leaves}
assert len(leaves)==len(list(graph.iterdir()))==manifest["sourceCount"]
graph_id=digest((json.dumps(roster,sort_keys=True,separators=(",",":"))+"\n").encode())
assert graph_id==manifest["productGraph"]
assert len(flags)==len(set(flags))
assert {"HIGHWAY_NATIVE_ORIGINAL_UI_ASSETS","HIGHWAY_NATIVE_ORIGINAL_MENU","HIGHWAY_NATIVE_ORIGINAL_GARAGE","HIGHWAY_NATIVE_SAFFRON_ROUTE","HIGHWAY_NATIVE_FOXFIRE_ROUTE","HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW","HIGHWAY_TIDAL_LIVE_CANDIDATE","HIGHWAY_NATIVE_UNIFIED_X34"}<=set(flags)
actual=json.loads((link/"LINK-RECEIPT.json").read_text())
assert actual["actualAppleTypecheck"] is True and actual["graph"]==graph_id and actual["sources"]==len(leaves) and actual["flags"]==flags
assert actual["target"]=="arm64-apple-ios16.0" and actual["graphManifestSHA256"]==digest(raw_manifest)
assert re.fullmatch("[a-f0-9]{40}",actual["sourceRevision"])
resource_manifest=(here.parent/"RESOURCE-PINS.json").read_bytes()
resource_pins=json.loads(resource_manifest)
assert actual["resourcePinsSHA256"]==digest(resource_manifest) and resource_pins["sourceGraph"]==graph_id
suite_names={"menu":70,"settingsHUDPause":25,"garage":90,"thumbStoreHitTest":20}
if "HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE" in flags:suite_names["garagePlate"]=400
witness_files=[here/name for name in ("UIKitWitnessHost.swift","OriginalMenuUIKitChecks.swift","OriginalDriveUIKitChecks.swift","OriginalGarageUIKitChecks.swift","ThumbUIKitChecks.swift")]
if "HIGHWAY_NATIVE_ORIGINAL_GARAGE_PLATE" in flags:witness_files.append(here/"OriginalGaragePlateUIKitChecks.swift")
if "HIGHWAY_NATIVE_ORIGINAL_DOWNHILL_CAMERA" in flags:
    suite_names["downhillCamera"]=25;witness_files.append(here/"OriginalCameraUIKitChecks.swift")
suite_names["mapGuide"]=20;witness_files.append(here/"MapGuideUIKitChecks.swift")
if "HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_SOURCE_QUALIFICATION" in flags:suite_names["mapGuide144"]=20
if {"HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED"}<=set(flags):
    suite_names["productMapGuide144"]=23
world_map_flags={"HIGHWAY_NATIVE_WORLD_MAP_HOME","HIGHWAY_NATIVE_UNIFIED_RIDE_PRESENTATION","HIGHWAY_CITY_COMMON_CHASE_FRAMING_CANDIDATE"}
assert not world_map_flags&set(flags) or world_map_flags<=set(flags),"this combined private view witness must exercise all three deliberate presentation changes"
world_map=world_map_flags<=set(flags)
if world_map:suite_names["worldMapRide"]=75;witness_files.append(here/"WorldMapRideUIKitChecks.swift")
assert all(p.is_file() for p in witness_files)
assert not set(p.name for p in witness_files)&set(roster)
witness_roster={p.name:digest(p.read_bytes()) for p in witness_files}
bundle_id="io.github.triple6xseven.highway.privateuiwitness"
app=out/"PrivateUIKitViewWitness.app";app.mkdir()
for name in ("SaffronFullScenery.json","SaffronFullScenery.bin","SaffronSourceAppearance.json","SaffronRough.rgba","SaffronSky.xyz","SaffronSky.u16","FoxfireFullScenery.json","FoxfireFullScenery.bin","FoxfireSourceAppearance.json"):
    p=resources/name;pin=resource_pins["files"][name];raw=p.read_bytes()
    assert len(raw)==pin["bytes"] and digest(raw)==pin["sha256"],name
    (app/name).write_bytes(raw)
# Exact original height files for map-click-only source guide. The private
# UIKit witness tests actual views; it does not mint a gameplay Stage lease.
for name in ("CityFullHeightStoreV1/height.bin","CityFullHeightStoreV1/height.json"):
    p=resources/name;pin=resource_pins["files"][name];raw=p.read_bytes()
    assert len(raw)==pin["bytes"] and digest(raw)==pin["sha256"],name
    q=app/name;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(raw)
if world_map:
    # The Home reference widget authenticates exactly the selected immutable City
    # terrain manifest from the *actual* package. No synthetic map scope or GPU.
    leaf="terrain-observed-north-corridor-144.json" if "HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE" in flags else "terrain-observed-136.json"
    name="CityHeliosPhysicalAssetsX44/"+leaf
    p=resources/name;pin=resource_pins["files"][name];raw=p.read_bytes()
    assert len(raw)==pin["bytes"] and digest(raw)==pin["sha256"],name
    q=app/name;q.parent.mkdir(parents=True,exist_ok=True);q.write_bytes(raw)
for library in ("SaffronScene","FoxfireScene"):
    metal=link/(library+".metallib")
    assert digest(metal.read_bytes())==actual["metalLibrarySHA256"][library]
    shutil.copyfile(metal,app/metal.name) # real package pin only; never loaded by simulator
plist={"CFBundleExecutable":"UIKitWitness","CFBundleName":"PrivateUIKitViewWitness","CFBundleIdentifier":bundle_id,
       "CFBundlePackageType":"APPL","CFBundleInfoDictionaryVersion":"6.0",
       "CFBundleShortVersionString":"0.0.0","CFBundleVersion":"1","MinimumOSVersion":"16.0",
       "CFBundleSupportedPlatforms":["iPhoneSimulator"],"UIDeviceFamily":[1],
       "UIRequiresFullScreen":True,"UIViewControllerBasedStatusBarAppearance":True,
       "UISupportedInterfaceOrientations":["UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"],
       "UIApplicationSceneManifest":{"UIApplicationSupportsMultipleScenes":False,"UISceneConfigurations":{"UIWindowSceneSessionRoleApplication":[{"UISceneConfigurationName":"UIKit view qualification only"}]}},
       "UILaunchScreen":{},"WitnessGraph":graph_id,"WitnessProductRevision":actual["sourceRevision"],
       # A valid fixture identity for the real NativeEditionBuild gate. These
       # are witness-only values, not the version of an unbuilt product IPA.
       "WitnessProductVersion":"0.0.0","WitnessProductBuild":"1"}
(app/"Info.plist").write_bytes(plistlib.dumps(plist))
def run(args,timeout,**kwargs):return subprocess.run(args,check=True,timeout=timeout,**kwargs)
def query(args,timeout=30):return subprocess.check_output(args,timeout=timeout,text=True).strip()
def sim(*args,timeout=40,**kwargs):return run(["xcrun","simctl",*args],timeout,**kwargs)
def ask(*args,timeout=40):return query(["xcrun","simctl",*args],timeout)
sdk=query(["xcrun","--sdk","iphonesimulator","--show-sdk-path"])
compiler=query(["xcrun","--sdk","iphonesimulator","swiftc","--version"])
target="arm64-apple-ios16.0-simulator"
try:
    inventory=json.loads(ask("list","devices","available","--json",timeout=240))
except subprocess.TimeoutExpired:
    print("ORIGINAL_UI_SIMCTL_INVENTORY_RETRY",flush=True)
    time.sleep(10)
    inventory=json.loads(ask("list","devices","available","--json",timeout=300))
options=[]
for runtime,devices in inventory["devices"].items():
    m=re.fullmatch(r"com\.apple\.CoreSimulator\.SimRuntime\.iOS-(\d+)(?:-(\d+))?(?:-(\d+))?",runtime)
    if not m or int(m.group(1))<16:continue
    for d in devices:
        if d.get("isAvailable") is not True or not d["name"].startswith("iPhone ") or d["state"] not in ("Booted","Shutdown"):continue
        # Prefer actual large phone landscape, not iPad or fake XS Max dimensions.
        max_model=int("Max" in d["name"]);pro=int("Pro" in d["name"]);model=int(re.search(r"\d+",d["name"]).group()) if re.search(r"\d+",d["name"]) else 0
        key=(d["state"]=="Booted", tuple(int(v or "0") for v in m.groups()),max_model,pro,model,d["name"],d["udid"])
        options.append((key,runtime,d))
assert options,"No actual available iOS iPhone simulator on existing runner"
_,runtime,device=max(options,key=lambda e:e[0]);udid=device["udid"]
assert re.fullmatch(r"[a-fA-F0-9-]{36}",udid)
booted=False;installed=False;result_path=None
try:
    print("ORIGINAL_UI_SIMULATOR_SELECTED",device["name"],runtime,device["state"],flush=True)
    if device["state"]=="Shutdown":sim("boot",udid,timeout=120);booted=True
    # Exact full selected graph, identical product flags; the shipped @main is
    # explicitly excluded by its existing !targetEnvironment(simulator) guard.
    # No source rewrite, substitute or reduced graph is used.
    run(["xcrun","--sdk","iphonesimulator","swiftc","-sdk",sdk,"-target",target,"-module-name","HighwayUIKitWitness",
         "-swift-version","5","-parse-as-library","-Onone","-whole-module-optimization","-module-cache-path",str(out/"sim-cache"),
         *[a for flag in flags for a in ("-D",flag)],*map(str,leaves),*map(str,witness_files),"-emit-executable","-o",str(app/"UIKitWitness")],1800)
    run(["/usr/bin/codesign","--force","--sign","-",str(app)],45)
    run(["/usr/bin/codesign","--verify","--strict",str(app)],45)
    binary=query(["/usr/bin/lipo","-archs",str(app/"UIKitWitness")])
    assert binary=="arm64",binary
    print("ORIGINAL_UI_ACTUAL_SIMULATOR_LINK_PASS",graph_id,len(leaves),target,flush=True)
    # Prior Intel infrastructure failed before real UIKit execution twice:
    # system app boot and then simctl inventory. Use native Apple Silicon
    # simulator and overlap the actual boot with compilation of exact graph.
    # Never skip boot status or substitute a receipt.
    sim("bootstatus",udid,"-b",timeout=960)
    print("ORIGINAL_UI_SIMULATOR_BOOT_CONFIRMED",device["name"],runtime,flush=True)
    # Private unique test bundle only. Never uninstall/change a product app.
    sim("install",udid,str(app),timeout=120);installed=True
    data=Path(ask("get_app_container",udid,bundle_id,"data"))
    assert data.is_dir()
    result_path=data/"Documents"/"ui-witness-result.json"
    assert not result_path.exists(),"stale witness data, refusing to reuse"
    sim("launch","--terminate-running-process",udid,bundle_id,timeout=60)
    deadline=time.monotonic()+300
    while not result_path.is_file() and time.monotonic()<deadline:time.sleep(1)
    assert result_path.is_file(),"No fresh receipt from actual UIKit process"
    payload=result_path.read_bytes()
    (out/"UIKIT-PROCESS-RECEIPT.json").write_bytes(payload)
    result=json.loads(payload)
    assert result["ok"] is True,result
    assert result["schema"]=="highway-original-native-ui-simulator-witness-v1"
    assert result["graph"]==graph_id and result["sourceRevision"]==actual["sourceRevision"]
    assert result["actualUIKitSimulator"] is True and result["foregroundActive"] is True and result["applicationActive"] is True and result["orientation"] in (3,4)
    assert all(result[k] is False for k in ("productAppStarted","actualStage","actualMetalDisplayedFrame","physicalTouch","physicalIPhone"))
    assert set(result["suites"])==set(suite_names) and all(type(result["suites"][k]) is int and result["suites"][k]>=min_count for k,min_count in suite_names.items())
    width,height=result["width"],result["height"];safe=result["safeArea"];frame=result["safeLayout"]
    assert width>height>=240 and len(safe)==len(frame)==4 and all(math.isfinite(x) and x>=0 for x in [width,height,*safe,*frame])
    assert frame[2]>500 and frame[3]>200 and frame[0]+frame[2]<=width+0.01 and frame[1]+frame[3]<=height+0.01
    witness_revision=query(["git","-C",str(here),"rev-parse","HEAD"])
    assert re.fullmatch(r"[a-f0-9]{40}",witness_revision)
    result.update({"witnessRevision":witness_revision,"simulatorDevice":device["name"],"simulatorRuntime":runtime,"simulatorTarget":target,"simulatorCompiler":compiler,
                   "sourceCount":len(leaves),"witnessSourcesSHA256":witness_roster,"witnessExecutableSHA256":digest((app/"UIKitWitness").read_bytes()),
                   "productLinkReceiptSHA256":digest((link/"LINK-RECEIPT.json").read_bytes()),"fixtureVersionOnly":True,"releaseQualified":False})
    (out/"UIKIT-WITNESS-RECEIPT.json").write_text(json.dumps(result,sort_keys=True,indent=2)+"\n")
    print("ORIGINAL_NATIVE_UI_ACTUAL_SIMULATOR_PASS",graph_id,device["name"],runtime,"geometry",width,height,safe,"checks",result["suites"],flush=True)
finally:
    if installed:
        subprocess.run(["xcrun","simctl","terminate",udid,bundle_id],timeout=30,check=False)
        subprocess.run(["xcrun","simctl","uninstall",udid,bundle_id],timeout=45,check=False)
    if booted:subprocess.run(["xcrun","simctl","shutdown",udid],timeout=60,check=False)
    # Never retain an installable test shell in the product artifact.
    shutil.rmtree(app,ignore_errors=True)
    shutil.rmtree(out/"sim-cache",ignore_errors=True)
