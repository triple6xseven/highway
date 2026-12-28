#!/usr/bin/env python3
"""Check the real Foundation-decoded project graph and the exact offline bundle; no GPU claims."""
import argparse, copy, hashlib, json, os, plistlib, shutil, subprocess, sys, tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
HERE = Path(__file__).resolve().parents[1]
IOS = HERE.parents[1]
OWNER = IOS / "city-lab/package/prepare_city_assets.py"
ADVANCED_OWNER = IOS / "city-lab/package/advanced-v1/prepare_advanced_city_assets.py"
ADVANCED_SWIFT = {
    "city-lab/world/vehicle-recover-transition/CityRecoverTransition.swift",
    "city-lab/world/vehicle-checkpoint/CityCheckpoint.swift",
    "city-lab/world/vehicle-green-start/CityGreenStart.swift",
    "city-lab/world/vehicle-traffic-qualification/CityTrafficRegistry.swift",
    "city-lab/world/vehicle-traffic-qualification/CityTrafficResponse.swift",
    "city-lab/world/vehicle-street-response/CityStreetResponse.swift",
    "city-lab/package/advanced-v1/CityPracticeAdvancedResourcesV1.swift",
}
BUNDLE = "io.github.triple6xseven.highway.city-dev-lab"
RES = {"renderer/assets/ZxcMobile.json":"text.json", "renderer/assets/materials/ZxcMobile.materials.json":"text.json",
       "platform/assets/NativeAppIcon.xcassets":"folder.assetcatalog", "city-lab/dev-app/Generated/CityPracticeAssets":"folder",
       "city-lab/dev-app/Generated/CityPracticeAdvancedAssetsV1":"folder"}
PIN = {"renderer/assets/ZxcMobile.json":"3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca",
       "renderer/assets/materials/ZxcMobile.materials.json":"26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd",
       "platform/assets/NativeAppIcon.xcassets/AppIcon.appiconset/AppIcon.png":"f00af2252b294b67ceb52d55ec8726f7b30d4fae836a28f60a7f387d612acaa3"}
def require(cond, msg):
    if not cond: raise ValueError(msg)
def expected_sandbox_inputs():
    # Independently derive exact folder/file membership from the unchanged
    # package owner's pinned manifest, not from project.py or the build graph.
    package=json.loads(OWNER.with_name("CityPracticeAssets.json").read_text())
    root="$(SRCROOT)/Generated/CityPracticeAssets"
    paths=[row["path"] for row in package["files"]]
    require(package["rootName"]=="CityPracticeAssets" and len(paths)==len(set(paths))==14,"wrong fixed package manifest")
    directories={root+"/"+"/".join(path.split("/")[:i]) for path in paths for i in range(1,len(path.split("/")))}
    require(len(directories)==5,"wrong fixed package directories")
    return {"$(SRCROOT)/../package/prepare_city_assets.py","$(SRCROOT)/../package/CityPracticeAssets.json",root} | directories | {root+"/"+path for path in paths}
def expected_advanced_sandbox_inputs():
    package=json.loads(ADVANCED_OWNER.with_name("CityPracticeAdvancedAssetsV1.json").read_text())
    root="$(SRCROOT)/Generated/CityPracticeAdvancedAssetsV1"
    paths=[row["path"] for row in package["files"]]
    require(package["rootName"]=="CityPracticeAdvancedAssetsV1" and len(paths)==2 and
            set(paths)=={"terrain-west.json","traffic-registry.json"},"wrong fixed advanced manifest")
    return {"$(SRCROOT)/../package/advanced-v1/prepare_advanced_city_assets.py",
            "$(SRCROOT)/../package/advanced-v1/CityPracticeAdvancedAssetsV1.json",root} | {root+"/"+path for path in paths}
def audit(data, manifest, app, adapter, scheme, ui_scheme):
    o = data["objects"]; p = o[data["rootObject"]]
    require(len(p["targets"]) == 2, "wrong target count")
    t = o[p["targets"][0]]
    require(t["productType"]=="com.apple.product-type.application" and t["name"]=="HighwayCityDev" and not t["dependencies"], "wrong target")
    for reference in scheme.iter("BuildableReference"):
        require(reference.get("BlueprintIdentifier")==p["targets"][0] and reference.get("ReferencedContainer")=="container:HighwayCityDev.xcodeproj","wrong scheme")
    require(scheme.find(".//BuildActionEntry").get("buildForArchiving")=="NO","shipping scheme")
    for configuration in o[p["buildConfigurationList"]]["buildConfigurations"]:
        require(o[configuration]["buildSettings"].get("ENABLE_USER_SCRIPT_SANDBOXING")=="YES","user-script sandbox disabled")
    for configuration in o[t["buildConfigurationList"]]["buildConfigurations"]:
        bs=o[configuration]["buildSettings"]
        require(bs.get("ENABLE_USER_SCRIPT_SANDBOXING","YES")=="YES","user-script sandbox disabled")
        require(bs["PRODUCT_BUNDLE_IDENTIFIER"]==BUNDLE and bs["SKIP_INSTALL"]=="YES","shipping target")
        require(set(bs["SWIFT_ACTIVE_COMPILATION_CONDITIONS"].split())=={"$(inherited)","HIGHWAY_CITY_STAGE_METAL","HIGHWAY_CITY_CHASE_VIEW"},"unsupported scope")
    phases=[o[x] for x in t["buildPhases"]]
    require([v["isa"] for v in phases]==["PBXShellScriptBuildPhase","PBXShellScriptBuildPhase","PBXSourcesBuildPhase","PBXFrameworksBuildPhase","PBXResourcesBuildPhase"],"unverified resource phase")
    require(phases[0]["alwaysOutOfDate"]=="1" and "prepare_city_assets.py\" verify" in phases[0]["shellScript"],"missing package gate")
    declared=phases[0]["inputPaths"]; expected=expected_sandbox_inputs()
    require(len(declared)==len(expected)==22 and set(declared)==expected,"wrong package sandbox inputs")
    require(not phases[0]["outputPaths"],"unexpected script write scope")
    advanced=phases[1]
    require(advanced["alwaysOutOfDate"]=="1" and 'prepare_advanced_city_assets.py" verify "$SRCROOT/Generated/CityPracticeAdvancedAssetsV1"' in advanced["shellScript"],"missing advanced package gate")
    declared_advanced=advanced["inputPaths"]; expected_advanced=expected_advanced_sandbox_inputs()
    require(len(declared_advanced)==len(expected_advanced)==5 and set(declared_advanced)==expected_advanced,"wrong advanced package sandbox inputs")
    require(not advanced["outputPaths"],"unexpected advanced script write scope")
    require(not (set(declared)&set(declared_advanced)),"physical and visual sandbox scope overlap")
    def refs(phase):
        rows={}
        for i in phase["files"]:
            bf=o[i];f=o[bf["fileRef"]]
            require(f["sourceTree"]=="SOURCE_ROOT","wrong reference root")
            path=(HERE/f["path"]).resolve().relative_to(IOS).as_posix()
            require(path not in rows,"duplicate build input")
            rows[path]=(f["lastKnownFileType"],bf.get("settings",{}).get("COMPILER_FLAGS",""))
        return rows
    src=refs(phases[2]); res=refs(phases[4])
    require(res=={k:(v,"") for k,v in RES.items()},"flattened or wrong resource path")
    assembled={x:("sourcecode.swift","") for x in manifest["swift"]}
    assembled.update({x:("sourcecode.metal",flags) for x,flags in manifest["metal"].items()})
    require(src==assembled,"source graph mismatch")
    require(len(src)==72 and len(manifest["swift"])==69 and all((IOS/f).is_file() for f in src),"missing real sources")
    require(ADVANCED_SWIFT.issubset(src),"missing advanced owner source")
    require(not any("/tests/" in f or f.endswith("/HighwayNativeApp.swift") for f in src),"test or shipping source")
    ui=o[p["targets"][1]]
    require(ui["name"]=="HighwayCityDevUITests" and ui["productType"]=="com.apple.product-type.bundle.ui-testing","wrong UI test target")
    require(len(ui["dependencies"])==1 and o[ui["dependencies"][0]]["target"]==p["targets"][0],"UI wrong app dependency")
    for configuration in o[ui["buildConfigurationList"]]["buildConfigurations"]:
        bs=o[configuration]["buildSettings"]
        require(bs["TEST_TARGET_NAME"]==t["name"] and bs["PRODUCT_BUNDLE_IDENTIFIER"]==BUNDLE+".UITests","wrong UI host")
    ui_phases=[o[x] for x in ui["buildPhases"]]
    require([v["isa"] for v in ui_phases]==["PBXSourcesBuildPhase","PBXFrameworksBuildPhase","PBXResourcesBuildPhase"],"wrong UI phases")
    require(refs(ui_phases[0])=={f:("sourcecode.swift","") for f in manifest["uiTests"]} and len(manifest["uiTests"])==2 and all((IOS/f).is_file() for f in manifest["uiTests"]),"UI test wiring")
    require(not ui_phases[2]["files"],"UI tests may not copy resources")
    testables=list(ui_scheme.iter("TestableReference"))
    require(len(testables)==1 and testables[0].get("skipped")=="NO" and testables[0].get("parallelizable")=="NO" and
            testables[0].find("BuildableReference").get("BlueprintIdentifier")==p["targets"][1],"skipped or wrong UI test")
    require(all(b.get("buildForArchiving")=="NO" for b in ui_scheme.iter("BuildActionEntry")),"UI archive activation")
    require(all(x.get("ReferencedContainer")=="container:HighwayCityDev.xcodeproj" for x in ui_scheme.iter("BuildableReference")),"external test scheme")

    for f in ["city-lab/frame/terrain/metal/CityStockTerrain.metal","renderer/assets/contract/palm-pack/metal/PalmMaterial.metal"]:
        require(src[f][1]=="-fno-fast-math","wrong Metal precision")
    require(src["renderer/materials/ZxcMaterialShaders.metal"][1]=="","wrong stock vehicle options")
    require("liveMaterialQualification: .canonicalFourTileChase" in app and "CityPracticeStage.open(resources.stageAssets,liveMaterialQualification:liveMaterialQualification)" in adapter
            and "liveMaterialQualification:CityStageLiveQualification," in adapter,"implicit material scope")
    require(all(token not in app+adapter for token in ("openQualifiedLocalRecovery","CityPracticeAdvancedResourcesV1")),"unexpected advanced app activation")
    stage=(IOS/"city-lab/stage/CityPracticeStage.swift").read_text()
    old_open=stage.split("static func open(_ a:CityStageAssets",1)[1].split("static func openQualifiedLocalRecovery",1)[0]
    require("trig:.platform,wallPolicy:.refuseBroadPhase" in old_open and "recoveryResources:" not in old_open,"legacy default physical lane changed")
    require("makeDefaultLibrary(bundle: .main)" in app and "candidate.attach(to: view)" in app
            and "source === link" in app and "retirementID == receipt.id, adapter?.resourcesDrained == true" in app,"missing real app binding")
def verify_folder(root):
    subprocess.run([sys.executable,str(OWNER),"verify",str(root)],check=True)
def verify_advanced_folder(root):
    subprocess.run([sys.executable,str(ADVANCED_OWNER),"verify",str(root)],check=True)
def built_bundle(root):
    verify_folder(root/"CityPracticeAssets")
    verify_advanced_folder(root/"CityPracticeAdvancedAssetsV1")
    info=plistlib.loads((root/"Info.plist").read_bytes())
    require(info["CFBundleIdentifier"]==BUNDLE and (root/info["CFBundleExecutable"]).is_file(),"wrong app executable")
    for item in ["default.metallib","Assets.car"]:
        require((root/item).stat().st_size>0,"missing compiled "+item)
    require("CFBundleIcons" in info,"missing compiled iPhone icon")
    for source in list(PIN)[:2]:
        require(hashlib.sha256((root/Path(source).name).read_bytes()).hexdigest()==PIN[source],"wrong bundled ZXC")
    require(not any(f.suffix.lower() in {".html",".mp3",".m4a",".ogg",".wav"} for f in root.rglob("*")), "unexpected web/media bundle")
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--assets",type=Path);parser.add_argument("--advanced-assets",type=Path);parser.add_argument("--built-app",type=Path);opt=parser.parse_args()
    if (opt.assets is None)!=(opt.advanced_assets is None): parser.error("provide both separate --assets and --advanced-assets")
    subprocess.run([sys.executable,str(HERE/"project.py")],check=True)
    source=HERE/"HighwayCityDev.xcodeproj/project.pbxproj"
    swift=os.environ.get("SWIFT","swift")
    with tempfile.TemporaryDirectory(prefix="city-dev-plist-") as cache:
        raw=subprocess.check_output([swift,"-module-cache-path",cache,str(HERE/"tests/read-project.swift"),str(source)])
    graph=json.loads(raw);manifest=json.loads((HERE/"TargetInputs.json").read_text())
    plist=plistlib.loads((HERE/"Info.plist").read_bytes())
    require(set(plist["UISupportedInterfaceOrientations"])=={"UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"}
            and plist["UIApplicationSceneManifest"]["UIApplicationSupportsMultipleScenes"] is False,"not one landscape scene")
    for f,expected in PIN.items(): require(hashlib.sha256((IOS/f).read_bytes()).hexdigest()==expected,"wrong source asset "+f)
    app=(HERE/"CityDevController.swift").read_text();adapter=(IOS/"city-lab/app/CityPracticeStageAdapter.swift").read_text()
    scheme=ET.parse(source.parent/"xcshareddata/xcschemes/HighwayCityDev.xcscheme")
    ui_scheme=ET.parse(source.parent/"xcshareddata/xcschemes/HighwayCityDevUITests.xcscheme")
    audit(graph,manifest,app,adapter,scheme,ui_scheme)
    def mutant(why,edit):
        data=copy.deepcopy(graph);text,old=edit(data,app,adapter)
        try: audit(data,manifest,text,old,scheme,ui_scheme)
        except ValueError as ex:
            if str(ex)!=why: raise
        else: raise SystemExit("surviving negative control: "+why)
    def flip(data,end,key,value):
        ref=next(o for o in data["objects"].values() if o.get("path","").endswith(end));ref[key]=value
    def flattened(data,app,adapter):
        flip(data,"Generated/CityPracticeAssets","path","Generated");return app,adapter
    def shipping(data,app,adapter):
        objects=data["objects"];project=objects[data["rootObject"]]
        target=objects[project["targets"][0]]
        cfg=objects[objects[target["buildConfigurationList"]]["buildConfigurations"][0]]["buildSettings"]
        cfg["PRODUCT_BUNDLE_IDENTIFIER"]="io.github.triple6xseven.highway";return app,adapter
    mutant("flattened or wrong resource path",flattened)
    mutant("shipping target",shipping)
    mutant("implicit material scope",lambda d,a,b:(a.replace(".canonicalFourTileChase",".sampledChase"),b))
    mutant("implicit material scope",lambda d,a,b:(a,b.replace(",liveMaterialQualification:liveMaterialQualification)",")")))
    def wrong_ui_target(data,app,adapter):
        ui=next(o for o in data["objects"].values() if o.get("name")=="HighwayCityDevUITests" and o.get("isa")=="PBXNativeTarget")
        ui["dependencies"]=[];return app,adapter
    mutant("UI wrong app dependency",wrong_ui_target)
    def package_phase(data):
        objects=data["objects"];project=objects[data["rootObject"]]
        return objects[objects[project["targets"][0]]["buildPhases"][0]]
    def missing_input(suffix):
        def edit(data,app,adapter):
            phase=package_phase(data)
            phase["inputPaths"]=[p for p in phase["inputPaths"] if not p.endswith(suffix)]
            return app,adapter
        return edit
    mutant("wrong package sandbox inputs",missing_input("/CityPracticeAssets/textures"))
    mutant("wrong package sandbox inputs",missing_input("/CityPracticeAssets/textures/bendField.bin"))
    def extra_input(data,app,adapter):
        package_phase(data)["inputPaths"].append("$(SRCROOT)/Generated")
        return app,adapter
    mutant("wrong package sandbox inputs",extra_input)
    def disabled_sandbox(data,app,adapter):
        objects=data["objects"];project=objects[data["rootObject"]]
        cfg=objects[objects[project["buildConfigurationList"]]["buildConfigurations"][0]]["buildSettings"]
        cfg["ENABLE_USER_SCRIPT_SANDBOXING"]="NO";return app,adapter
    mutant("user-script sandbox disabled",disabled_sandbox)
    def advanced_phase(data):
        objects=data["objects"];project=objects[data["rootObject"]]
        return objects[objects[project["targets"][0]]["buildPhases"][1]]
    def missing_advanced(data,app,adapter):
        phase=advanced_phase(data)
        phase["inputPaths"]=[p for p in phase["inputPaths"] if not p.endswith("/terrain-west.json")]
        return app,adapter
    mutant("wrong advanced package sandbox inputs",missing_advanced)
    def broad_advanced(data,app,adapter):
        advanced_phase(data)["inputPaths"].append("$(SRCROOT)/Generated")
        return app,adapter
    mutant("wrong advanced package sandbox inputs",broad_advanced)
    def wrong_advanced_gate(data,app,adapter):
        phase=advanced_phase(data)
        phase["shellScript"]=phase["shellScript"].replace("Generated/CityPracticeAdvancedAssetsV1","Generated/CityPracticeAssets")
        return app,adapter
    mutant("missing advanced package gate",wrong_advanced_gate)
    def flattened_advanced(data,app,adapter):
        flip(data,"Generated/CityPracticeAdvancedAssetsV1","path","Generated");return app,adapter
    mutant("flattened or wrong resource path",flattened_advanced)
    mutant("unexpected advanced app activation",lambda d,a,b:(a+"\nCityPracticeAdvancedResourcesV1.locate(in: .main)",b))
    # Independently reject a manifest and project agreeing with one another
    # but omitting an actual mandatory owner. No source count shortcut.
    bad_graph=copy.deepcopy(graph);bad_manifest=copy.deepcopy(manifest)
    needed="city-lab/world/vehicle-traffic-qualification/CityTrafficResponse.swift"
    replacement="core/Playback.swift"
    require((IOS/replacement).is_file() and replacement not in bad_manifest["swift"],"invalid source negative witness")
    ref=next(v for v in bad_graph["objects"].values() if v.get("path","").endswith("vehicle-traffic-qualification/CityTrafficResponse.swift"))
    ref["path"]=os.path.relpath(IOS/replacement,HERE)
    bad_manifest["swift"]=[replacement if f==needed else f for f in bad_manifest["swift"]]
    try: audit(bad_graph,bad_manifest,app,adapter,scheme,ui_scheme)
    except ValueError as ex:
        if str(ex)!="missing advanced owner source": raise
    else: raise SystemExit("surviving negative control: mandatory owner replaced")
    if opt.assets:
        verify_folder(opt.assets)
        verify_advanced_folder(opt.advanced_assets)
        for mode in ("missing","unexpected"):
            with tempfile.TemporaryDirectory(prefix="city-dev-advanced-path-") as temp:
                bad=Path(temp)/"CityPracticeAdvancedAssetsV1";shutil.copytree(opt.advanced_assets,bad)
                if mode=="missing": (bad/"terrain-west.json").unlink()
                else: (bad/"unlisted.json").write_text("{}")
                result=subprocess.run([sys.executable,str(ADVANCED_OWNER),"verify",str(bad)],capture_output=True,text=True)
                require(result.returncode!=0 and "advanced resource path layout differs from fixed package" in result.stderr,
                        "advanced package membership mutant survived "+mode)
        print("CITY_DEV_ADVANCED_PACKAGE_NEGATIVES_PASS missing and unexpected physical paths rejected")
        # Exercise the unchanged real verifier against isolated actual
        # resource copies; declaring paths must not relax package membership.
        for mode in ("missing","unexpected"):
            with tempfile.TemporaryDirectory(prefix="city-dev-package-path-") as temp:
                bad=Path(temp)/"CityPracticeAssets";shutil.copytree(opt.assets,bad)
                if mode=="missing": (bad/"textures/bendField.bin").unlink()
                else: (bad/"textures/unlisted.bin").write_bytes(b"unexpected")
                result=subprocess.run([sys.executable,str(OWNER),"verify",str(bad)],capture_output=True,text=True)
                require(result.returncode!=0 and "resource path layout differs from fixed package" in result.stderr,
                        "package membership mutant survived "+mode)
        print("CITY_DEV_PACKAGE_NEGATIVES_PASS missing pinned leaf and unexpected nested file rejected")
    if opt.built_app: built_bundle(opt.built_app)
    print("CITY_DEV_TARGET_HOST_PASS: 1 isolated app + 1 UI test target, 69 app Swift, 3 original Metal, 5 resource references, 15 rejected graph mutations; SDK/GPU separate")
if __name__=="__main__": main()
