"""X41 original additive Helios package. No app, source-graph or deployment mutation."""
from pathlib import Path, PurePosixPath
import argparse, gzip, hashlib, io, json, tarfile, zipfile

HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
ROOT=LAB.parents[2]
NAME="CityHeliosProductAssetsV1"
RECEIPT="HeliosProductManifest.v1.json"
LEGACY="LegacyX35Resources.v1.json"
ARCHIVE="Highway-X41-HeliosAssets.tar.gz"
SOURCE="9c9b6057e748332cb172de3b7a96a4158debb9c6"
TREE="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
BASE="1ff7e316650b58575ec5a953b9366e63f4e57338"
LEGACY_SOURCE="eb200f138079ed132900d3d88c0884c88f887fc0"
LEGACY_TABLE_SHA="05b7dc718480e735a98455cd51608e8ab415a879654cbad1da693459dd9ea4b8"
MANIFEST_BYTES=2150
MANIFEST_SHA="4b42e16313243f2cb4fef873cd32aa71da8f58ab3d5ee299d86eeb5d9cbc630e"
ARCHIVE_BYTES=689259
ARCHIVE_SHA="de4123d89832498f73530e8dc40e6705faa51cdcfb00d5ca1b8eed2c8dba1e1d"
# Path, domain/authority, size, content hash, repository source, source compression.
ROWS=(
 ("Contact/halo.bin","contact-only-base-and-curb",4252,"b60206104bce55c67a2ea99afd12fedcf8cea622d243465e432be545a9847a03","world/helios-contact-halo-x38/halo.bin",False),
 ("Facades/ExtraFacades.native.bin","visual-only-facade-extension",401080,"7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7","frame/helios-render-coverage-x36/MissingFacades.bin.gz",True),
 ("Facades/SupplementReceipt.v1.json","visual-only-facade-receipt",4761,"9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226","frame/helios-facade-loader-x36/SupplementReceipt.v1.json",False),
 ("Physical/terrain-helios-13.json","physical-source-only-qualified-13",277524,"deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529","world/helios-expansion-data-x36/terrain-helios-13.json",False),
 ("Traffic/traffic-only-elevation.bin","npc-only-base-elevation",1049904,"b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9","world/traffic-only-terrain-x36/traffic-only-elevation.bin",False),
)
FACADE_GZ_SHA="34cdd9271bac45ff8ddc60b7e6078f102944e76c004f32c877d8b00b4547afeb"
PHYSICAL_IDS=[133,134,135,136,151,154,169,170,171,187,188,189,190]
EXCLUDED=[152,153,172]
HALO_PAIRS=[[133,132],[136,137],[151,150],[154,155],[190,191]]
VISUAL_IDS=list(range(77,85))

def sha(b):return hashlib.sha256(b).hexdigest()
def need(v,m):
    if not v:raise ValueError(m)
def jsonbytes(v):return (json.dumps(v,sort_keys=True,separators=(",",":"))+"\n").encode()
def regular(path):
    need(path==path.resolve() and not path.is_symlink() and path.is_file(),"unsafe file "+str(path))
def checked(path,n,h):
    regular(path)
    need(path.stat().st_size==n,"size drift "+str(path))
    with path.open("rb") as f:raw=f.read(n+1)
    need(len(raw)==n and sha(raw)==h,"digest drift "+str(path));return raw
def source_bytes():
    # Only current committed input paths with authenticated exact source
    # bytes; the proof corpus (raster JSON, logs, traces, etc.) is not packed.
    out={}
    for rel,owner,n,h,src,compressed in ROWS:
        path=LAB/src
        if compressed:
            raw=checked(path,162181,FACADE_GZ_SHA)
            with gzip.GzipFile(fileobj=io.BytesIO(raw)) as z:data=z.read(n+1)
        else:data=checked(path,n,h)
        need(len(data)==n and sha(data)==h,"source drift "+src)
        out[rel]=data
    return out
def legacy_table():
    raw=(HERE/LEGACY).read_bytes()
    need(sha(raw)==LEGACY_TABLE_SHA,"legacy resource receipt changed")
    m=json.loads(raw)
    need(m["source"]==LEGACY_SOURCE and m["resourceCount"]==82 and m["previewPayloadCount"]==59 and
         m["resourceBytes"]==48055767 and len(m["resources"])==82 and sum(x["bytes"] for x in m["resources"].values())==48055767,"legacy receipt identity")
    return m
def verify_old_preview():
    old=legacy_table()["resources"]
    archive=LAB/"package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz"
    raw=checked(archive,3351189,"bcef73c573bd56b6b8b69de6bfb90e022d4546967cfebc59a376ade46ad40ac8")
    with tarfile.open(fileobj=io.BytesIO(raw),mode="r:gz") as t:
        rows=t.getmembers()
        need(len(rows)==60 and len(set(r.name for r in rows))==60,"old preview member drift")
        for r in rows:
            need(r.isfile() and r.name in old and r.size==old[r.name]["bytes"],"old preview identity drift "+r.name)
            data=t.extractfile(r).read(r.size+1)
            need(len(data)==r.size and sha(data)==old[r.name]["sha256"],"old preview source changed "+r.name)
        need("AdvancedPreviewResourceManifest.json" in {r.name for r in rows},"old preview receipt absent")
    return 59,sum(r.size for r in rows if r.name!="AdvancedPreviewResourceManifest.json")
def manifest():
    old=legacy_table()
    return jsonbytes(dict(schema=1,kind="isolated-city-helios-original-additive-product-resources",
        sourceRevision=SOURCE,sourceTree=TREE,reviewedBase=BASE,activation=False,
        physicalTiles=PHYSICAL_IDS,excludedPlayerTiles=EXCLUDED,haloPairs=HALO_PAIRS,
        npcBaseTileCount=324,visualFacadeTiles=VISUAL_IDS,payloadBytes=sum(x[2] for x in ROWS),
        legacy=dict(productSource=LEGACY_SOURCE,resourceCount=82,previewPayloadCount=59,
                    resourceBytes=old["resourceBytes"],receiptSHA256=LEGACY_TABLE_SHA,
                    buildManifestSHA256=old["buildManifestSHA256"],publishedIPASHA256=old["publishedIPASHA256"]),
        files=[dict(path=path,authority=owner,bytes=n,sha256=h,sourcePath=source) for path,owner,n,h,source,_ in ROWS]))
def source_members():
    result=source_bytes();result[RECEIPT]=manifest();return dict(sorted(result.items()))
def archive_bytes(entries):
    b=io.BytesIO()
    with gzip.GzipFile(fileobj=b,mode="wb",filename="",mtime=0,compresslevel=9) as gz:
        with tarfile.open(fileobj=gz,mode="w",format=tarfile.USTAR_FORMAT) as tar:
            for name,data in sorted(entries.items()):
                row=tarfile.TarInfo(name);row.mode=0o644;row.uid=row.gid=row.mtime=0;row.size=len(data)
                tar.addfile(row,io.BytesIO(data))
    return b.getvalue()
def inventory(root):
    need(root==root.resolve() and root.is_dir() and not root.is_symlink(),"unsafe root "+str(root))
    result={}
    for p in root.rglob("*"):
        need(not p.is_symlink() and p==p.resolve() and (p.is_file() or p.is_dir()),"unsafe leaf "+str(p))
        if p.is_file():result[p.relative_to(root).as_posix()]=p
    return result
def exact_directories(root,paths):
    dirs={p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_dir()}
    expected={str(parent) for rel in paths for parent in PurePosixPath(rel).parents if str(parent)!="."}
    need(dirs==expected,"unexpected/empty package directory")
def verify_root(root):
    need(root.name==NAME,"wrong additive root")
    leaves=inventory(root);expected={r[0]:(r[2],r[3]) for r in ROWS}
    expected[RECEIPT]=(MANIFEST_BYTES,MANIFEST_SHA)
    need(set(leaves)==set(expected),"wrong additive leaf inventory")
    exact_directories(root,expected)
    for name,p in leaves.items():checked(p,*expected[name])
    return len(leaves),sum(n for n,_ in expected.values())
def verify_legacy(root):
    m=legacy_table()["resources"]
    need(root==root.resolve() and root.is_dir() and not root.is_symlink(),"unsafe legacy root")
    roots={p.split("/")[0] for p in m}
    got={}
    for prefix in roots:
        p=root/prefix
        if prefix in m:
            regular(p);got[prefix]=p
        else:
            inv=inventory(p)
            expected={k[len(prefix)+1:] for k in m if k.startswith(prefix+"/")}
            need(set(inv)==expected,"legacy owner inventory drift "+prefix)
            exact_directories(p,expected)
            got.update({prefix+"/"+k:f for k,f in inv.items()})
    need(set(got)==set(m),"legacy resource path drift")
    for name,p in got.items():checked(p,m[name]["bytes"],m[name]["sha256"])
    return len(got),sum(v["bytes"] for v in m.values())
def verify_legacy_ipa(ipa,report,output=None):
    m=legacy_table()
    checked(report,15886,m["buildManifestSHA256"])
    j=json.loads(report.read_bytes())
    need(j["source"]==LEGACY_SOURCE and j["resources"]==m["resources"] and j["ipa_sha256"]==m["publishedIPASHA256"],"foreign product receipt")
    raw=checked(ipa,m["publishedIPABytes"],m["publishedIPASHA256"])
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        names=z.namelist();need(len(names)==len(set(names)) and z.testzip() is None,"invalid IPA ZIP")
        for r,v in m["resources"].items():
            b=z.read("Payload/HighwayNative.app/"+r)
            need(len(b)==v["bytes"] and sha(b)==v["sha256"],"legacy IPA resource changed "+r)
        if output is not None:
            need(not output.exists() and not output.is_symlink() and output.parent==output.parent.resolve(),"fresh resource-only reference root required")
            output.mkdir()
            for r in sorted(m["resources"]):
                # Exact names from the locked source receipt, never arbitrary archive members.
                p=output/r;p.parent.mkdir(parents=True,exist_ok=True)
                with p.open("xb") as f:f.write(z.read("Payload/HighwayNative.app/"+r))
            need(verify_legacy(output)==(82,m["resourceBytes"]),"legacy reference readback drift")
    return 82,m["resourceBytes"]
def read_archive(path):
    # Fixed whole compressed seal and exact regular entry inventory. No
    # extractall, caller-supplied digest, directory/symlink/link or traversal.
    raw=checked(path,ARCHIVE_BYTES,ARCHIVE_SHA)
    result={};expect={r[0]:(r[2],r[3]) for r in ROWS};expect[RECEIPT]=(MANIFEST_BYTES,MANIFEST_SHA)
    with tarfile.open(fileobj=io.BytesIO(raw),mode="r:gz") as tar:
        rows=tar.getmembers()
        need([r.name for r in rows]==sorted(expect) and len(rows)==len(expect),"wrong archive entry list")
        for r in rows:
            n,h=expect[r.name];need(r.isfile() and r.size==n and r.mode==0o644 and r.mtime==r.uid==r.gid==0,"invalid tar member "+r.name)
            data=tar.extractfile(r).read(n+1);need(len(data)==n and sha(data)==h,"invalid tar payload "+r.name)
            result[r.name]=data
    return result
def write_new(root,entries):
    need(root.name==NAME and not root.exists() and not root.is_symlink() and root.parent==root.parent.resolve(),"fresh additive directory required")
    root.mkdir()
    for path,b in entries.items():
        p=root/path;p.parent.mkdir(parents=True,exist_ok=True)
        with p.open("xb") as f:f.write(b)
    return verify_root(root)
def main():
    p=argparse.ArgumentParser()
    p.add_argument("mode",choices=("check","extract","stage","verify","verify-legacy","verify-legacy-ipa","prepare-legacy-from-ipa","verify-app"))
    p.add_argument("paths",nargs="*",type=Path)
    a=p.parse_args();paths=[q.absolute() for q in a.paths]
    if a.mode=="check":
        need(not paths,"unexpected paths")
        need(verify_old_preview()==(59,18320864),"legacy 59 payload mismatch")
        actual=source_members();need(sha(actual[RECEIPT])==MANIFEST_SHA and (HERE/RECEIPT).read_bytes()==actual[RECEIPT],"source manifest drift")
        packed=archive_bytes(actual);need(sha(packed)==ARCHIVE_SHA and packed==(HERE/ARCHIVE).read_bytes(),"non-deterministic archive")
        need(read_archive(HERE/ARCHIVE)==actual,"independent source/archive readback differs")
        print("X41 sealed source archive",len(actual),len(packed),sha(packed));return
    if a.mode=="extract":need(len(paths)==2,"archive and output required");r=write_new(paths[1],read_archive(paths[0]))
    if a.mode=="stage":need(len(paths)==1,"output required");r=write_new(paths[0],source_members())
    if a.mode=="verify":need(len(paths)==1,"root required");r=verify_root(paths[0])
    if a.mode=="verify-legacy":need(len(paths)==1,"legacy/app root required");r=verify_legacy(paths[0])
    if a.mode=="verify-legacy-ipa":need(len(paths)==2,"IPA and BUILD-MANIFEST required");r=verify_legacy_ipa(*paths)
    if a.mode=="prepare-legacy-from-ipa":need(len(paths)==3,"IPA, BUILD-MANIFEST and new reference root required");r=verify_legacy_ipa(*paths)
    if a.mode=="verify-app":
        need(len(paths)==1,"app root required")
        old=verify_legacy(paths[0]);new=verify_root(paths[0]/NAME)
        r=(old[0]+new[0],old[1]+new[1])
    print("X41",a.mode,r)
if __name__=="__main__":main()
