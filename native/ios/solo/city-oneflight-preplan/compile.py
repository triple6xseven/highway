#!/usr/bin/env python3
from pathlib import Path
import hashlib,sys,subprocess
here=Path(__file__).resolve().parent
repo,graph,owner,temp=map(Path,sys.argv[1:])
temp.mkdir(exist_ok=True,parents=True)
subprocess.run([sys.executable,str(here/'overlay.py'),str(graph),str(temp)],check=True)
p=temp/'CityPracticeStage.swift';p.write_bytes(p.read_bytes()+b'\n'+(here/'StageHostExtension.swift.txt').read_bytes())
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py';raw=src.read_bytes()
assert hashlib.sha256(raw).hexdigest()=="d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6"
s=raw.decode()
a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence').split()]")
assert s.count("'HIGHWAY_CITY_STAGE_NORTH115_HOST'")==1;s=s.replace("'HIGHWAY_CITY_STAGE_NORTH115_HOST'","'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE'")
(temp/'Checks.swift').write_bytes((here/'Checks.swift').read_bytes())
s=s.replace("here/'StageChecks.swift'","overlay/'Checks.swift'")
sys.argv=[str(src),*map(str,[graph,temp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(here/'compile.py'),'__name__':'__main__'})
