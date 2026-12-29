"""Reproducible host-level independent staging and refusal tests."""
from pathlib import Path
import importlib.util, json, shutil, tempfile, sys
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("x41_package",HERE/"package.py")
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
def refuses(action,label):
    try:action()
    except (ValueError,OSError):return
    raise AssertionError("accepted "+label)
def main(legacy=None):
    original=p.source_members()
    assert p.archive_bytes(original)==p.archive_bytes(original)==(HERE/p.ARCHIVE).read_bytes()
    assert p.read_archive(HERE/p.ARCHIVE)==original
    negatives=0
    with tempfile.TemporaryDirectory() as work:
        root=Path(work).resolve()
        source=root/"source";source.mkdir();source=source/p.NAME
        extract=root/"extract";extract.mkdir();extract=extract/p.NAME
        assert p.write_new(source,original)==(6,1739671)
        assert p.write_new(extract,p.read_archive(HERE/p.ARCHIVE))==(6,1739671)
        assert {k:v.read_bytes() for k,v in p.inventory(source).items()}=={k:v.read_bytes() for k,v in p.inventory(extract).items()}
        refuses(lambda:p.write_new(extract,original),"existing output");negatives+=1
        for kind in ("missing","extra","short","bit","folder","link","foreign"):
            parent=root/kind;parent.mkdir();q=parent/p.NAME;shutil.copytree(source,q)
            f=q/"Contact/halo.bin"
            if kind=="missing":f.unlink()
            if kind=="extra":(q/"extra").write_bytes(b"x")
            if kind=="short":f.write_bytes(f.read_bytes()[:-1])
            if kind=="bit":
                b=bytearray(f.read_bytes());b[-1]^=1;f.write_bytes(b)
            if kind=="folder":(q/"Contact/empty").mkdir()
            if kind=="link":f.unlink();f.symlink_to(source/"Contact/halo.bin")
            if kind=="foreign":f.write_bytes((q/"Traffic/traffic-only-elevation.bin").read_bytes())
            refuses(lambda:p.verify_root(q),kind);negatives+=1
        for kind in ("corrupt-archive","truncated-archive"):
            f=root/kind;b=bytearray((HERE/p.ARCHIVE).read_bytes())
            if kind=="corrupt-archive":b[100]^=1
            else:b=b[:-1]
            f.write_bytes(b);refuses(lambda:p.read_archive(f),kind);negatives+=1
        # Both manifest and source grants are independent. Changing a
        # valid lane label under the structurally correct manifest fails
        # exact fixed source digest before a typed reader sees the data.
        q=root/"manifest";q.mkdir();q=q/p.NAME;shutil.copytree(source,q)
        f=q/p.RECEIPT;m=json.loads(f.read_bytes());m["files"][0]["authority"]="physical-source-only-qualified-13"
        f.write_bytes(p.jsonbytes(m));refuses(lambda:p.verify_root(q),"foreign manifest owner");negatives+=1
        if legacy:
            assert p.verify_legacy(legacy)==(82,48055767)
            q=root/"legacy";shutil.copytree(legacy,q)
            # Original owners cannot silently gain additional resources.
            f=q/"CityPracticeAdvancedAssetsV1/foreign.bin";f.write_bytes(b"x")
            refuses(lambda:p.verify_legacy(q),"foreign legacy member");negatives+=1
            f.unlink()
            f=q/"CityPracticeAdvancedAssetsV1/terrain-west.json";b=bytearray(f.read_bytes());b[-1]^=1;f.write_bytes(b)
            refuses(lambda:p.verify_legacy(q),"old physical byte mutation");negatives+=1
    print("X41_PACKAGE_TESTS deterministic=2 bytes=1739671 rejected="+str(negatives))
if __name__=="__main__":
    main(Path(sys.argv[1]).resolve() if len(sys.argv)>1 else None)
