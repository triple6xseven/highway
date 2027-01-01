from pathlib import Path
import hashlib,json,sys
here=Path(__file__).parent
repo,graph,owner,tmp=map(Path,sys.argv[1:])
files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in graph.iterdir()}
assert len(files)==344 and hashlib.sha256((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
(tmp/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+(here/'StageHostExtension.swift.txt').read_bytes())
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py'
raw=src.read_bytes();assert hashlib.sha256(raw).hexdigest()=='d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6'
s=raw.decode()
s=s.replace("NativeCityMapSource.generated CityFullHeightStore').split()]","NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence').split()]")
s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION'")
(tmp/'Checks.swift').write_bytes((here/'StageCapture.swift').read_bytes())
s=s.replace("here/'StageChecks.swift'","overlay/'Checks.swift'")
sys.argv=[str(src),*map(str,[graph,tmp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(here/'compile-stage.py'),'__name__':'__main__'})
