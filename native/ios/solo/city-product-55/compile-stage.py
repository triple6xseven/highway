#!/usr/bin/env python3
"""Compile exact product graph with host-only test entrypoint, no graph mutation."""
from pathlib import Path
import sys,hashlib,subprocess
here=Path(__file__).resolve().parent
repo,graph,owner,temp=map(Path,sys.argv[1:])
import importlib.util
spec=importlib.util.spec_from_file_location("locked_product",here/"verify-product.py");mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);mod.verify_graph(graph,allow_scope=True)
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py'
raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode()
# Existing authenticated source selection. Remove explicit old scope host
# flag and substitute actual product39 flag. Add Build54's new deps.
a="NativeCityMapSource.generated CityFullHeightStore').split()]"
assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1;s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE'")
temp.mkdir(exist_ok=True)
stage=(graph/'CityPracticeStage.swift').read_bytes()+(b'\n'+(here/'StageHostExtension.swift.txt').read_bytes())
(temp/'CityPracticeStage.swift').write_bytes(stage)
(temp/'StageChecks.swift').write_bytes((here/'StageProductChecks.swift.txt').read_bytes())
# Exact original compiler script expects its test file relative to __file__.
sys.argv=[str(src),*map(str,[graph,temp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(temp/'compile-stage.py'),'__name__':'__main__'})
