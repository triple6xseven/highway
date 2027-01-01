#!/usr/bin/env python3
"""Private one-compile Apple offscreen A/A and A/B road candidate probe.
Usage [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 HEIGHT_ROOT NORTH39 COMBINED41 NORTH_ROUTE NORTH_RECOVERY OUT
No CI, app link/IPA or product settings change. Requires actual macOS Apple Metal for runtime.
"""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
ARCHIVE='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
NORTH='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
ROUTE='99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf';RECOVERY='07b53c1bf7ee3ae51aee1f717d9d41cd53d5c081a63b4113ec555758f63a2d9e'
MSL='b1e6fe5006f371fe03c9aea087874cfef506a0cb1ec1dc4b7071909bbeba96ae';MASK='32bb67db98607ca8183048f3a2082356d49507c85c057e1e65c6e4242cebbeb7'
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a[:120],s.count(a),n);return s.replace(a,b)
def main():
 args=sys.argv[1:];check='--check-plan'in args;args=[a for a in args if a!='--check-plan'];assert len(args)==12,len(args)
 repo,owner,graph,registry,facades,damage,height,north,combined,nRoute,nRecovery,out=map(lambda p:Path(p).resolve(),args)
 f={p.name:sha(p.read_bytes())for p in graph.iterdir()};assert len(f)==344 and sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())==GRAPH
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py';script=pinned(P,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 hb=pinned(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a');hj=pinned(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 nb=pinned(north,NORTH);cb=pinned(combined,ARCHIVE);a=json.loads(cb);assert len(nb)==777003 and len(cb)==821448 and len(a['tiles'])==41 and len(a['staticRecords'])==172 and len(a['streetRecords'])==1519
 pinned(nRoute,ROUTE);pinned(nRecovery,RECOVERY)
 def change(a,b):
  nonlocal script
  script=edit(script,a,b)
 change('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{GRAPH}"')
 change('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==344 and overlay.digest(files)==GRAPH')
 change('read(route,"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293")',f'read(route,"{ROUTE}")')
 change('"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]','"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE"]')
 change('        physical.mkdir()','        physical.mkdir()\n        hp=d/"CityFullHeightStoreV1";hp.mkdir()\n        (hp/"height.bin").write_bytes(HEIGHT_BIN);(hp/"height.json").write_bytes(HEIGHT_JSON)\n        (physical/"terrain-asterion-39.json").write_bytes(NORTH_BYTES)\n        (physical/"terrain-asterion-41.json").write_bytes(COMBINED_BYTES)')
 change('        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER','''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER
        assert len(shader_paths["Terrain"])==1
        candidate=d/"TerrainDryAggregate.metal";mask=d/"TerrainDryAggregateMask.metal"
        run(sys.executable,OVERLAY,shader_paths["Terrain"][0],candidate)
        run(sys.executable,MASK_SCRIPT,candidate,mask)
        assert hashlib.sha256(candidate.read_bytes()).hexdigest()==CANDIDATE_SHA and hashlib.sha256(mask.read_bytes()).hexdigest()==MASK_SHA
        shader_paths["TerrainDryAggregate"]=[candidate];shader_paths["TerrainDryAggregateMask"]=[mask]
        if not check_plan:
            # Independently SDK-compile the actual candidate, not the mask diagnostic.
            air=d/"RoadCandidate-iOS16.air"
            run("xcrun","--sdk","iphoneos","metal","-std=metal3.0","-mios-version-min=16.0","-fno-fast-math","-c",candidate,"-o",air)
            run("xcrun","--sdk","iphoneos","metallib",air,"-o",d/"RoadCandidate-iOS16.metallib")''')
 change('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFullHeightStore.swift","CityFullGroundSampler.swift","CityRouteStopEvidence.swift","NativeCityMap.swift","NativeCityMapSource.generated.swift"}')
 change('ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()','ext=ROAD_EXTENSION')
 change('probe.write_text(probe_source())','probe.write_text(ROAD_PROBE)')
 change('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,RECOVERY_ROUTE,OUT)''')
 change('ASHLEY_APPLE_STAGE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} noMetal=true noIPA=true','ROAD_APPLE_PAIR_PLAN_PASS exactGraph={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} candidateSHA='+MSL+' maskSHA='+MASK+' oneBuild=true noMetal=true noIPA=true')
 sys.argv=[str(P),*(['--check-plan'] if check else []),*map(str,[owner,graph,registry,facades,damage,nRoute])]
 ext=pinned(HERE/'AppleRoadExtension.swift.txt','3b2cc4f21aaac89873586d37ac5ff15fd96f4c26185b21c583ff654ff9ed57aa').decode();probe=pinned(HERE/'AppleRoadProbe.swift','2c0ad7f9088c2c28cba892f8d33d04aa86dea1fcc8226e71ac867de9b2b17907').decode()
 env={'__file__':str(P),'__name__':'__main__','HEIGHT_BIN':hb,'HEIGHT_JSON':hj,'NORTH_BYTES':nb,'COMBINED_BYTES':cb,'RECOVERY_ROUTE':nRecovery,'ROAD_EXTENSION':ext,'ROAD_PROBE':probe,'OVERLAY':HERE.parent/'overlay-road.py','MASK_SCRIPT':HERE.parent/'make-road-mask.py','CANDIDATE_SHA':MSL,'MASK_SHA':MASK,'OUT':out}
 exec(compile(script,str(P),'exec'),env)
if __name__=='__main__':main()
