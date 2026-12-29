#!/usr/bin/env python3
"""Exercise real stage and verify-app on copies of the exact source inputs."""
import hashlib
import io
from pathlib import Path
import shutil
import sys
import tempfile
import tarfile

import stage_preview_assets as q


def main():
    if len(sys.argv)!=5:raise ValueError("provide exact fixtures, obstacle archive, sky source, restored Ashley a")
    fixtures,obstacles,sky,ashley=map(lambda p:Path(p).absolute(),sys.argv[1:])
    count=0
    def check(ok,why):
        if not ok:raise ValueError(why)
    def rejects(label,action,marker):
        nonlocal count
        try:action()
        except (ValueError,OSError) as exc:
            if marker not in str(exc):raise ValueError(f"{label} wrong error: {exc}")
            count+=1
        else:raise ValueError("accepted "+label)
    def snapshot(root):
        return {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in root.rglob("*") if p.is_file()}
    def flip(path):
        b=path.read_bytes();path.write_bytes(bytes([b[0]^1])+b[1:]);return b
    with tempfile.TemporaryDirectory() as work:
        work=Path(work)
        def new(label):
            parent=work/label;parent.mkdir()
            return parent/q.ROOT
        good=new("good");again=new("again")
        q.stage(fixtures,obstacles,sky,ashley,good);q.stage(fixtures,obstacles,sky,ashley,again)
        before=snapshot(good)
        check(len(before)==60 and before==snapshot(again),"preview resource staging not deterministic")
        rejects("overwrite",lambda:q.stage(fixtures,obstacles,sky,ashley,good),"new preview staging directory")
        check(snapshot(good)==before,"old package modified")

        # Source-stage negatives must publish no partial root.
        wrong=work/"bad-obstacle.json";shutil.copyfile(obstacles,wrong);flip(wrong)
        dest=new("wrong-obstacle")
        rejects("wrong obstacle",lambda:q.stage(fixtures,wrong,sky,ashley,dest),"wrong resource bytes: CityAdvancedChaseObstacles.json")
        check(not dest.exists(),"partial bad obstacle stage")
        badlook=work/"bad-ashley";shutil.copytree(ashley,badlook)
        payload=next(badlook.rglob("*.native.bin"));original=flip(payload);dest=new("wrong-kit")
        rejects("wrong exact Ashley native part",lambda:q.stage(fixtures,obstacles,sky,badlook,dest),"wrong resource bytes")
        check(not dest.exists(),"partial bad kit stage")
        payload.write_bytes(original);payload.unlink();dest=new("missing-kit")
        rejects("missing exact Ashley part",lambda:q.stage(fixtures,obstacles,sky,badlook,dest),"missing resource")
        check(not dest.exists(),"partial missing kit stage")
        payload.write_bytes(original);(badlook/"unexpected.bin").write_bytes(b"extra");dest=new("extra-kit")
        rejects("foreign extra Ashley artifact",lambda:q.stage(fixtures,obstacles,sky,badlook,dest),"unexpected resource")
        check(not dest.exists(),"partial extra kit stage")

        # Exact deterministic archive and confined member decoder. The
        # public extractor refuses a changed compressed seal *first*.
        archive=Path(__file__).with_name("Highway-X33-PreviewAssets.tar.gz")
        repeated=work/"repeated.tar.gz";q.pack(good,repeated)
        check(archive.read_bytes()==repeated.read_bytes(),"nondeterministic preview archive")
        extracted=new("extract");q.extract(archive,extracted)
        check(snapshot(extracted)==before,"wrong extracted resource package")
        bad=work/"bad.tar.gz";shutil.copyfile(archive,bad);flip(bad);dest=new("archive-corrupt")
        rejects("wrong compressed archive",lambda:q.extract(bad,dest),"wrong exact preview archive")
        check(not dest.exists(),"partial corrupt transport")
        targeted="CityAdvancedSkyX33/SkyPositions.bin"
        for label,marker in [("traversal","unexpected archive member"),("duplicate","wrong preview archive member"),
                             ("linked","wrong preview archive member"),("missing","missing preview archive members")]:
            payload=io.BytesIO()
            with tarfile.open(archive,"r:gz") as src,tarfile.open(fileobj=payload,mode="w:gz") as out:
                for m in src:
                    data=src.extractfile(m).read()
                    header=tarfile.TarInfo(m.name);header.size=len(data);header.mode=0o644
                    if m.name==targeted:
                        if label=="traversal":header.name="../escape"
                        if label=="missing":continue
                        if label=="linked":
                            header.type=tarfile.SYMTYPE;header.linkname="/outside";header.size=0
                            out.addfile(header);continue
                        if label=="duplicate":out.addfile(header,io.BytesIO(data))
                    out.addfile(header,io.BytesIO(data))
            root=new("member-"+label);root.mkdir()
            rejects("archive "+label,lambda:q.unpack_checked(payload.getvalue(),root),marker)
            check(not (root.parent/"escape").exists(),"archive wrote outside package")

        # Same actual verifier used after iPhoneOS build, with a synthetic
        # directory to test resource invariants only; no app binary claim.
        app=work/"LayoutOnly.app";shutil.copytree(again,app)
        q.verify_roots(app,False)
        for path in ["CityComposedVisualAssetsV1/CityTerrainVisualContextV1/HeightField.r32f",
                     "CityPracticeAdvancedAssetsV1/terrain-west.json","CityAdvancedSkyX33/SkyPositions.bin",
                     "ZxcAppearanceStockV1/catalog.json","CityAdvancedChaseObstacles.json"]:
            p=app/path;b=flip(p)
            rejects("corrupt "+path,lambda:q.verify_roots(app,False),"wrong resource bytes")
            p.write_bytes(b)
        m=app/q.RECEIPT.name;b=flip(m)
        rejects("foreign composed receipt",lambda:q.verify_roots(app,False),"wrong staged preview manifest");m.write_bytes(b)
        p=app/"CityAdvancedSkyX33/SkyIndices.bin";b=p.read_bytes();p.write_bytes(b[:-1])
        rejects("partial sky",lambda:q.verify_roots(app,False),"wrong regular file");p.write_bytes(b)
        p.unlink();p.symlink_to(sky/"SkyIndices.bin")
        rejects("foreign linked sky",lambda:q.verify_roots(app,False),"unexpected resource");p.unlink();p.write_bytes(b)
        extra=app/"CityAdvancedSkyX33/extra";extra.write_bytes(b"extra")
        rejects("extra nested resource",lambda:q.verify_roots(app,False),"unexpected resource");extra.unlink()
        (app/"geometry.json").write_bytes(b"flattened duplicate")
        rejects("flattened duplicate stock",lambda:q.verify_roots(app,False),"flattened or duplicate")
        (app/"geometry.json").unlink()
        q.verify_roots(app,False)
        print(f"CITY_X33_PREVIEW_RESOURCES_TEST_PASS deterministicFiles={len(before)} negativeControls={count} syntheticAppLayoutOnly=true")


if __name__=="__main__":main()
