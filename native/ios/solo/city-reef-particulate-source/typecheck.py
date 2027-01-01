from pathlib import Path
import hashlib,sys,os
D=Path(__file__).parent;src=Path('/tmp/highway-ashley/native/ios/solo/city-stage-owner-115/compile-stage.py')
import json
graph=Path('/tmp/hwy-city-observed91/hardened'); files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in graph.iterdir()};assert len(files)==347 and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='f18f728311cf16e38f44bfd7788115e9b8905a1bcd73971c89254c4e507478c2'
for file,digest in {'CityPracticeStage.swift':'1fb0d96280bc1de667e986bd44fee0848c72e16af0a12c2f11366cd2d4853251','CityAsterionSourcePalette.swift':'af2126ba159a8d5e1c3894f1241302a68805a747049a8d15beca86d5346a1f25','CityStockTerrainContract.swift':'0b5fb2621b81c6ff29110aa5924ba3c66c0a2867e76b9795657399888c3fe278'}.items():assert hashlib.sha256((D/'overlay'/file).read_bytes()).hexdigest()==digest
raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode()
a="NativeCityMapSource.generated CityFullHeightStore').split()]"
assert s.count(a)==1
s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence CityFullCollisionStore CityCollisionSourceProjection CitySourceCollisionResidency CityReefParticulate').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1
s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION','HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION','HIGHWAY_CITY_REEF_PARTICULATE_SOURCE_QUALIFICATION'")
assert s.count("assert all((src/n).is_file() for n in names)")==1
s=s.replace("assert all((src/n).is_file() for n in names)","assert all((src/n).is_file() or (n=='CityReefParticulate.swift' and (overlay/n).is_file()) for n in names)")
assert s.count("here/'StageChecks.swift','-o',overlay/'stage'")==1
s=s.replace("here/'StageChecks.swift','-o',overlay/'stage'","here/'StageChecks.swift','-typecheck'")
sys.argv=[str(src),*map(str,[Path('/tmp/hwy-city-observed91/hardened'),D/'overlay',Path('/tmp/highway-ashley'),Path('/tmp/hwy-swap/owner')])]
exec(compile(s,str(src),'exec'),{'__file__':str(D/'overlay'/'compile-stage.py'),'__name__':'__main__'})
