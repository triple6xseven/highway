"""Stage only the original X42 runtime extension; no app build, signing or activation."""
from __future__ import annotations
import argparse, hashlib, json, os, stat
from pathlib import Path

HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
NAME="CityHeliosVisualAssetsX43"
RECEIPT="VisualManifest.v1.json"
RECEIPT_BYTES=1469
RECEIPT_SHA="2db85d0d9f81308ba9fa8bf9ce22fe6d096561815094d4c42e9e29d5920b8e32"
EXPECTED=("AssetPack.v1.json","BuildingGlow.native.bin","BuildingGlowManifest.v1.json","Debris.native.bin","THREE-LICENSE.txt")
def need(value,message):
    if not value: raise ValueError(message)
def read_exact(path,n,digest):
    need(path.resolve()==path and not path.is_symlink(),"noncanonical path "+str(path))
    fd=os.open(path,os.O_RDONLY|os.O_NOFOLLOW|os.O_NONBLOCK|os.O_CLOEXEC)
    with os.fdopen(fd,"rb") as f:
        info=os.fstat(f.fileno())
        need(stat.S_ISREG(info.st_mode) and info.st_size==n,"unsafe size/type "+str(path))
        data=f.read(n+1)
    need(len(data)==n and hashlib.sha256(data).hexdigest()==digest,"content drift "+str(path))
    return data
def manifest():
    data=read_exact(HERE/RECEIPT,RECEIPT_BYTES,RECEIPT_SHA)
    m=json.loads(data)
    need(m["schema"]==1 and m["kind"]=="helios-original-visual-extension-x43" and not m["activation"],"wrong authority")
    need(m["reviewedBase"]=="30e784efd9a676519fb8994695ed15dfe292a144" and
         m["sourceRevision"]=="9c9b6057e748332cb172de3b7a96a4158debb9c6" and
         m["sourceTree"]=="b6ee798ba74c022ec92094864d083bbe56fb7cd1","wrong source")
    need(tuple(row["path"] for row in m["files"])==EXPECTED and sum(row["bytes"] for row in m["files"])==256258,"wrong inventory")
    return m,data
def members():
    m,receipt=manifest()
    data={row["path"]:read_exact(LAB/row["sourcePath"],row["bytes"],row["sha256"]) for row in m["files"]}
    return {**data,RECEIPT:receipt}
def verify(root):
    root=root.absolute()
    need(root.name==NAME and root.resolve()==root and root.is_dir() and not root.is_symlink(),"wrong root")
    m,_=manifest()
    need(set(p.name for p in root.iterdir())==set(EXPECTED)|{RECEIPT},"unexpected or missing files")
    read_exact(root/RECEIPT,RECEIPT_BYTES,RECEIPT_SHA)
    for row in m["files"]:
        read_exact(root/row["path"],row["bytes"],row["sha256"])
    return (len(EXPECTED)+1,m["payloadBytes"]+RECEIPT_BYTES)
def stage(root):
    root=root.absolute()
    need(root.name==NAME and root.parent.resolve()==root.parent and root.parent.is_dir(),"fresh canonical parent required")
    data=members() # no partially written output for source drift
    root.mkdir(exist_ok=False)
    for name,payload in data.items(): # manifest last; an incomplete folder cannot qualify
        with (root/name).open("xb") as f: f.write(payload)
    return verify(root)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("mode",choices=("check","stage","verify"));p.add_argument("root",nargs="?",type=Path);a=p.parse_args()
    if a.mode=="check":
        need(a.root is None,"unexpected root"); rows=members();v=(len(rows),sum(len(b) for b in rows.values()))
    else:
        need(a.root is not None,"root required"); v=stage(a.root) if a.mode=="stage" else verify(a.root)
    print("X43 original visual extension",a.mode,*v,"no activation")
