#!/usr/bin/env python3
"""Disposable Build56 actual host Stage plus two independent Skyline numeric candidates.
Original actual source Stage/selector/cache/admission unchanged; only test
constructor appended. One host prepared appearance fixture (existing source)."""
from pathlib import Path
import hashlib,sys,subprocess
HERE=Path(__file__).resolve().parent
repo,graph,owner,tmp=map(Path,sys.argv[1:]);tmp.mkdir(exist_ok=True,parents=True)
# Generate both candidates; only standalone fixed selector and scratch feed
# this host binary, never the proposed replacement original source file.
subprocess.run([sys.executable,'-B',str(HERE/'overlay.py'),str(graph),str(tmp/'candidate')],check=True)
for n in ('CitySkylineFixedSelector.swift','CitySkylineInlineWords.swift'):(tmp/n).write_bytes((tmp/'candidate'/n).read_bytes())
source=(graph/'CityPracticeStage.swift').read_bytes();ext=(HERE/'StageHostExtension.swift.txt').read_bytes();assert hashlib.sha256(ext).hexdigest()=='61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2'
(tmp/'CityPracticeStage.swift').write_bytes(source+b'\n'+ext)
(src:=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py');raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()=='d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6';s=raw.decode()
a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1;s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE'")
needle='paths=[overlay/n if (overlay/n).exists() else src/n for n in names]';assert s.count(needle)==1;s=s.replace(needle,needle+'\npaths.extend([overlay/"CitySkylineFixedSelector.swift",overlay/"CitySkylineInlineWords.swift"])')
(tmp/'Checks.swift').write_bytes((HERE/'StageCapture.swift').read_bytes());s=s.replace("here/'StageChecks.swift'","overlay/'Checks.swift'")
sys.argv=[str(src),*map(str,[graph,tmp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(HERE/'compile-stage.py'),'__name__':'__main__'})
