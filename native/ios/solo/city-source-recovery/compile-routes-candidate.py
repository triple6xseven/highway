#!/usr/bin/env python3
"""One host build for both routes. 194 exact actual source inputs."""
from pathlib import Path
import sys,hashlib,json
here=Path(__file__).resolve().parent
repo,graph,owner,temp=map(Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest();files={p.name:sha(p.read_bytes())for p in graph.iterdir()};assert len(files)==345 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='508130377f300f2dfd7ec8b8867d23b28eec5551a7f80ec208ef6d8a649d0351'
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py';raw=src.read_bytes();assert sha(raw)=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode();a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence CityRecoverySourceKernel').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1;s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION','HIGHWAY_CITY_RECOVERY_SOURCE_SEARCH_CANDIDATE'")
temp.mkdir(exist_ok=True)
fixtures=repo/'native/ios/solo/city-product-56/routes'
ext=(fixtures/'StageHostExtension.swift.txt').read_bytes();checks=(fixtures/'StageChecks.swift').read_bytes()
assert sha(ext)=='61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2' and sha(checks)=='5d1bb9bb3c304f196121ce38c655a30c1b51fba94fd71f51c0e3eb1f0071284e'
(temp/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+ext)
(temp/'StageChecks.swift').write_bytes(checks);sys.argv=[str(src),*map(str,[graph,temp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(temp/'compile-stage.py'),'__name__':'__main__'})
