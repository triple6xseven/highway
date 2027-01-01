from pathlib import Path
import hashlib,sys,os
D=Path(__file__).parent;src=Path('/tmp/highway-ashley/native/ios/solo/city-stage-owner-115/compile-stage.py')
import json
graph=Path('/tmp/hwy-city-observed91/hardened'); files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in graph.iterdir()};assert len(files)==347 and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='f18f728311cf16e38f44bfd7788115e9b8905a1bcd73971c89254c4e507478c2'
raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode()
assert s.count("' -o'")==0
assert s.count("'-o',overlay/'stage'")==1
s=s.replace("'-o',overlay/'stage'","'-typecheck'")
a2='paths=[overlay/n if (overlay/n).exists() else src/n for n in names]'
assert s.count(a2)==1
s=s.replace(a2,a2+'\npaths += [overlay/"CityParkedReefUniformWords.swift",overlay/"CityParkedReefSourcePacket.swift",overlay/"CityReefBoundary.swift",overlay/"CityReefWhaleSource.swift",overlay/"CityReefWhaleDrawPlan.swift",overlay/"CityReefWraith.swift",overlay/"CityReefSourceOrderPlan.swift",overlay/"CityObserved91ReefCompositionSource.swift"]')
a="NativeCityMapSource.generated CityFullHeightStore').split()]"
assert s.count(a)==1
s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence CityFullCollisionStore CityCollisionSourceProjection CitySourceCollisionResidency').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1
s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION','HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION','HIGHWAY_CITY_REEF_BOUNDARY_SOURCE_QUALIFICATION','HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION'")
sys.argv=[str(src),*map(str,[Path('/tmp/hwy-city-observed91/hardened'),D/'typecheck-overlay',Path('/tmp/highway-ashley'),Path('/tmp/hwy-swap/owner')])]
exec(compile(s,str(src),'exec'),{'__file__':str(D/'typecheck-overlay'/'compile-stage.py'),'__name__':'__main__'})
