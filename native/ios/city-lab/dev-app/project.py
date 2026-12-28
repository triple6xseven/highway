#!/usr/bin/env python3
"""Regenerate / validate the static development-only Xcode project; no dependencies."""
from pathlib import Path, PurePosixPath
from hashlib import sha256
import argparse, json, os, re

HERE = Path(__file__).resolve().parent
IOS = HERE.parents[1]
P = HERE / "HighwayCityDev.xcodeproj" / "project.pbxproj"
def ident(s): return sha256(s.encode()).hexdigest()[:24].upper()
def package_inputs():
    manifest=json.loads((HERE.parent/"package/CityPracticeAssets.json").read_text())
    if manifest["rootName"]!="CityPracticeAssets": raise ValueError("wrong fixed package root")
    leaves=set(); dirs=set()
    for row in manifest["files"]:
        raw=row["path"];path=PurePosixPath(raw)
        if path.is_absolute() or path.as_posix()!=raw or len(path.parts)<2 or any(
            part in (".","..") or not re.fullmatch(r"[A-Za-z0-9._-]+",part) for part in path.parts
        ): raise ValueError("invalid package sandbox path: "+raw)
        if raw in leaves: raise ValueError("duplicate package sandbox path: "+raw)
        leaves.add(raw)
        dirs.update(parent.as_posix() for parent in path.parents if parent!=PurePosixPath("."))
    if len(leaves)!=14 or len(dirs)!=5 or leaves & dirs:
        raise ValueError("wrong fixed package sandbox membership")
    root="$(SRCROOT)/Generated/CityPracticeAssets"
    return ["$(SRCROOT)/../package/prepare_city_assets.py","$(SRCROOT)/../package/CityPracticeAssets.json",root] + [
        root+"/"+rel for rel in sorted(dirs)+sorted(leaves)
    ]
def advanced_package_inputs():
    manifest=json.loads((HERE.parent/"package/advanced-v1/CityPracticeAdvancedAssetsV1.json").read_text())
    leaves=[row["path"] for row in manifest["files"]]
    if manifest["rootName"]!="CityPracticeAdvancedAssetsV1" or len(leaves)!=2 or set(leaves)!={"terrain-west.json","traffic-registry.json"}:
        raise ValueError("wrong fixed advanced sandbox membership")
    root="$(SRCROOT)/Generated/CityPracticeAdvancedAssetsV1"
    return ["$(SRCROOT)/../package/advanced-v1/prepare_advanced_city_assets.py",
            "$(SRCROOT)/../package/advanced-v1/CityPracticeAdvancedAssetsV1.json",root] + [root+"/"+leaf for leaf in sorted(leaves)]
def project(m):
    objects = {}
    def add(key, isa, **fields):
        i = ident(key)
        if i in objects: raise ValueError(f"duplicate object {key}")
        objects[i] = dict(isa=isa, **fields)
        return i
    def mark(k): return ident(k)
    refs, sf, rf = [], [], []
    def source(path, filetype, array, flags=None):
        rel = os.path.relpath(IOS / path, HERE)
        ref = add("file/"+path,"PBXFileReference",lastKnownFileType=filetype,path=rel,sourceTree="SOURCE_ROOT")
        refs.append(ref)
        props = {"settings":{"COMPILER_FLAGS":flags}} if flags else {}
        array.append(add("build/"+path,"PBXBuildFile",fileRef=ref,**props))
    for f in m["swift"]: source(f,"sourcecode.swift",sf)
    for f, flags in m["metal"].items(): source(f,"sourcecode.metal",sf,flags)
    for f in m["resources"]:
        typ = "folder.assetcatalog" if f.endswith(".xcassets") else ("text.json" if f.endswith(".json") else "folder")
        source(f,typ,rf)
    pro = add("product","PBXFileReference",explicitFileType="wrapper.application",includeInIndex=0,path="HighwayCityDev.app",sourceTree="BUILT_PRODUCTS_DIR")
    test_product=add("testProduct","PBXFileReference",explicitFileType="wrapper.cfbundle",includeInIndex=0,path="HighwayCityDevUITests.xctest",sourceTree="BUILT_PRODUCTS_DIR")
    test_files=[]
    for f in m["uiTests"]:
        if f in m["swift"]:
            test_files.append(add("uiBuild/"+f,"PBXBuildFile",fileRef=mark("file/"+f)))
        else:
            source(f,"sourcecode.swift",test_files)
    products=add("products","PBXGroup",children=[pro,test_product],name="Products",sourceTree="<group>")
    main=add("mainGroup","PBXGroup",children=refs+[products],sourceTree="<group>")
    source_phase=add("sources","PBXSourcesBuildPhase",buildActionMask=2147483647,files=sf,runOnlyForDeploymentPostprocessing=0)
    res_phase=add("resources","PBXResourcesBuildPhase",buildActionMask=2147483647,files=rf,runOnlyForDeploymentPostprocessing=0)
    frameworks=add("frameworks","PBXFrameworksBuildPhase",buildActionMask=2147483647,files=[],runOnlyForDeploymentPostprocessing=0)
    # Verify *the same exact unflattened source folder* that PBXResources copies.
    # Xcode's user-script sandbox does not recursively grant reads for
    # a directory input. Enumerate all pinned nested dirs and files, not
    # a broad Generated/source root, and preserve the package verifier.
    # No downloads, npm installs, output writes, ship-target edits, or signing changes.
    verify=add("verify","PBXShellScriptBuildPhase",alwaysOutOfDate=1,buildActionMask=2147483647,files=[],
        inputPaths=package_inputs(),
        name="Verify exact CityPracticeAssets",outputPaths=[],runOnlyForDeploymentPostprocessing=0,shellPath="/bin/sh",
        shellScript='set -eu\n/usr/bin/env python3 "$SRCROOT/../package/prepare_city_assets.py" verify "$SRCROOT/Generated/CityPracticeAssets"\n')
    # Deliberately separate fixed physical source package. On an Apple
    # runner VERIFY transferred canonical Linux bytes; never regenerate
    # its original V8 oracle or read the visual package from this phase.
    verify_advanced=add("verifyAdvanced","PBXShellScriptBuildPhase",alwaysOutOfDate=1,buildActionMask=2147483647,files=[],
        inputPaths=advanced_package_inputs(),
        name="Verify exact CityPracticeAdvancedAssetsV1",outputPaths=[],runOnlyForDeploymentPostprocessing=0,shellPath="/bin/sh",
        shellScript='set -eu\n/usr/bin/env python3 "$SRCROOT/../package/advanced-v1/prepare_advanced_city_assets.py" verify "$SRCROOT/Generated/CityPracticeAdvancedAssetsV1"\n')
    pc=[];tc=[];uc=[]
    for config in ["Debug","Release"]:
        pc.append(add("project/"+config, "XCBuildConfiguration", name=config, buildSettings={
            "SDKROOT":"iphoneos","SUPPORTED_PLATFORMS":"iphoneos iphonesimulator","IPHONEOS_DEPLOYMENT_TARGET":"16.0","SWIFT_VERSION":"5.0",
            "CLANG_ENABLE_MODULES":"YES","ENABLE_USER_SCRIPT_SANDBOXING":"YES","SWIFT_OPTIMIZATION_LEVEL":"-Onone" if config=="Debug" else "-O"}))
        tc.append(add("target/"+config,"XCBuildConfiguration",name=config,buildSettings={
            "PRODUCT_BUNDLE_IDENTIFIER":"io.github.triple6xseven.highway.city-dev-lab","PRODUCT_NAME":"HighwayCityDev",
            "INFOPLIST_FILE":"Info.plist","TARGETED_DEVICE_FAMILY":"1","SUPPORTS_MACCATALYST":"NO","SKIP_INSTALL":"YES",
            "CODE_SIGN_STYLE":"Automatic","ASSETCATALOG_COMPILER_APPICON_NAME":"AppIcon",
            "SWIFT_ACTIVE_COMPILATION_CONDITIONS":"$(inherited) HIGHWAY_CITY_STAGE_METAL HIGHWAY_CITY_CHASE_VIEW"}))
        uc.append(add("uiTarget/"+config,"XCBuildConfiguration",name=config,buildSettings={
            "PRODUCT_BUNDLE_IDENTIFIER":"io.github.triple6xseven.highway.city-dev-lab.UITests","PRODUCT_NAME":"HighwayCityDevUITests",
            "GENERATE_INFOPLIST_FILE":"YES","TARGETED_DEVICE_FAMILY":"1","TEST_TARGET_NAME":"HighwayCityDev",
            "CODE_SIGN_STYLE":"Manual","CODE_SIGNING_REQUIRED":"NO","SWIFT_VERSION":"5.0","SWIFT_OPTIMIZATION_LEVEL":"-Onone",
            "LD_RUNPATH_SEARCH_PATHS":"$(inherited) @executable_path/Frameworks @loader_path/Frameworks"}))
    pcid=add("projectConfigs","XCConfigurationList",buildConfigurations=pc,defaultConfigurationIsVisible=0,defaultConfigurationName="Debug")
    tcid=add("targetConfigs","XCConfigurationList",buildConfigurations=tc,defaultConfigurationIsVisible=0,defaultConfigurationName="Debug")
    target=add("target","PBXNativeTarget",buildConfigurationList=tcid,buildPhases=[verify,verify_advanced,source_phase,frameworks,res_phase],buildRules=[],dependencies=[],
               name="HighwayCityDev",productName="HighwayCityDev",productReference=pro,productType="com.apple.product-type.application")
    uicid=add("uiConfigs","XCConfigurationList",buildConfigurations=uc,defaultConfigurationIsVisible=0,defaultConfigurationName="Debug")
    ui_phases=[add("uiSources","PBXSourcesBuildPhase",buildActionMask=2147483647,files=test_files,runOnlyForDeploymentPostprocessing=0),
               add("uiFrameworks","PBXFrameworksBuildPhase",buildActionMask=2147483647,files=[],runOnlyForDeploymentPostprocessing=0),
               add("uiResources","PBXResourcesBuildPhase",buildActionMask=2147483647,files=[],runOnlyForDeploymentPostprocessing=0)]
    targetProxy=add("uiAppProxy","PBXContainerItemProxy",containerPortal=mark("project"),proxyType=1,remoteGlobalIDString=target,remoteInfo="HighwayCityDev")
    dependency=add("uiAppDependency","PBXTargetDependency",target=target,targetProxy=targetProxy)
    ui=add("uiTarget","PBXNativeTarget",buildConfigurationList=uicid,buildPhases=ui_phases,buildRules=[],dependencies=[dependency],
           name="HighwayCityDevUITests",productName="HighwayCityDevUITests",productReference=test_product,productType="com.apple.product-type.bundle.ui-testing")
    root=add("project","PBXProject",attributes={"LastSwiftUpdateCheck":"1600","LastUpgradeCheck":"1600","TargetAttributes":{ui:{"TestTargetID":target}}},buildConfigurationList=pcid,
             compatibilityVersion="Xcode 14.0",developmentRegion="en",hasScannedForEncodings=0,knownRegions=["en","Base"],mainGroup=main,
             productRefGroup=products,projectDirPath="",projectRoot="",targets=[target,ui])
    def encode(val,depth=0):
        if isinstance(val,int): return str(val)
        if isinstance(val,str): return json.dumps(val)
        if isinstance(val,list): return "(" + ", ".join(encode(x) for x in val) + ")"
        if isinstance(val,dict):
            return "{\n"+"".join("\t"*(depth+1)+encode(k)+" = "+encode(v,depth+1)+";\n" for k,v in val.items())+"\t"*depth+"}"
        raise TypeError(val)
    return "// !$*UTF8*$!\n"+encode(dict(archiveVersion=1,classes={},objectVersion=56,objects=objects,rootObject=root))+"\n"
if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__);cli.add_argument("--write",action="store_true");args=cli.parse_args()
    val=project(json.loads((HERE/"TargetInputs.json").read_text()))
    if args.write: P.write_text(val)
    elif P.read_text()!=val: raise SystemExit("project differs from TargetInputs / reviewed generator")
    print("CITY_DEV_PROJECT_TARGET "+ident("target"))
