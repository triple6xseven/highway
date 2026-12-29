#!/usr/bin/env python3
"""Static, exact X31 device-only proof project. No app installation or dispatch."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import plistlib
import re
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
IOS = HERE.parents[1]
NAME = "HighwayCityMetalProof"
BUNDLE = "io.github.triple6xseven.highway.city-metal-proof"
PROJECT = HERE / (NAME + ".xcodeproj")
PBX = PROJECT / "project.pbxproj"
SCHEME = PROJECT / "xcshareddata/xcschemes" / (NAME + ".xcscheme")
BASE_SHA = "5d41369275626990abbf399d1ba007d9dbe117d7"
ICON_SHA = "553fe382fa541875026fd4bd88a759360c1fa1afa81eca801c1a6645ced3bd6e"
FLAGS = (
    "HIGHWAY_ASSET_CONTRACT_HOST_ONLY HIGHWAY_PALM_PACK_HOST_ONLY "
    "HIGHWAY_CITY_TERRAIN_HOST_ONLY HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY "
    "HIGHWAY_STOCK_TERRAIN_HOST_ONLY HIGHWAY_CITY_STAGE_HOST_ONLY "
    "HIGHWAY_CITY_CHASE_VIEW HIGHWAY_CITY_CHASE_HOST_ONLY"
)
NEW = [
    "app/CityMetalProofApp.swift", "app/CityMetalProofView.swift", "app/CityMetalProofState.swift",
    "proof/CityX31DeviceProofRunner.swift", "proof/CityX31PerspectiveProof.swift", "proof/CityX31ProofPolicy.swift",
    "fixture/CityX31DeviceFixture.swift",
]
RESOURCE = [("Assets.xcassets","folder.assetcatalog"),("Generated","folder")] + [
    ("GeneratedLibraries/" + name + ".metallib","archive.metal-library") for name in ("Terrain","Traffic","Street")
]

def digest(data):
    return hashlib.sha256(data).hexdigest()

def ident(key):
    return digest(("X31 device Metal proof/"+key).encode())[:24].upper()

def need(value, message):
    if not value:
        raise ValueError(message)

def path_rule(raw):
    p=PurePosixPath(raw)
    need(not p.is_absolute() and p.as_posix()==raw and all(
        part not in (".","..") and re.fullmatch(r"[A-Za-z0-9._-]+",part) for part in p.parts
    ), "unsafe manifest path "+raw)

def manifest():
    m=json.loads((HERE/"TargetInputs.json").read_text())
    need(set(m)=={"schema","baseCommit","baseTree","excludedQA","baseSwift","newSwift","resources"}
         and m["schema"]==1 and m["baseCommit"]==BASE_SHA and m["baseTree"]=="88faaf8dede27e13b230ab3d91099f5150956c21",
         "wrong source identity")
    need(m["excludedQA"]=="city-lab/frame/x30-composition-qualification/PerspectiveSceneChecks.swift",
         "unexpected excluded QA source")
    need(m["newSwift"]==NEW,"unexpected proof app membership")
    need(m["resources"]==[dict(path=p,type=t) for p,t in RESOURCE],"unexpected resource membership")
    # Use the exact reviewed X30 source list, not a recursive glob or an
    # environment-selected copy. Same 79 minus precisely one QA @main.
    need(not any(key.startswith("X30_") for key in os.environ), "X30 source override is forbidden")
    p=IOS/"city-lab/frame/x30-composition-qualification/verify-perspective-scene.py"
    s=importlib.util.spec_from_file_location("x31_exact_x30_sources",p)
    mod=importlib.util.module_from_spec(s)
    sys.dont_write_bytecode=True
    s.loader.exec_module(mod)
    originals=mod.sources(True)
    excluded=IOS/m["excludedQA"]
    need(len(originals)==79 and excluded in originals and "@main" in excluded.read_text(),"X30 list or QA owner drift")
    paths=[f.relative_to(IOS).as_posix() for f in originals if f!=excluded]
    need(len(paths)==78 and len(set(paths))==78,"X30 path cardinality")
    need([r["path"] for r in m["baseSwift"]]==paths,"X30 manifest/source membership mismatch")
    for record in m["baseSwift"]:
        raw=record["path"];path_rule(raw);f=IOS/raw
        need(set(record)=={"path","sha256"} and f.is_file() and not f.is_symlink() and f.resolve()==f,
             "missing/redirected base Swift "+raw)
        data=f.read_bytes()
        need(record["sha256"]==digest(data) and "@main" not in data.decode(),
             "base source identity or main mismatch "+raw)
    return m

def graph(m):
    objects={}
    def add(key,isa,**values):
        i=ident(key);need(i not in objects,"duplicate PBX object "+key)
        objects[i]=dict(isa=isa,**values)
        return i
    refs=[];sources=[];resources=[]
    def include(key,path,filetype,dest):
        ref=add("file/"+key,"PBXFileReference",lastKnownFileType=filetype,path=path,sourceTree="SOURCE_ROOT")
        refs.append(ref)
        dest.append(add("build/"+key,"PBXBuildFile",fileRef=ref))
    for record in m["baseSwift"]:
        raw=record["path"];path_rule(raw)
        include("base/"+raw,os.path.relpath(IOS/raw,HERE),"sourcecode.swift",sources)
    for raw in m["newSwift"]:
        path_rule(raw);include("new/"+raw,raw,"sourcecode.swift",sources)
    for raw,kind in RESOURCE:
        path_rule(raw);include("resource/"+raw,raw,kind,resources)
    product=add("product","PBXFileReference",explicitFileType="wrapper.application",includeInIndex=0,path=NAME+".app",sourceTree="BUILT_PRODUCTS_DIR")
    products=add("products","PBXGroup",children=[product],name="Products",sourceTree="<group>")
    main=add("mainGroup","PBXGroup",children=refs+[products],sourceTree="<group>")
    sp=add("sources","PBXSourcesBuildPhase",buildActionMask=2147483647,files=sources,runOnlyForDeploymentPostprocessing=0)
    fp=add("frameworks","PBXFrameworksBuildPhase",buildActionMask=2147483647,files=[],runOnlyForDeploymentPostprocessing=0)
    rp=add("resources","PBXResourcesBuildPhase",buildActionMask=2147483647,files=resources,runOnlyForDeploymentPostprocessing=0)
    config_common={
      "SDKROOT":"iphoneos","SUPPORTED_PLATFORMS":"iphoneos","ARCHS":"arm64","ONLY_ACTIVE_ARCH":"NO",
      "IPHONEOS_DEPLOYMENT_TARGET":"18.0","SWIFT_VERSION":"5.0","SWIFT_STRICT_CONCURRENCY":"minimal",
      "SWIFT_OPTIMIZATION_LEVEL":"-Onone","SWIFT_COMPILATION_MODE":"wholemodule",
      "SWIFT_ENABLE_BATCH_MODE":"NO","CLANG_ENABLE_MODULES":"YES","ENABLE_USER_SCRIPT_SANDBOXING":"YES",
      "CODE_SIGNING_ALLOWED":"NO","CODE_SIGNING_REQUIRED":"NO","CODE_SIGN_STYLE":"Manual",
      "CODE_SIGN_IDENTITY":"","DEVELOPMENT_TEAM":"","PROVISIONING_PROFILE_SPECIFIER":"",
      "SKIP_INSTALL":"YES","DEBUG_INFORMATION_FORMAT":"dwarf","ENABLE_TESTABILITY":"NO",
    }
    pc=add("project/Debug","XCBuildConfiguration",name="Debug",buildSettings=config_common)
    tc=add("target/Debug","XCBuildConfiguration",name="Debug",buildSettings={**config_common,
       "PRODUCT_BUNDLE_IDENTIFIER":BUNDLE,"PRODUCT_NAME":NAME,"INFOPLIST_FILE":"Info.plist",
       "TARGETED_DEVICE_FAMILY":"1","SUPPORTS_MACCATALYST":"NO","SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD":"NO",
       "SUPPORTS_XR_DESIGNED_FOR_IPHONE_IPAD":"NO","GENERATE_INFOPLIST_FILE":"NO",
       "ASSETCATALOG_COMPILER_APPICON_NAME":"AppIcon","MARKETING_VERSION":"0.1",
       "CURRENT_PROJECT_VERSION":"1","SWIFT_ACTIVE_COMPILATION_CONDITIONS":"$(inherited) "+FLAGS,
       "LD_RUNPATH_SEARCH_PATHS":"$(inherited) @executable_path/Frameworks",
    })
    plc=add("projectConfigs","XCConfigurationList",buildConfigurations=[pc],defaultConfigurationIsVisible=0,defaultConfigurationName="Debug")
    tlc=add("targetConfigs","XCConfigurationList",buildConfigurations=[tc],defaultConfigurationIsVisible=0,defaultConfigurationName="Debug")
    target=add("target","PBXNativeTarget",buildConfigurationList=tlc,buildPhases=[sp,fp,rp],buildRules=[],dependencies=[],
               name=NAME,productName=NAME,productReference=product,productType="com.apple.product-type.application")
    root=add("project","PBXProject",attributes={"LastSwiftUpdateCheck":"1600","LastUpgradeCheck":"1600"},
       buildConfigurationList=plc,compatibilityVersion="Xcode 14.0",developmentRegion="en",hasScannedForEncodings=0,
       knownRegions=["en","Base"],mainGroup=main,productRefGroup=products,projectDirPath="",projectRoot="",targets=[target])
    return dict(archiveVersion=1,classes={},objectVersion=56,objects=objects,rootObject=root)

def encode(v,depth=0):
    if isinstance(v,int):return str(v)
    if isinstance(v,str):return json.dumps(v)
    if isinstance(v,list):return "("+", ".join(encode(x) for x in v)+")"
    if isinstance(v,dict):
        return "{\n"+"".join("\t"*(depth+1)+encode(k)+" = "+encode(a,depth+1)+";\n" for k,a in v.items())+"\t"*depth+"}"
    raise TypeError(v)

def serialize(g):
    return "// !$*UTF8*$!\n"+encode(g)+"\n"

def scheme():
    ref=f'<BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{ident("target")}" BuildableName="{NAME}.app" BlueprintName="{NAME}" ReferencedContainer="container:{NAME}.xcodeproj"/>'
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="1600" version="1.7">
  <BuildAction parallelizeBuildables="NO" buildImplicitDependencies="NO">
    <BuildActionEntries>
      <BuildActionEntry buildForTesting="NO" buildForRunning="YES" buildForProfiling="NO" buildForArchiving="NO" buildForAnalyzing="YES">
        {ref}
      </BuildActionEntry>
    </BuildActionEntries>
  </BuildAction>
  <LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES" debugServiceExtension="internal" allowLocationSimulation="NO">
    <BuildableProductRunnable runnableDebuggingMode="0">
      {ref}
    </BuildableProductRunnable>
  </LaunchAction>
  <AnalyzeAction buildConfiguration="Debug"/>
</Scheme>
"""

def openstep_normalized(o):
    # Old-style plist primitive scalars are represented as strings by both
    # Foundation plutil and Xcode; compare the independent parser's graph.
    if isinstance(o,int):return str(o)
    if isinstance(o,list):return [openstep_normalized(x) for x in o]
    if isinstance(o,dict):return {k:openstep_normalized(v) for k,v in o.items()}
    return o

def validate_graph(p,g):
    plutil=os.environ.get("PLUTIL","plutil")
    subprocess.run([plutil,"-lint",str(p)],check=True,stdout=subprocess.DEVNULL)
    parsed=json.loads(subprocess.check_output([plutil,"-convert","json","-o","-",str(p)]))
    need(parsed==openstep_normalized(g),"independent OpenStep parser did not reproduce exact target graph")

def validate_assets():
    p=HERE/"Assets.xcassets"
    need(set(x.relative_to(p).as_posix() for x in p.rglob("*") if x.is_file())==
         {"Contents.json","AppIcon.appiconset/Contents.json","AppIcon.appiconset/AppIcon.png"},"wrong icon catalog membership")
    c=json.loads((p/"AppIcon.appiconset/Contents.json").read_text())
    need(c=={"images":[{"filename":"AppIcon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],
            "info":{"author":"xcode","version":1}},"wrong universal icon declaration")
    b=(p/"AppIcon.appiconset/AppIcon.png").read_bytes()
    need(digest(b)==ICON_SHA and b[:16]==b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR","wrong icon identity")
    w,h,depth,color,compress,filtr,interlace=struct.unpack(">IIBBBBB",b[16:29])
    need((w,h,depth,color,compress,filtr,interlace)==(1024,1024,8,2,0,0,0),"icon is not opaque RGB 1024")

def validate_info():
    d=plistlib.loads((HERE/"Info.plist").read_bytes())
    expected={"CFBundleDisplayName":"City Metal Proof","CFBundleExecutable":"$(EXECUTABLE_NAME)",
       "CFBundleIdentifier":"$(PRODUCT_BUNDLE_IDENTIFIER)","CFBundleInfoDictionaryVersion":"6.0",
       "CFBundleName":"$(PRODUCT_NAME)","CFBundlePackageType":"APPL","CFBundleShortVersionString":"0.1",
       "CFBundleVersion":"1","LSRequiresIPhoneOS":True,"UILaunchScreen":{},
       "UIApplicationSceneManifest":{"UIApplicationSupportsMultipleScenes":False},
       "UIRequiredDeviceCapabilities":["arm64","metal"],
       "UISupportedInterfaceOrientations":["UIInterfaceOrientationPortrait","UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"]}
    need(d==expected,"unexpected proof Info.plist")

def verify_sources(m):
    # Only the single app main may be present; unrelated QA @main files
    # cannot enter the explicit PBX source list.
    for path in m["newSwift"]:
        f=HERE/path
        need(f.is_file() and not f.is_symlink() and f.resolve()==f,"missing/redirected composed proof source "+path)
        need(bool(re.search(r"(?m)^\s*@main\b",f.read_text()))==(path=="app/CityMetalProofApp.swift"),"proof @main ownership mismatch "+path)

def verify_staged():
    # The fixture owner's verifier owns content/hash/schema. Here check
    # resource copy boundaries, before Xcode; no accidental second fixture
    # tree or extra library sources can be selected by the PBX.
    generated=HERE/"Generated"
    need(generated.is_dir() and not generated.is_symlink(),"missing real Generated fixture")
    nodes=list(generated.rglob("*"))
    need(all(not p.is_symlink() and (p.is_file() or p.is_dir()) for p in nodes)
         and sum(p.is_file() for p in nodes)==32,"wrong fixture leaf inventory")
    libs=HERE/"GeneratedLibraries"
    need(libs.is_dir() and not libs.is_symlink() and {p.name for p in libs.iterdir()}==
         {"Terrain.metallib","Traffic.metallib","Street.metallib"},"wrong separate metallib folder")
    for p in libs.iterdir():
        need(p.is_file() and not p.is_symlink() and p.stat().st_size>4,"missing Metal library "+p.name)
        with p.open("rb") as f:
            need(f.read(4)==b"MTLB","missing Metal library header "+p.name)
    subprocess.run([sys.executable,str(HERE/"fixture/stage_device_fixture.py"),"verify",str(generated)],check=True)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write",action="store_true")
    parser.add_argument("--verify-sources",action="store_true")
    parser.add_argument("--verify-staged",action="store_true")
    args=parser.parse_args()
    m=manifest();g=graph(m)
    expected=serialize(g);expected_scheme=scheme()
    if args.write:
        SCHEME.parent.mkdir(parents=True,exist_ok=True)
        PBX.write_text(expected);SCHEME.write_text(expected_scheme)
    need(PBX.read_text()==expected and SCHEME.read_text()==expected_scheme,"project differs from exact reviewed graph")
    validate_graph(PBX,g)
    s=ET.fromstring(SCHEME.read_bytes())
    need(s.tag=="Scheme" and all(x.attrib.get("BlueprintIdentifier")==ident("target") for x in s.iter("BuildableReference")),
         "unrelated scheme target")
    validate_info();validate_assets()
    if args.verify_sources or args.verify_staged:verify_sources(m)
    if args.verify_staged:verify_staged()
    print("X31_DEVICE_PROJECT_OK target="+ident("target")+" baseSwift=78 addedSwift="+str(len(NEW))+" resources=5 configuration=Debug")

if __name__=="__main__":
    main()
