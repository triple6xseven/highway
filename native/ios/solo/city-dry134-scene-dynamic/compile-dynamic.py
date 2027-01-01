from pathlib import Path
import hashlib,sys,json
D=Path(__file__).parent;repo,owner,graph=map(Path,sys.argv[1:])
files={p.name:hashlib.sha256(p.read_bytes()).hexdigest()for p in graph.iterdir()}
assert len(files)==347 and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='41aaa0a0665921ea81f7adbf5514c41b09ff7acc9da83e20e23980347c3f839c'
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py';raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode();a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence CityFullCollisionStore CityCollisionSourceProjection CitySourceCollisionResidency').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1;s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_91_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_134_SCOPE_QUALIFICATION','HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_CITY_DRY134_CAMERA_SOURCE_QUALIFICATION','HIGHWAY_CITY_DRY134_SCENE_SOURCE_QUALIFICATION','HIGHWAY_CITY_DRY134_DYNAMIC_SCENE_QUALIFICATION'")
a2='paths=[overlay/n if (overlay/n).exists() else src/n for n in names]';assert s.count(a2)==1;s=s.replace(a2,a2+'\npaths += [overlay/"CityDry134PineSource.swift",overlay/"CityDry134SceneSource.swift",overlay/"CityDry134DynamicSource.swift"]')
sys.argv=[str(src),*map(str,[graph,D/'overlay',repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(D/'overlay'/'compile-stage.py'),'__name__':'__main__'})
