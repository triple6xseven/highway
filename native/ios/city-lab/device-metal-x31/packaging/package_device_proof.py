#!/usr/bin/env python3
"""Package the actual separate unsigned X31 iPhoneOS Debug device proof.
No signing, added executable or release; exact compiled product and resources only.
"""
import argparse, hashlib, json, os, plistlib, re, stat, struct, sys, zipfile, zlib
from pathlib import Path
ROOT="Payload/HighwayCityMetalProof.app"
EXE="HighwayCityMetalProof"
BUNDLE="io.github.triple6xseven.highway.city-metal-proof"
NAME="Highway-City-Metal-Proof-X31-Debug-unsigned.ipa"
FIXTURE_SHA="f84440e70c689cfe6663e40ac87b90209ec6845b8ba862dee63e529dc3279405"
FIXTURE_ARCHIVE_SHA="e322cd058eba99da77efa2544ba5ca86b6b200b4bc2af0525072359c23895725"
X30_SOURCE="5d41369275626990abbf399d1ba007d9dbe117d7"
X30_TREE="88faaf8dede27e13b230ab3d91099f5150956c21"
LIC={"LICENSE":"967eb2e5226159fb57966f5854ba55d710e80a234cadc965f29d8c2964af2be9","V8-LICENSE.txt":"78525c0d6f30a84a8f349cf11bdd11c9c0bd9df87c7cbfa1cf51b3dd1af1ad5b"}
LIBS=("Terrain.metallib","Traffic.metallib","Street.metallib")
ICONS={"AppIcon60x60@2x.png":120,"AppIcon60x60@3x.png":180,"AppIcon60x60@2x~iphone.png":120,"AppIcon60x60@3x~iphone.png":180,"AppIcon76x76@2x~ipad.png":152,"AppIcon83.5x83.5@2x~ipad.png":167}
def need(ok, message):
    if not ok: raise ValueError(message)
def sha(data): return hashlib.sha256(data).hexdigest()
def posix_version(v): return tuple(int(x) for x in v.split(".")) + (0,)*(3-len(v.split(".")))
def version_word(v): return (v>>16, (v>>8)&255, v&255)
def absent(p): return not p.exists() and not p.is_symlink()
def inventory(root):
    need(root.is_dir() and not root.is_symlink(), "Wrong bundle root")
    files, dirs, seen = {}, set(), set()
    for p in sorted(root.rglob("*")):
        rel = p.relative_to(root).as_posix()
        need(all(re.fullmatch(r"[A-Za-z0-9_.@~-]+", x) and x not in (".","..") for x in rel.split("/")), "Unsafe bundle path: "+rel)
        need(rel.casefold() not in seen, "Duplicate case-folded path: "+rel); seen.add(rel.casefold())
        mode=p.lstat().st_mode
        if stat.S_ISDIR(mode): dirs.add(rel); continue
        need(stat.S_ISREG(mode), "Unexpected symlink or special file: "+rel)
        data=p.read_bytes()
        need(data, "Empty bundle leaf: "+rel)
        files[rel]={"bytes":len(data),"sha256":sha(data)}
    parents={str(Path(f).parent.as_posix()) for f in files if "/" in f}
    wanted={q.as_posix() for d in parents for q in (Path(d),*Path(d).parents) if q.as_posix()!="."}
    need(dirs==wanted,"Unexpected empty or missing bundle directories")
    return files
def validate_macho(data, sdk):
    need(len(data)>=32,"Truncated Mach-O")
    magic,cpu,subtype,kind,ncmds,sizeofcmds,flags,reserved=struct.unpack_from("<8I",data)
    need((magic,cpu,subtype&0xffffff,kind)==(0xfeedfacf,0x0100000c,0,2),"Not thin little-endian ARM64 iPhoneOS executable")
    end=32+sizeofcmds
    need(0<ncmds<=1024 and end<=len(data),"Invalid Mach-O command extent")
    cursor=32; versions=[]
    for _ in range(ncmds):
        need(cursor+8<=end,"Truncated Mach-O command")
        cmd,size=struct.unpack_from("<2I",data,cursor)
        need(size>=8 and size%8==0 and cursor+size<=end,"Malformed Mach-O command")
        need(cmd!=0x1d,"Embedded Mach-O signature")
        if cmd==0x32:
            need(size>=24,"Truncated build version")
            platform,minos,built_sdk,ntools=struct.unpack_from("<4I",data,cursor+8)
            need(size==24+8*ntools,"Malformed build version")
            versions.append((platform,version_word(minos),version_word(built_sdk)))
        if cmd==0x2c:
            need(size==24 and struct.unpack_from("<I",data,cursor+16)[0]==0,"Encrypted or malformed executable")
        cursor+=size
    need(cursor==end and versions==[(2,(18,0,0),posix_version(sdk))],"Not exact device platform/minimum OS/SDK Mach-O")
def validate_vtool(raw,sdk):
    rows={key:re.findall(r"^\s*"+key+r"\s+(\S+)\s*$",raw,re.M) for key in ("platform","minos","sdk")}
    need(len(rows["platform"])==len(rows["minos"])==len(rows["sdk"])==1 and rows["platform"][0].upper()=="IOS"
         and posix_version(rows["minos"][0])==(18,0,0) and posix_version(rows["sdk"][0])==posix_version(sdk),"Wrong actual vtool device build version")
def validate_icon_png(data, pixels):
    # Validate the PNG chunk envelope, CRCs, mandatory header and
    # exact dimensions; tolerate the canonical Apple CgBI prefix
    # produced by actool without treating it as another image.
    need(data.startswith(b"\x89PNG\r\n\x1a\n"),"Invalid generated icon PNG")
    i=8; header=False; idat=False; ended=False
    while i+12<=len(data):
        size,typ=struct.unpack_from(">I4s",data,i)
        end=i+12+size
        need(end<=len(data),"Truncated generated icon PNG")
        chunk=data[i+8:i+8+size]
        need(zlib.crc32(typ+chunk)==struct.unpack_from(">I",data,i+8+size)[0],"Invalid generated PNG CRC")
        if i==8 and typ==b"CgBI":
            need(size==4,"Wrong CgBI icon prefix")
        elif not header:
            need(typ==b"IHDR" and size==13,"Missing generated icon IHDR")
            width,height,depth,color,compression,filtering,interlace=struct.unpack(">IIBBBBB",chunk)
            need(width==height==pixels and (color,depth) in
                 {(0,1),(0,2),(0,4),(0,8),(0,16),(2,8),(2,16),(3,1),(3,2),(3,4),(3,8),(4,8),(4,16),(6,8),(6,16)}
                 and compression==filtering==0 and interlace in (0,1),"Wrong generated icon pixel dimensions or format")
            header=True
        elif typ==b"IDAT":
            idat=idat or bool(size)
        elif typ==b"IEND":
            need(size==0 and idat and end==len(data),"Incomplete generated icon PNG")
            ended=True; break
        else:
            need(typ not in (b"IHDR",b"CgBI"),"Duplicate generated icon header")
        i=end
    need(header and ended,"Incomplete generated icon PNG")
def expected_zip(files):
    tree={"Payload/":None,ROOT+"/":None}
    for rel,leaf in files.items():
        for parent in Path(rel).parents:
            if parent.as_posix()!=".": tree[ROOT+"/"+parent.as_posix()+"/"]=None
        tree[ROOT+"/"+rel]=leaf
    return tree
def zip_mode(name,leaf): return ((stat.S_IFDIR|0o755) if leaf is None else stat.S_IFREG|(0o755 if name==ROOT+"/"+EXE else 0o644))
def write_zip(path,staged,files):
    tree=expected_zip(files)
    with zipfile.ZipFile(path,"x",compression=zipfile.ZIP_DEFLATED,compresslevel=9,allowZip64=False) as z:
        for name,leaf in sorted(tree.items()):
            info=zipfile.ZipInfo(name,date_time=(1980,1,1,0,0,0));info.create_system=3
            info.external_attr=(zip_mode(name,leaf)<<16)|(0x10 if leaf is None else 0)
            data=b"" if leaf is None else (staged/name.removeprefix(ROOT+"/")).read_bytes()
            need(leaf is None or {"bytes":len(data),"sha256":sha(data)}==leaf,"Staged leaf changed while packaging")
            z.writestr(info,data,compress_type=zipfile.ZIP_STORED if leaf is None else zipfile.ZIP_DEFLATED,compresslevel=9)
def verify_zip(path,files):
    tree=expected_zip(files)
    with zipfile.ZipFile(path) as z:
        need(z.namelist()==sorted(tree) and z.testzip() is None and not z.comment,"Wrong deterministic IPA membership/order/CRC")
        for info in z.infolist():
            leaf=tree[info.filename];data=z.read(info)
            need(info.date_time==(1980,1,1,0,0,0) and info.create_system==3 and info.external_attr>>16==zip_mode(info.filename,leaf)
                 and info.is_dir()==(leaf is None) and not info.extra and not info.comment and not info.flag_bits&1,"Wrong IPA metadata")
            need((not data and leaf is None) or (leaf is not None and {"bytes":len(data),"sha256":sha(data)}==leaf),"IPA leaf digest mismatch")

def fixture_members(generated):
    p=generated/"fixture-manifest.json"; need(p.is_file(),"Missing exact fixture receipt")
    raw=p.read_bytes();need(len(raw)==6032 and sha(raw)==FIXTURE_SHA,"Wrong exact X30 fixture receipt")
    m=json.loads(raw);need(m["kind"]=="original-source-isolated-offscreen-qualification-input" and m["source"]==X30_SOURCE and m["tree"]==X30_TREE,"Wrong X30 source fixture")
    leaves=m["files"];need(len(leaves)==31 and sum(x["bytes"] for x in leaves.values())==11271174,"Wrong original fixture leaves")
    expected={**leaves,"fixture-manifest.json":{"bytes":len(raw),"sha256":sha(raw)}}
    need(inventory(generated)==expected,"Wrong generated source fixture inventory")
    return {"Generated/"+k:v for k,v in expected.items()}
def icon_metadata(info,files,root):
    group=info["CFBundleIcons"]
    need(isinstance(group,dict) and set(group)<={"CFBundlePrimaryIcon","CFBundleAlternateIcons"} and group.get("CFBundleAlternateIcons",{})=={},"Unexpected primary icon group")
    primary=group["CFBundlePrimaryIcon"]
    need(primary.get("CFBundleIconName")=="AppIcon" and primary.get("CFBundleIconFiles")==["AppIcon60x60"],"Wrong primary canonical icon metadata")
    if "CFBundleIcons~ipad" in info:
        group=info["CFBundleIcons~ipad"]
        need(isinstance(group,dict) and set(group)<={"CFBundlePrimaryIcon","CFBundleAlternateIcons"} and group.get("CFBundleAlternateIcons",{})=={},"Unexpected iPad icon group")
        p=group["CFBundlePrimaryIcon"];need(set(p)<={"CFBundleIconFiles","CFBundleIconName","UIPrerenderedIcon"} and p.get("CFBundleIconName","AppIcon")=="AppIcon","Unexpected iPad primary icon metadata")
        names=p["CFBundleIconFiles"];need(isinstance(names,list) and names and len(names)==len(set(names)) and set(names)<={"AppIcon","AppIcon60x60","AppIcon76x76","AppIcon83.5x83.5"},"Unknown iPad icon metadata")
    actual=set(files)&set(ICONS)
    need(any(n.startswith("AppIcon60x60") for n in actual),"Compiled iPhone icon PNG missing")
    for name in actual:validate_icon_png((root/name).read_bytes(),ICONS[name])
    return actual

def validate_app(root,generated,libraries,sdk,sdk_build):
    need(root.name=="HighwayCityMetalProof.app","Wrong app product")
    files=inventory(root);info=plistlib.loads((root/"Info.plist").read_bytes())
    expected={"CFBundleIdentifier":BUNDLE,"CFBundleExecutable":EXE,"CFBundleDisplayName":"City Metal Proof","CFBundlePackageType":"APPL","CFBundleShortVersionString":"0.1","CFBundleVersion":"1","MinimumOSVersion":"18.0","CFBundleSupportedPlatforms":["iPhoneOS"],"UIDeviceFamily":[1],"DTPlatformName":"iphoneos","DTSDKName":"iphoneos"+sdk,"DTSDKBuild":sdk_build,"DTXcodeBuild":"17F113"}
    for key,want in expected.items():need(info.get(key)==want,"Wrong actual product metadata "+key)
    orientation=info.get("UISupportedInterfaceOrientations")
    need(isinstance(orientation,list) and len(orientation)==len(set(orientation)) and set(orientation)=={"UIInterfaceOrientationPortrait","UIInterfaceOrientationLandscapeLeft","UIInterfaceOrientationLandscapeRight"},"Wrong proof orientation policy")
    need(info.get("UIRequiresFullScreen",True) is True,"Unexpected multitasking policy")
    icons=icon_metadata(info,files,root)
    fixtures=fixture_members(generated)
    lib_rows=inventory(libraries);need(set(lib_rows)==set(LIBS),"Unexpected compiled Metal library set")
    for lib in LIBS:need((libraries/lib).read_bytes().startswith(b"MTLB") and lib_rows[lib]["bytes"]>64,"Not actual compiled Metal library "+lib)
    mandatory={EXE,"Info.plist","Assets.car",*fixtures,*LIBS}
    allowed=mandatory|icons|{"PkgInfo"};need(mandatory<=set(files) and set(files)<=allowed,"Unexpected bundle leaves: "+str(sorted(set(files)^mandatory)))
    if "PkgInfo" in files:need((root/"PkgInfo").read_bytes()==b"APPL????","Wrong PkgInfo")
    need(files["Assets.car"]["bytes"]>64 and os.access(root/EXE,os.X_OK),"Invalid compiled asset catalog or executable mode")
    validate_macho((root/EXE).read_bytes(),sdk)
    for name,row in {**fixtures,**lib_rows}.items():need(files[name]==row,"Wrong exact packaged input "+name)
    for name,digest in LIC.items():need(files["Generated/CityComposedVisualAssetsV1/"+name]["sha256"]==digest,"Wrong exact repository notice "+name)
    return files,lib_rows

def package(app,generated,libraries,output,vtool,sdk,sdk_build):
    validate_vtool(vtool.read_text(),sdk)
    files,library_rows=validate_app(app,generated,libraries,sdk,sdk_build)
    need(absent(output),"Refusing stale output");output.mkdir()
    ipa=output/NAME;write_zip(ipa,app,files);verify_zip(ipa,files)
    need(inventory(app)==files,"Actual product changed while producing IPA")
    for n,d in LIC.items():
        raw=(generated/"CityComposedVisualAssetsV1"/n).read_bytes();need(sha(raw)==d,"Wrong sidecar notice");(output/n).write_bytes(raw)
    record={"schema":1,"kind":"unsigned-x31-iphoneos-debug-offscreen-metal-proof","bundleIdentifier":BUNDLE,"app":"HighwayCityMetalProof.app","version":"0.1","build":"1","platform":"iPhoneOS","architecture":"arm64","minOS":"18.0","configuration":"Debug","SwiftOptimizationLevel":"-Onone","debugDylibEnabled":False,"signed":False,"provisioned":False,"archived":False,"runtimeTested":False,"physicalDeviceTested":False,"gpuRuntimeTested":False,"suitableForPerformanceMeasurement":False,"qualifiedPracticeRelease":False,"fullCityGameplay":False,"xcode":"26.6","xcodeBuild":"17F113","sdkVersion":sdk,"sdkBuild":sdk_build,"x30Source":X30_SOURCE,"x30Tree":X30_TREE,"fixtureArchiveSHA256":FIXTURE_ARCHIVE_SHA,"fixtureManifestSHA256":FIXTURE_SHA,"repository":os.environ["GITHUB_REPOSITORY"],"reviewedSource":os.environ["REVIEWED_SOURCE"],"reviewedTree":os.environ["REVIEWED_TREE"],"nativeTree":os.environ["NATIVE_TREE"],"workflowRevision":os.environ["GITHUB_SHA"],"workflowTree":os.environ["WORKFLOW_TREE"],"runId":os.environ["GITHUB_RUN_ID"],"runAttempt":os.environ["GITHUB_RUN_ATTEMPT"],"metalLibraries":library_rows,"payloadFiles":files,"ipa":{"name":NAME,"bytes":ipa.stat().st_size,"sha256":sha(ipa.read_bytes())},"delivery":"Separate unsigned Debug iPhone Metal Proof. Sign locally, run explicitly on physical device. No actual device execution or FPS or gameplay verified by this packaging."}
    (output/"manifest.json").write_text(json.dumps(record,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    paths=sorted(output.iterdir());need({p.name for p in paths}=={NAME,"manifest.json",*LIC},"Unexpected artifact leaves")
    (output/"SHA256.txt").write_text("".join(sha(p.read_bytes())+"  "+p.name+"\n" for p in paths),encoding="ascii")
    print("X31_UNSIGNED_PHYSICAL_PROOF_IPA_VERIFIED",record["ipa"])

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("app",type=Path);p.add_argument("generated",type=Path);p.add_argument("libraries",type=Path);p.add_argument("output",type=Path);p.add_argument("vtool",type=Path);p.add_argument("sdk");p.add_argument("sdk_build");a=p.parse_args();package(a.app,a.generated,a.libraries,a.output,a.vtool,a.sdk,a.sdk_build)
if __name__=="__main__":main()
