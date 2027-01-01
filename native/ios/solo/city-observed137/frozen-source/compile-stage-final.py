#!/usr/bin/env python3
from pathlib import Path
import sys,hashlib,json
here=Path(__file__).resolve().parent
repo,graph,owner,temp=map(Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest();files={p.name:sha(p.read_bytes())for p in graph.iterdir()};assert len(files)==347 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='c32dd5f79be9b5e4ef6d78395433187fe2d922b35a15f1e3a5691237b446736c'
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py';raw=src.read_bytes();assert sha(raw)=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode();a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence CityFullCollisionStore CityCollisionSourceProjection CitySourceCollisionResidency').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1;s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_137_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_137_SHAPED_CONTACT_QUALIFICATION','HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION'")
temp.mkdir(exist_ok=True)
(temp/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+(here/'StageHostExtension.swift.txt').read_bytes())
(temp/'StageChecks.swift').write_bytes((here/'StageChecks.swift').read_bytes());sys.argv=[str(src),*map(str,[graph,temp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(temp/'compile-stage.py'),'__name__':'__main__'})
