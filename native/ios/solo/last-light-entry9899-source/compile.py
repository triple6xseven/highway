"""Build the real selected stage module; test can be re-linked without rebuilding the world."""
from pathlib import Path
import hashlib,sys,os,subprocess
here=Path(__file__).resolve().parent
repo,graph,owner,temp=map(lambda p:Path(p).resolve(),sys.argv[1:]); sha=lambda d:hashlib.sha256(d).hexdigest()
original=repo/'native/ios/solo/city-product-57/compile-urn.py'
assert sha(original.read_bytes())=='004a80f59372a1c7663a18d58b0be019b92c7abb4707008a8121c4c0c457679d'
assert sha((original.parent/'StageHostExtension.swift.txt').read_bytes())=='61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2'
def once(s,a,b):
    assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
s=once(original.read_text(),'prop=sys.argv[5]=="on";assert sys.argv[5] in ("on","off");','prop=True;')
s=once(s,'04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f','ee8b04440562cecf338b5d4805271d5f0ea2224826f7054ce8475987a03eee7e')
s=once(s,"if prop:s=s.replace","s=s.replace(\"'HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE'\",\"'HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_BOUNDARY152_QUALIFICATION','HIGHWAY_CITY_LASTLIGHT153_HALO_QUALIFICATION','HIGHWAY_CITY_LASTLIGHT116117_EVENT_QUALIFICATION','HIGHWAY_CITY_LASTLIGHT116_DRY_CORRIDOR_QUALIFICATION','HIGHWAY_CITY_LASTLIGHT116_REEF_CORRIDOR_QUALIFICATION','HIGHWAY_CITY_LASTLIGHT9899_REEF_CORRIDOR_QUALIFICATION'\")\nif prop:s=s.replace")
s=once(s,"(here/'StageHostExtension.swift.txt')","(repo/'native/ios/solo/city-product-57/StageHostExtension.swift.txt')")
s=once(s,'exec(compile(s,str(src)',"""s=once(s,"CityFullGroundSampler CityRouteStopEvidence","CityFullGroundSampler CityRouteStopEvidence NativeLightCourse NativeLightNodes.generated NativeLightHeat NativeLightRound")
s=once(s,"'-use-ld=lld'", "'-use-ld=bfd','-emit-module','-emit-module-path',overlay/'City9899ReefCorridor.swiftmodule','-enable-testing','-module-name','City9899ReefCorridor','-emit-library'")
s=once(s,"fixture,here/'StageChecks.swift','-o',overlay/'stage'","fixture,'-o',overlay/'libCity9899ReefCorridor.so'")
exec(compile(s,str(src)""")
exec(compile(s,str(here/'compile.py'),'exec'),{'__file__':str(here/'compile.py'),'__name__':'__main__','once':once})
