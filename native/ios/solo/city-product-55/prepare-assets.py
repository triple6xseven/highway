"""Prepare the exact test resource tree from verified Build54 IPA and source39 leaf."""
from pathlib import Path
import sys,importlib.util
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('donor54',here/'package54.py')
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
assert len(sys.argv)==5
donor,sha,archive,out=Path(sys.argv[1]),sys.argv[2],Path(sys.argv[3]),Path(sys.argv[4])
assert not out.exists()
_,data,_,manifest,_=p.donor(donor,sha)
b=p.utility.archive_bytes(archive)
out.mkdir()
for name,v in manifest['resources'].items():
 f=out/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data[p.PREFIX+name])
f=out/p.utility.ARCHIVE_LEAF;f.write_bytes(b)
assert len(list(q for q in out.rglob('*') if q.is_file()))==98
print('ASHLEY_CITY_PRODUCT39_TEST_ASSETS_PASS original=97 new=1 exactDonor54=true noIPA=true')
