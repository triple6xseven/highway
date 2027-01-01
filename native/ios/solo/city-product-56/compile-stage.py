#!/usr/bin/env python3
"""Compile actual candidate source graph with isolated test-only host Stage witness."""
from pathlib import Path
import sys,hashlib
from overlay41 import digest
here=Path(__file__).resolve().parent
repo,graph,owner,temp=map(Path,sys.argv[1:]);assert digest({p.name:p.read_bytes() for p in graph.iterdir()})=='dfff3bfcdb6547570d716b0db9211340daade04d7029da236a45d681329700cd'
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py';raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode();a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1;s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION'")
temp.mkdir(exist_ok=True)
(temp/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+(here/'StageHostExtension.swift.txt').read_bytes())
(temp/'StageChecks.swift').write_bytes((here/'StageProductChecks.swift.txt').read_bytes());sys.argv=[str(src),*map(str,[graph,temp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(temp/'compile-stage.py'),'__name__':'__main__'})
