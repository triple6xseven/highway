#!/usr/bin/env python3
"""Run the original pinned Ashley source producer and official restore locally."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile

OWNER_HEAD = "fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f"
OWNER_TREE = "6bd93c11701b2041c759f6105c1597246fc93d60"
SOURCE_TREE = "bdbde5d7dbbece7035d350a02891de8e59e17daf"
SEED = "57573d6dd78988b0f2c3d5f4168e9100bb3700b9c710867dd0e968e24e69c696"
CATALOG_A = "ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81"
CATALOG_B = "edfceeb43c88422f03c61c958a5ba13e822ee2acc94f38f11f2f9cd8f11b52e6"
RECEIPT = "c3b68332c30787ba5159e9b2644e80fb0735274d21f7ad552107ba97405069b4"


def need(ok, what):
    if not ok:
        raise ValueError(what)


def digest(p):
    p = Path(p)
    need(stat.S_ISREG(p.lstat().st_mode), "nonregular owner output")
    return hashlib.sha256(p.read_bytes()).hexdigest()


def prepare(ashley, seed, destination):
    ashley = Path(ashley).resolve()
    seed = Path(seed).resolve()
    destination = Path(destination).absolute()
    def git(*args):
        return subprocess.check_output(["git", "-C", ashley, *args], text=True).strip()
    need(git("rev-parse","HEAD") == OWNER_HEAD and git("rev-parse","HEAD:src") == SOURCE_TREE
         and git("rev-parse","HEAD:native/ios/appearance") == OWNER_TREE, "foreign Ashley source checkout")
    need(not git("status","--porcelain","--untracked-files=no"), "changed Ashley tracked files")
    need(digest(seed) == SEED, "foreign catalog seed")
    need(subprocess.check_output(["node","--version"],text=True).strip()=="v24.24.0", "wrong original Node profile")
    need(not destination.exists() and not destination.is_symlink(), "new Ashley revision-a destination required")
    tests=ashley/"native/ios/appearance/tests"
    with tempfile.TemporaryDirectory(prefix=".x33-ashley-",dir=destination.parent) as tmp:
        tmp=Path(tmp)
        authoring=tmp/"authoring";native=tmp/"native-pack";artifact=tmp/"artifact";restored=tmp/"restored"
        # Invoke unchanged original owner scripts, which independently
        # validate the original source shape and all canonical kit choices.
        subprocess.run(["node",tests/"export-zxc-front.mjs",authoring,seed],cwd=ashley,check=True)
        subprocess.run(["node",tests/"pack-zxc-body.mjs",authoring,native],cwd=ashley,check=True)
        need(digest(native/"native-receipt.json")==RECEIPT,"foreign original pack receipt")
        artifact.mkdir()
        shutil.copyfile(native/"native-receipt.json",artifact/"native-receipt.json")
        # Same exact subset transported by the existing Ashley CI workflow:
        # only owner-produced accessory payloads and catalogs; stock files
        # are then rehydrated by the existing official restore function.
        for rev,expected in [("a",CATALOG_A),("b",CATALOG_B)]:
            cat=native/rev/"catalog.json"
            need(digest(cat)==expected,"foreign native catalog "+rev)
            rows=json.loads(cat.read_bytes())["artifacts"]
            folder=artifact/"native"/rev;folder.mkdir(parents=True)
            shutil.copyfile(cat,folder/"catalog.json")
            accessories=[r for r in rows if r["format"]=="native-mesh-v1"]
            need(len(rows)==25 and len(accessories)==22,"wrong original kit inventory")
            for row in accessories:
                rel=Path(row["packagePath"])
                need(not rel.is_absolute() and ".." not in rel.parts,"invalid owner path")
                src=native/rev/rel;dst=folder/rel
                need(digest(src)==row["sha256"] and src.stat().st_size==row["bytes"],"wrong native part")
                dst.parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(src,dst)
        subprocess.run(["python3",tests/"restore-zxc-qualified-pack.py",ashley,seed,artifact,restored],check=True)
        subprocess.run(["python3",tests/"verify-zxc-qualified-restore.py",ashley,seed,artifact],check=True)
        for rev, expected in [("a",CATALOG_A),("b",CATALOG_B)]:
            need(digest(restored/rev/"catalog.json")==expected,"wrong restored catalog")
            files=lambda root:{p.relative_to(root).as_posix():digest(p) for p in root.rglob("*") if p.is_file()}
            need(files(native/rev)==files(restored/rev) and len(files(restored/rev))==26,"wrong restored package")
        need(digest(restored/"native-receipt.json")==RECEIPT,"wrong restored receipt")
        need(not destination.exists() and not destination.is_symlink(),"destination appeared")
        # Only one exact revision leaves this transient qualification.
        # Neither the other revision nor debug GLBs/receipts are shipped.
        os.rename(restored/"a",destination)
    print("CITY_X33_ASHLEY_STOCK_SOURCE_PASS catalog="+CATALOG_A+" assets=25 files=26 revision=a")


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("ashley_checkout");p.add_argument("exact_catalog_seed");p.add_argument("new_revision_a")
    a=p.parse_args();prepare(a.ashley_checkout,a.exact_catalog_seed,a.new_revision_a)
