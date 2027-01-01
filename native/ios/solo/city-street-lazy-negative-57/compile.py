#!/usr/bin/env python3
"""One actual selected48 source-host Stage witness + independent exact original and census street selectors."""
from pathlib import Path
import hashlib,json,os,subprocess,sys
HERE=Path(__file__).resolve().parent
repo,graph,owner,temp=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not temp.exists();temp.mkdir();os.environ['TMPDIR']=str(temp)
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
subprocess.run([sys.executable,'-B',str(HERE/'overlay.py'),str(graph),str(temp/'candidate')],check=True)
n='CityX44StreetPlacements.swift';old=(graph/n).read_text();main=(temp/'candidate'/n).read_text();assert sha(main.encode())=='4168690cd2a822944854bf04321c6013e53e9cec119b45ce70d3ac04670d6fce'
start=old.index('@MainActor final class CityX44StreetSelector');ref=old[start:].replace('final class CityX44StreetSelector {','final class CityX44StreetSelectorReference {',1);census=old[start:].replace('final class CityX44StreetSelector {','final class CityX44StreetSelectorCensus {',1)
def edit(a,b):
 global census
 assert census.count(a)==1,(a,census.count(a));census=census.replace(a,b)
edit('private(set) var glowUpdates=0,cellUpdates=0','private(set) var glowUpdates=0,cellUpdates=0\n    private(set) var probeCensus=[Int](repeating:0,count:7)')
edit('var ids=Array(repeating:[Int](),count:19)','probeCensus=[Int](repeating:0,count:7)\n        var ids=Array(repeating:[Int](),count:19)')
edit('let o=CityX44StreetPlacements.row(raw,index),k=o.kind,h=pack.heights[k]','probeCensus[0]+=1\n                    let o=CityX44StreetPlacements.row(raw,index),k=o.kind,h=pack.heights[k]')
for i,a in enumerate(['if d2>=reach2{continue}','if age>=0 && age<16 {continue}','if input.planes.contains(where:{$0[0]*wx+$0[1]*wy+$0[2]*wz+$0[3] < -sphere}){continue}','if ids[batch].count>=models[batch].capacity{continue}','if opacity<0.001{continue}'],1):edit(a,a.replace('continue',f'probeCensus[{i}]+=1;continue'))
edit('ids[batch].append(o.id)','probeCensus[6]+=1\n                    ids[batch].append(o.id)')
(temp/n).write_text(main+'\n'+ref+'\n'+census)
baseExt=repo/'native/ios/solo/city-product-57/StageHostExtension.swift.txt';raw=baseExt.read_bytes();assert sha(raw)=='61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2'
(temp/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+raw)
s=(HERE/'StageChecks.swift.txt').read_text();assert s.count('@@SETUP@@')==1;(temp/'StageChecks.swift').write_text(s.replace('@@SETUP@@',(HERE/'Setup.swift.txt').read_text()))
lib=temp/'libstreet-count.so';counter=temp/'counter-check';assert sha((HERE/'alloc-count.c').read_bytes())=='ff3307f2fb47c8cfaa1b6e83cbaa96c949a43afc10e9f149513e484a2ca39ba2';assert sha((HERE/'counter-check.c').read_bytes())=='7981bef11a39a848a2556a7fb3f5516c2a2e74ccc9f93c003d6f08e8d3993abb'
subprocess.run(['cc','-O2','-fPIC','-shared',str(HERE/'alloc-count.c'),'-o',str(lib)],check=True)
subprocess.run(['cc','-O2',str(HERE/'counter-check.c'),'-L'+str(temp),'-lstreet-count','-Wl,-rpath,'+str(temp),'-o',str(counter)],check=True)
subprocess.run([str(counter)],env=dict(os.environ,LD_PRELOAD=str(lib)),check=True)
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py';raw=src.read_bytes();assert sha(raw)=='d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6';s=raw.decode()
a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence').split()]")
a="'HIGHWAY_CITY_STAGE_NORTH115_HOST'";assert s.count(a)==1;s=s.replace(a,"'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_STREET_DAMAGE_HOST_ONLY'")
a="'-Onone','-whole-module-optimization'";assert s.count(a)==1;s=s.replace(a,"'-O','-whole-module-optimization','-num-threads','1'")
a="here/'StageChecks.swift','-o',overlay/'stage'";assert s.count(a)==1;s=s.replace(a,"overlay/'StageChecks.swift','-L',overlay,'-lstreet-count','-Xlinker','-rpath', '-Xlinker',overlay,'-o',overlay/'stage'")
sys.argv=[str(src),*map(str,[graph,temp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(temp/'compile-stage.py'),'__name__':'__main__'})
