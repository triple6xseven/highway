#!/usr/bin/env python3
"""Stage and verify the exact original resources for one native preview app."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import stat
import subprocess
import tarfile
import tempfile

HERE=Path(__file__).resolve().parent
RECEIPT=HERE/"AdvancedPreviewResourceManifest.json"
RECEIPT_SHA256="6b80c39e2943c066cb4b2e04b6d36966b56d5577a3ed2eb6fbfb0d66f1ddd636"
RECEIPT_BYTES=15386
ARCHIVE_BYTES=3351189
ARCHIVE_SHA256="bcef73c573bd56b6b8b69de6bfb90e022d4546967cfebc59a376ade46ad40ac8"
ROOT="GeneratedPreviewAssets"
GROUPS=("CityComposedVisualAssetsV1","CityPracticeAdvancedAssetsV1","CityAdvancedSkyX33","CityAdvancedChaseObstacles.json","ZxcAppearanceStockV1")


def need(ok, what):
    if not ok: raise ValueError(what)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def regular(path, count):
    need(0<count<=4_194_304, "wrong file budget")
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK)
    with os.fdopen(fd,"rb") as f:
        m=os.fstat(f.fileno())
        need(stat.S_ISREG(m.st_mode) and m.st_size==count,"wrong regular file "+str(path))
        data=f.read(count+1)
        need(len(data)==count,"wrong file size "+str(path))
        return data


def receipt():
    raw=regular(RECEIPT,RECEIPT_BYTES)
    need(digest(raw)==RECEIPT_SHA256,"wrong exact preview source receipt")
    d=json.loads(raw)
    need(d["kind"]=="isolated-native-city-advanced-preview-resource-prerequisite" and
         d["sourceRevision"]=="9c9b6057e748332cb172de3b7a96a4158debb9c6" and
         d["sourceTree"]=="b6ee798ba74c022ec92094864d083bbe56fb7cd1" and
         d["appearance"]["revision"]=="a" and d["physicalTiles"]==[169,170,171,187,188,189] and
         d["visualTerrainPatches"]==1296 and d["activation"] is False,"wrong preview scope")
    rows={r["path"]:r for r in d["files"]}
    need(len(rows)==len(d["files"])==59 and sum(r["bytes"] for r in rows.values())==d["payloadBytes"]==18320864,
         "wrong exact preview resource budget")
    for p,r in rows.items():
        parts=p.split("/")
        need(all(c and c not in (".","..") for c in parts) and len(parts)<=5 and
             parts[0] in GROUPS and parts[0]==r["group"],"unsafe preview resource path")
    return raw,rows


def exact(data,row,path):
    need(len(data)==row["bytes"] and digest(data)==row["sha256"],"wrong resource bytes: "+path)
    return data


def check_folder(root,rows):
    root=Path(root)
    need(stat.S_ISDIR(root.lstat().st_mode),"wrong regular folder: "+str(root))
    dirs={str(d) for n in rows for d in Path(n).parents if str(d)!="."}
    seen=set()
    for path in root.rglob("*"):
        rel=path.relative_to(root).as_posix()
        mode=path.lstat().st_mode
        if stat.S_ISDIR(mode):
            need(rel in dirs,"unexpected directory: "+rel)
        else:
            need(stat.S_ISREG(mode) and rel in rows,"unexpected resource: "+rel)
            row=rows[rel];exact(regular(path,row["bytes"]),row,rel)
        seen.add(rel)
    need(seen==set(rows)|dirs,"missing resource folder/file in "+str(root))


def group_rows(rows,group):
    return {p[len(group)+1:]:r for p,r in rows.items() if p.startswith(group+"/")}


def check_catalog(folder,rows):
    # The current actual Ashley runtime owner validates every listed artifact.
    # Prove this staged root provides the same complete single revision and
    # not a catalog stripped down just because the default kit is stock.
    cat=rows["catalog.json"]
    data=exact(regular(folder/"catalog.json",cat["bytes"]),cat,"catalog.json")
    catalog=json.loads(data)
    assets=catalog["artifacts"]
    need(len(assets)==25 and len(catalog["assets"])==25,"wrong catalog inventory")
    bypath={a["packagePath"]:a for a in assets}
    need(len(bypath)==25 and set(bypath)==set(rows)-{"catalog.json"},"catalog resource layout mismatch")
    for path,a in bypath.items():
        r=rows[path]
        need((a["bytes"],a["sha256"])==(r["bytes"],r["sha256"]),"catalog resource identity mismatch "+path)
    need(len([a for a in assets if a["format"]=="native-mesh-v1"])==22,"missing authentic accessory packs")
    need({a["id"] for a in assets if a["format"]!="native-mesh-v1"}==
         {"zxc.base","zxc.materials","islands.blender-glb"},"foreign seed catalog assets")


def check_sky_source(sky,rows):
    # Both the original producer's full output and the committed owner
    # fixture subset are admitted. Never ship duplicate rough/tide textures,
    # raw GLSL, measurement states or debug witness bytes.
    need(stat.S_ISDIR(sky.lstat().st_mode),"wrong sky source root")
    names={p.name for p in sky.iterdir()}
    fixture={"SkyPositions.bin","SkyIndices.bin","SkyVertex.glsl","SkyFragment.glsl","SkyManifest.json"}
    original=fixture|{"Rough.bin","Tide.bin","SkySourceStates.json"}
    need(names==fixture or names==original,"wrong original sky input inventory")
    for path in sky.iterdir():
        need(stat.S_ISREG(path.lstat().st_mode),"nonregular original sky input")
    raw=regular(sky/"SkyManifest.json",896)
    need(digest(raw)=="e14ee9332290b43d15ef9893e346acf4950a8956d32823b0a88b8b1c4062fbdd","wrong original sky receipt")
    m=json.loads(raw);need(m["sourceRevision"]=="9c9b6057e748332cb172de3b7a96a4158debb9c6" and
                         m["vertices"]==495 and m["indices"]==2496,"wrong original sky geometry")
    for f in m["files"]:
        p=f["name"];row={"bytes":f["bytes"],"sha256":f["sha256"]}
        exact(regular(sky/p,row["bytes"]),row,p)
        if p in rows:need((row["bytes"],row["sha256"])==(rows[p]["bytes"],rows[p]["sha256"]),"sky receipt mismatch")
    if names==original:
        for name,count,sha in [("Rough.bin",1048576,m["textures"]["rough"]),("Tide.bin",147456,m["textures"]["tide"])]:
            exact(regular(sky/name,count),{"bytes":count,"sha256":sha},name)


def verify_roots(root,strict):
    root=Path(root)
    need(stat.S_ISDIR(root.lstat().st_mode),"wrong regular preview root")
    raw,rows=receipt()
    need(regular(root/RECEIPT.name,RECEIPT_BYTES)==raw,"wrong staged preview manifest")
    if strict:
        need(root.name==ROOT and {p.name for p in root.iterdir()}==set(GROUPS)|{RECEIPT.name},"wrong staged preview inventory")
    for group in GROUPS:
        if group.endswith(".json"):
            exact(regular(root/group,rows[group]["bytes"]),rows[group],group)
        else:
            group_files=group_rows(rows,group)
            check_folder(root/group,group_files)
    check_catalog(root/"ZxcAppearanceStockV1",group_rows(rows,"ZxcAppearanceStockV1"))
    # Check no exact source content is also flattened into the app root:
    # these are independent resource references, not duplicate app folders.
    if not strict:
        need(root.suffix==".app","flat iPhoneOS .app required")
        nested_names={Path(p).name for p in rows if "/" in p}|{"CityPracticeAssets"}
        need(not nested_names.intersection(p.name for p in root.iterdir()),"flattened or duplicate preview resource")


def stage(fixtures,obstacles,sky,ashley,destination):
    fixtures,obstacles,sky,ashley,destination=map(Path,(fixtures,obstacles,sky,ashley,destination))
    need(destination.name==ROOT and not destination.exists() and not destination.is_symlink(),"new preview staging directory required")
    raw,rows=receipt()
    need(stat.S_ISDIR(fixtures.lstat().st_mode),"wrong canonical input root")
    groups={"CityComposedVisualAssetsV1":fixtures/"CityComposedVisualAssetsV1",
            "CityPracticeAdvancedAssetsV1":fixtures/"CityPracticeAdvancedAssetsV1",
            "CityAdvancedSkyX33":sky,"ZxcAppearanceStockV1":ashley}
    for group in ["CityComposedVisualAssetsV1","CityPracticeAdvancedAssetsV1","ZxcAppearanceStockV1"]:
        check_folder(groups[group],group_rows(rows,group))
    check_catalog(ashley,group_rows(rows,"ZxcAppearanceStockV1"))
    check_sky_source(sky,group_rows(rows,"CityAdvancedSkyX33"))
    with tempfile.TemporaryDirectory(prefix=".city-preview-",dir=destination.parent) as tmp:
        out=Path(tmp)/ROOT;out.mkdir()
        for path,row in rows.items():
            group=row["group"]
            if group.endswith(".json"):src=obstacles
            else:src=groups[group]/path[len(group)+1:]
            data=exact(regular(src,row["bytes"]),row,path)
            p=out/path;p.parent.mkdir(parents=True,exist_ok=True)
            with p.open("xb") as f:f.write(data)
        (out/RECEIPT.name).write_bytes(raw)
        verify_roots(out,True)
        need(not destination.exists() and not destination.is_symlink(),"destination appeared")
        os.rename(out,destination)


def pack(root,destination):
    root,destination=Path(root),Path(destination)
    verify_roots(root,True)
    need(not destination.exists() and not destination.is_symlink(),"new preview archive required")
    fd,tmp=tempfile.mkstemp(prefix=".city-preview-archive-",dir=destination.parent)
    tmp=Path(tmp)
    try:
        with os.fdopen(fd,"wb") as stream:
            gzip=subprocess.Popen(["gzip","-n","-9"],stdin=subprocess.PIPE,stdout=stream)
            try:
                with tarfile.open(fileobj=gzip.stdin,mode="w|",format=tarfile.PAX_FORMAT) as tar:
                    raw,rows=receipt()
                    for name in sorted(set(rows)|{RECEIPT.name}):
                        row=rows.get(name,{"bytes":len(raw),"sha256":RECEIPT_SHA256})
                        data=exact(regular(root/name,row["bytes"]),row,name)
                        header=tarfile.TarInfo(name);header.size=len(data)
                        header.mode=0o644;header.uid=header.gid=0;header.uname=header.gname="";header.mtime=0
                        tar.addfile(header,io.BytesIO(data))
            finally:
                gzip.stdin.close()
                code=gzip.wait()
            need(code==0,"gzip failed")
        need(digest(regular(tmp,ARCHIVE_BYTES))==ARCHIVE_SHA256,"exact deterministic preview archive mismatch")
        need(not destination.exists() and not destination.is_symlink(),"archive appeared")
        os.rename(tmp,destination)
    finally:
        if tmp.exists():tmp.unlink()


def unpack_checked(data,root):
    # No member path can create a file until it matches one exact reviewed
    # manifest key. No tar.extract, directory/symlink/hardlink or extra leaf.
    raw,rows=receipt()
    rows[RECEIPT.name]={"bytes":len(raw),"sha256":RECEIPT_SHA256}
    seen=set()
    with tarfile.open(fileobj=io.BytesIO(data),mode="r:gz") as tar:
        for member in tar:
            name=member.name
            need(name in rows,"unexpected archive member: "+name)
            row=rows[name]
            need(name not in seen and member.isfile() and member.size==row["bytes"] and
                 member.mode==0o644 and member.uid==0 and member.gid==0 and member.mtime==0,
                 "wrong preview archive member: "+name)
            stream=tar.extractfile(member);need(stream is not None,"missing archive stream")
            with stream:payload=exact(stream.read(row["bytes"]+1),row,name)
            p=root/name;p.parent.mkdir(parents=True,exist_ok=True)
            with p.open("xb") as f:f.write(payload)
            seen.add(name)
    need(seen==set(rows),"missing preview archive members")


def extract(archive,destination):
    archive,destination=Path(archive),Path(destination)
    need(destination.name==ROOT and not destination.exists() and not destination.is_symlink(),"new preview staging directory required")
    data=regular(archive,ARCHIVE_BYTES)
    need(digest(data)==ARCHIVE_SHA256,"wrong exact preview archive")
    with tempfile.TemporaryDirectory(prefix=".city-preview-extract-",dir=destination.parent) as tmp:
        out=Path(tmp)/ROOT;out.mkdir()
        unpack_checked(data,out);verify_roots(out,True)
        need(not destination.exists() and not destination.is_symlink(),"destination appeared")
        os.rename(out,destination)


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest="action",required=True)
    s=sub.add_parser("stage")
    for a in ("fixtures","obstacles","sky","ashley","output"):s.add_argument(a)
    for name in ("verify","verify-app"):sub.add_parser(name).add_argument("root")
    t=sub.add_parser("pack");t.add_argument("root");t.add_argument("archive")
    t=sub.add_parser("extract");t.add_argument("archive");t.add_argument("output")
    a=p.parse_args()
    if a.action=="stage":stage(a.fixtures,a.obstacles,a.sky,a.ashley,a.output)
    elif a.action=="pack":pack(a.root,a.archive)
    elif a.action=="extract":extract(a.archive,a.output)
    else:verify_roots(a.root,a.action=="verify")
    print("CITY_X33_PREVIEW_RESOURCES_PASS mode="+a.action+" files=59 bytes=18320864 singleAshleyRevision=a noBundleIdentity=true")
