#!/usr/bin/env python3
"""Check the real Foundation-decoded project graph and the exact offline bundle; no GPU claims."""
import argparse, copy, hashlib, json, os, plistlib, subprocess, sys, tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
HERE = Path(__file__).resolve().parents[1]
IOS = HERE.parents[1]
OWNER = IOS / "city-lab/package/prepare_city_assets.py"
BUNDLE = "io.github.triple6xseven.highway.city-dev-lab"
RES = {"renderer/assets/ZxcMobile.json":"text.json", "renderer/assets/materials/ZxcMobile.materials.json":"text.json",
       "platform/assets/NativeAppIcon.xcassets":"folder.assetcatalog", "city-lab/dev-app/Generated/CityPracticeAssets":"folder"}
PIN = {"renderer/assets/ZxcMobile.json":"3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca",
       "renderer/assets/materials/ZxcMobile.materials.json":"26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd",
       "platform/assets/NativeAppIcon.xcassets/AppIcon.appiconset/AppIcon.png":"f00af2252b294b67ceb52d55ec8726f7b30d4fae836a28f60a7f387d612acaa3"}
def require(cond, msg):
    if not cond: raise ValueError(msg)
def audit(data, manifest, app, adapter, scheme):
    o = data["objects"]; p = o[data["rootObject"]]
    require(len(p["targets"]) == 1, "not one target")
    t = o[p["targets"][0]]
    require(t["productType"]=="com.apple.product-type.application" and t["name"]=="HighwayCityDev" and not t["dependencies"], "wrong target")
    for reference in scheme.iter("BuildableReference"):
        require(reference.get("BlueprintIdentifier")==p["targets"][0] and reference.get("ReferencedContainer")=="container:HighwayCityDev.xcodeproj","wrong scheme")
    require(scheme.find(".//BuildActionEntry").get("buildForArchiving")=="NO","shipping scheme")
    for configuration in o[t["buildConfigurationList"]]["buildConfigurations"]:
        bs=o[configuration]["buildSettings"]
        require(bs["PRODUCT_BUNDLE_IDENTIFIER"]==BUNDLE and bs["SKIP_INSTALL"]=="YES","shipping target")
        require(set(bs["SWIFT_ACTIVE_COMPILATION_CONDITIONS"].split())=={"$(inherited)","HIGHWAY_CITY_STAGE_METAL","HIGHWAY_CITY_CHASE_VIEW"},"unsupported scope")
    phases=[o[x] for x in t["buildPhases"]]
    require([v["isa"] for v in phases]==["PBXShellScriptBuildPhase","PBXSourcesBuildPhase","PBXFrameworksBuildPhase","PBXResourcesBuildPhase"],"unverified resource phase")
    require(phases[0]["alwaysOutOfDate"]=="1" and "prepare_city_assets.py\" verify" in phases[0]["shellScript"],"missing package gate")
    def refs(phase):
        rows={}
        for i in phase["files"]:
            bf=o[i];f=o[bf["fileRef"]]
            require(f["sourceTree"]=="SOURCE_ROOT","wrong reference root")
            path=(HERE/f["path"]).resolve().relative_to(IOS).as_posix()
            require(path not in rows,"duplicate build input")
            rows[path]=(f["lastKnownFileType"],bf.get("settings",{}).get("COMPILER_FLAGS",""))
        return rows
    src=refs(phases[1]); res=refs(phases[3])
    require(res=={k:(v,"") for k,v in RES.items()},"flattened or wrong resource path")
    assembled={x:("sourcecode.swift","") for x in manifest["swift"]}
    assembled.update({x:("sourcecode.metal",flags) for x,flags in manifest["metal"].items()})
    require(src==assembled,"source graph mismatch")
    require(len(src)==64 and len(manifest["swift"])==61 and all((IOS/f).is_file() for f in src),"missing real sources")
    require(not any("/tests/" in f or f.endswith("/HighwayNativeApp.swift") for f in src),"test or shipping source")
    for f in ["city-lab/frame/terrain/metal/CityStockTerrain.metal","renderer/assets/contract/palm-pack/metal/PalmMaterial.metal"]:
        require(src[f][1]=="-fno-fast-math","wrong Metal precision")
    require(src["renderer/materials/ZxcMaterialShaders.metal"][1]=="","wrong stock vehicle options")
    require("liveMaterialQualification: .canonicalFourTileChase" in app and "CityPracticeStage.open(resources.stageAssets,liveMaterialQualification:liveMaterialQualification)" in adapter
            and "liveMaterialQualification:CityStageLiveQualification," in adapter,"implicit material scope")
    require("makeDefaultLibrary(bundle: .main)" in app and "candidate.attach(to: view)" in app
            and "source === link" in app and "retirementID == receipt.id, adapter?.resourcesDrained == true" in app,"missing real app binding")
def verify_folder(root):
    subprocess.run([sys.executable,str(OWNER),"verify",str(root)],check=True)
def built_bundle(root):
    verify_folder(root/"CityPracticeAssets")
    info=plistlib.loads((root/"Info.plist").read_bytes())
    require(info["CFBundleIdentifier"]==BUNDLE and (root/info["CFBundleExecutable"]).is_file(),"wrong app executable")
    for item in ["default.metallib","Assets.car"]:
        require((root/item).stat().st_size>0,"missing compiled "+item)
    require("CFBundleIcons" in info,"missing compiled iPhone icon")
    for source in list(PIN)[:2]:
        require(hashlib.sha256((root/Path(source).name).read_bytes()).hexdigest()==PIN[source],"wrong bundled ZXC")
    require(not any(f.suffix.lower() in {".html",".mp3",".m4a",".ogg",".wav"} for f in root.rglob("*")), "unexpected web/media bundle")
def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--assets",type=Path);parser.add_argument("--built-app",type=Path);opt=parser.parse_args()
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
    audit(graph,manifest,app,adapter,scheme)
    def mutant(why,edit):
        data=copy.deepcopy(graph);text,old=edit(data,app,adapter)
        try: audit(data,manifest,text,old,scheme)
        except ValueError as ex:
            if str(ex)!=why: raise
        else: raise SystemExit("surviving negative control: "+why)
    def flip(data,end,key,value):
        ref=next(o for o in data["objects"].values() if o.get("path","").endswith(end));ref[key]=value
    def flattened(data,app,adapter):
        flip(data,"Generated/CityPracticeAssets","path","Generated");return app,adapter
    def shipping(data,app,adapter):
        cfg=next(o["buildSettings"] for o in data["objects"].values() if "PRODUCT_BUNDLE_IDENTIFIER" in o.get("buildSettings",{}))
        cfg["PRODUCT_BUNDLE_IDENTIFIER"]="io.github.triple6xseven.highway";return app,adapter
    mutant("flattened or wrong resource path",flattened)
    mutant("shipping target",shipping)
    mutant("implicit material scope",lambda d,a,b:(a.replace(".canonicalFourTileChase",".sampledChase"),b))
    mutant("implicit material scope",lambda d,a,b:(a,b.replace(",liveMaterialQualification:liveMaterialQualification)",")")))
    if opt.assets: verify_folder(opt.assets)
    if opt.built_app: built_bundle(opt.built_app)
    print("CITY_DEV_TARGET_HOST_PASS: 1 isolated target, 61 Swift, 3 original Metal, 4 resource references, 4 rejected mutations; SDK/GPU separate")
if __name__=="__main__": main()
