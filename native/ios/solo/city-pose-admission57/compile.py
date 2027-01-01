#!/usr/bin/env python3
"""One actual selected48 source-host benchmark binary. Product overlay separate."""
from pathlib import Path
import hashlib,json,os,subprocess,sys
HERE=Path(__file__).resolve().parent
repo,graph,owner,temp=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not temp.exists();temp.mkdir();os.environ['TMPDIR']=str(temp)
sha=lambda b:hashlib.sha256(b).hexdigest();files={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
# Generate exact product overlay into a disposable folder; then add only
# test-specific reference path and same actual accepted Stage handle.
subprocess.run([sys.executable,'-B',str(HERE/'overlay.py'),str(graph),str(temp/'candidate')],check=True)
for n in ('CityAdvancedVehiclePoseBinding.swift','CityVehiclePose.swift'):(temp/n).write_bytes((temp/'candidate'/n).read_bytes())
p=temp/'CityAdvancedVehiclePoseBinding.swift';s=p.read_text();a='    private weak var session:CityVehicleSession?';assert s.count(a)==1;s=s.replace(a,'    static var cpuProbeBaseline=false\n'+a)
a='''    func withAccepted<T>(_ frame:Frame,run:Run,_ read:(CityVehiclePoseFrame)throws->T)throws->T? {
        guard !busy''';assert s.count(a)==1;s=s.replace(a,'''    func withAccepted<T>(_ frame:Frame,run:Run,_ read:(CityVehiclePoseFrame)throws->T)throws->T? {
        if Self.cpuProbeBaseline{return try cpuProbeReference(frame,run:run,read)}
        guard !busy''');p.write_text(s+'\n'+(HERE/'ProbeExtension.swift.txt').read_text())
baseExt=repo/'native/ios/solo/city-product-57/StageHostExtension.swift.txt';raw=baseExt.read_bytes();assert sha(raw)=='61a191c638abd0f424a214e026b0d69c8c456655f4b50c980fc34ab9dcbc41e2'
(temp/'CityPracticeStage.swift').write_bytes((graph/'CityPracticeStage.swift').read_bytes()+b'\n'+raw+b'\n'+(HERE/'StageExtension.swift.txt').read_bytes())
s=(HERE/'Checks.swift.txt').read_text();assert s.count('@@FINGERPRINT@@')==1;(temp/'StageChecks.swift').write_text(s.replace('@@FINGERPRINT@@',(HERE/'Fingerprint.swift.txt').read_text()))
lib=temp/'libpose-count.so';counter=temp/'counter-check';assert sha((HERE/'alloc-count.c').read_bytes())=='ff3307f2fb47c8cfaa1b6e83cbaa96c949a43afc10e9f149513e484a2ca39ba2';assert sha((HERE/'counter-check.c').read_bytes())=='7981bef11a39a848a2556a7fb3f5516c2a2e74ccc9f93c003d6f08e8d3993abb'
subprocess.run(['cc','-O2','-fPIC','-shared',str(HERE/'alloc-count.c'),'-o',str(lib)],check=True)
subprocess.run(['cc','-O2',str(HERE/'counter-check.c'),'-L'+str(temp),'-lpose-count','-Wl,-rpath,'+str(temp),'-o',str(counter)],check=True)
subprocess.run([str(counter)],env=dict(os.environ,LD_PRELOAD=str(lib)),check=True)
src=repo/'native/ios/solo/city-stage-owner-115/compile-stage.py';raw=src.read_bytes();assert sha(raw)=='d5899fe94291ce054da139fe1fde88fa55f1d1e9ee8326f860b5f92747c01bd6';s=raw.decode()
a="NativeCityMapSource.generated CityFullHeightStore').split()]";assert s.count(a)==1;s=s.replace(a,"NativeCityMapSource.generated CityFullHeightStore CityFullGroundSampler CityRouteStopEvidence').split()]")
a="'HIGHWAY_CITY_STAGE_NORTH115_HOST'";assert s.count(a)==1;s=s.replace(a,"'HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION'")
a="'-Onone','-whole-module-optimization'";assert s.count(a)==1;s=s.replace(a,"'-O','-whole-module-optimization','-num-threads','1'")
a="here/'StageChecks.swift','-o',overlay/'stage'";assert s.count(a)==1;s=s.replace(a,"overlay/'StageChecks.swift','-L',overlay,'-lpose-count','-Xlinker','-rpath','-Xlinker',overlay,'-o',overlay/'stage'")
sys.argv=[str(src),*map(str,[graph,temp,repo,owner])]
exec(compile(s,str(src),'exec'),{'__file__':str(temp/'compile-stage.py'),'__name__':'__main__'})
