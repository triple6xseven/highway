#!/usr/bin/env python3
"""Check an explicit Ashley source wave against actual, byte-verified X44.
Never copy the owner's files back, open a Stage, write a save, or build an IPA.
"""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path, PurePosixPath

HERE=Path(__file__).resolve().parent
ASHLEY=HERE.parents[4]
X44="c2400efa5cdf94075fe21b2c36635b503bda8bf2"
COMBINED="6ac9be53388984e113130708e1f1633350245c92c011eba43b79ec4feef9ef55"
BASE="9014d8f2ed876ba5171442bc3fe9c66d78aec22caa7c59dc407f4fa7056a39a2"
CFG="native/ios/city-lab/world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift"
CFG_SHA="9f2237217f19ee689afb3f3e5baf58f2b8b935ded4122370e99d78abe9598a7d"
BRIDGE="native/ios/appearance/integration/x39/NativeGarageMechanicalBridgeX44.swift"
HOST="native/ios/appearance/integration/ZxcNativeGarageHost.swift"
REPLACEMENTS=(HOST,
    "native/ios/appearance/tuning/NativeGarageTuningEditSession.swift",
    "native/ios/appearance/tuning/ui/NativeGarageTuningBoardController.swift")
ROOT="native/ios/appearance/"
ALLOWED=("catalog/", "nitro/", "vinyl/", "tuning/shelf/", "integration/extensions/", "pipeline/fleet/")

def need(ok,message):
    if not ok: raise ValueError(message)

def sha(b): return hashlib.sha256(b).hexdigest()
def canonical(value): return (json.dumps(value,sort_keys=True,separators=(",",":"))+"\n").encode()
def git(repo,*args): return subprocess.check_output(["git","-C",str(repo),*args])
def load(p): return json.loads(p.read_bytes())
def read_regular(root,rel):
    path=PurePosixPath(rel)
    need(not path.is_absolute() and rel==str(path) and ".." not in path.parts,"unsafe relative source")
    p=root
    for part in path.parts:
        p=p/part
        need(not p.is_symlink(),"symlink in source path")
    need(p.is_file(),"missing source "+rel)
    return p.read_bytes()

def graph_files(folder,rows):
    names=[r["name"] for r in rows]
    need(not folder.is_symlink() and folder.is_dir() and len(names)==len(set(names)) and
         set(names)==set(os.listdir(folder)),"graph directory or inventory drift")
    for row in rows:
        n=row["name"]
        need(re.fullmatch(r"[a-zA-Z0-9._-]+\.swift",n),"unsafe graph leaf")
        b=read_regular(folder,n)
        need(len(b)==row["bytes"] and sha(b)==row["sha256"],"owner drift "+n)
    return {n:folder/n for n in names}

def source_plan(repo, paths, existing):
    need(type(paths) is list and all(type(p) is str for p in paths),"expected JSON list of paths")
    need(len(paths)<=160 and len(set(paths))==len(paths),"unbounded or duplicate wave path")
    names={Path(p).name for p in paths}
    need(len(paths)==len(names),"duplicate basename in wave")
    for rel in paths:
        name=Path(rel).name
        need(rel.startswith(ROOT),"paths are repository-relative under native/ios/appearance")
        rest=rel[len(ROOT):]
        need(rel in REPLACEMENTS or any(rest.startswith(s) for s in ALLOWED),"source outside this wave: "+rel)
        need(re.fullmatch(r"[A-Za-z0-9._-]+\.swift",name) is not None and
             not {"test","tests","fixtures","tools"}.intersection({v.lower() for v in PurePosixPath(rel).parts}),
             "non-production source: "+rel)
        b=read_regular(repo,rel)
        need(not re.search(rb"(?<![A-Za-z0-9_])@(?:main|UIApplicationMain)\b",b),"new application entry not allowed")
        need((name in existing)==(rel in REPLACEMENTS),"unexpected competing source owner "+name)
    return sorted(paths)

def qualify(x,combined,repo,paths,sdk,report=None):
    need(git(x,"rev-parse","HEAD").decode().strip()==X44,"unexpected X44 revision")
    # Read a pinned object, not executable code from either source receipt.
    cfg=read_regular(x,CFG)
    need(sha(cfg)==CFG_SHA,"mechanical configuration owner drift")
    m=load(combined/"CombinedGraph.v1.json")
    need(sha(canonical(m))==COMBINED,"wrong combined receipt/flags")
    base=json.loads(git(x,"show",X44+":native/ios/city-lab/app/x41-product-graph/ExpectedGraph.v1.json"))
    need(sha(canonical(base))==BASE,"wrong baseline receipt")
    graph_files(combined/"baseline",base["baseline"]["files"])
    candidate=graph_files(combined/"candidate",m["candidate"])
    need(len(candidate)==192 and len(base["baseline"]["files"])==152,"wrong graph shape")
    paths=source_plan(repo,paths,candidate)
    sources={**candidate}
    changes={}
    for rel in [*paths, BRIDGE]:
        b=read_regular(repo,rel)
        if rel==BRIDGE: need(Path(rel).name not in sources,"bridge already owned")
        p=repo/rel; sources[p.name]=p
        changes[p.name]=sha(b)
    need(Path(CFG).name not in sources,"configuration already owned")
    sources[Path(CFG).name]=x/CFG;changes[Path(CFG).name]=CFG_SHA
    flags=m["default_flags"];diagnostic=m["diagnostic_flags"]
    # Preserve the closed ordered flag sets. Both candidate paths are
    # materially different; neither is an enable flag invented by Ashley.
    expected={row["name"]:row["sha256"] for row in m["candidate"]}
    expected.update(changes)
    with tempfile.TemporaryDirectory(prefix="ashley-x44-verify-") as work:
        # Agents can update their own worktrees while CI runs. Both compiler
        # invocations must read exactly the same bytes from private snapshots.
        snapshot=Path(work)/"candidate";snapshot.mkdir()
        inputs=[]
        for n,p in sources.items():
            b=read_regular(p.parent,n)
            need(sha(b)==expected[n],"owner changed before compiler snapshot: "+n)
            f=snapshot/n;f.write_bytes(b);inputs.append(str(f))
        if sdk:
            sdkpath=subprocess.check_output(["xcrun","--sdk","iphoneos","--show-sdk-path"],text=True).strip()
            version=subprocess.check_output(["xcrun","--sdk","iphoneos","--show-sdk-version"],text=True).strip()
            name=subprocess.check_output(["xcodebuild","-version"],text=True).strip().replace("\n"," / ")
            cmd=["xcrun","--sdk","iphoneos","swiftc","-target","arm64-apple-ios16.0","-sdk",sdkpath,
                 "-module-cache-path",str(Path(work)/"modules"),"-parse-as-library","-typecheck","-swift-version","5"]
        else:
            version=None;name=None
            cmd=[os.environ.get("SWIFTC","swiftc"),"-frontend","-parse","-swift-version","5"]
        for defs in (flags, diagnostic):
            subprocess.run([*cmd,*[w for f in defs for w in ("-D",f)],*inputs],check=True)
    data=dict(owner=X44,baseCombined=COMBINED,ashleyCheckoutHead=git(repo,"rev-parse","HEAD").decode().strip(),inputs=len(sources),
              # Explicit SHA per participating Ashley file; can preflight an
              # uncommitted worktree without representing it as the old HEAD.
              waveSHA=sha(canonical(changes)),changedOrAdded=changes,defaultFlags=flags,diagnosticFlags=diagnostic,
              appleSDK=version,xcode=name,lexicalOnly=not sdk,runtime=False,physicalDevice=False)
    if report:
        with report.open("x") as fp: json.dump(data,fp,sort_keys=True,indent=2);fp.write("\n")
    print("ASHLEY_X44_WAVE_PASS",json.dumps(data,sort_keys=True,separators=(",",":")))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("x44",type=Path);p.add_argument("combined",type=Path)
    p.add_argument("--sources",type=Path,help="explicit JSON array; no discovery, tests or shared owner files")
    p.add_argument("--apple-sdk",action="store_true");p.add_argument("--report",type=Path);p.add_argument("--ashley",type=Path,default=ASHLEY)
    a=p.parse_args()
    qualify(a.x44.resolve(),a.combined.resolve(),a.ashley.resolve(),load(a.sources) if a.sources else [],a.apple_sdk,a.report)
