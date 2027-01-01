#!/usr/bin/env python3
"""One actual selected-product 48 Apple offscreen proof. No app link/IPA/CI.
Usage [--check-plan] [--baseline-only] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 HEIGHT_ROOT NORTH39 COMBINED41 WAVE48 EAST_CLEAN SOUTH206 SOUTH208209 EAST_TRAFFIC SOUTH_URN
Without --baseline-only, compile exact root light-prop *independent source qualification* on the selected 48 product graph; not a shipping feature grant.
"""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE_GRAPH='9f6ed7af312e97b95f0a7a3613521766e521e4ea2b99d6b1f19277994da6ccd5'
LIGHT_GRAPH='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
WAVE='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
COMBINED='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
NORTH='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
TAPES=['21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad','c93c842239266192224a382aa7ee224960aeeb6e08d7d72a3f81e0c2e828c0c1','c83a8488aa8750b7c992d5a0bf0a184fc0ac0ebd3b3d97ad058dfed8d426fa7d','bd2fabd2f53c854ab070163ffc8a8af5b6f4a32d329519047840e72bc2f8bb1f','095f069826bfe2708b95ca86a983452fed3e5cb9fe074f498bd9cf1505cfddd0']
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a[:120],s.count(a),n);return s.replace(a,b)
def verify_graph(graph,expected):
 f={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(f)==344 and sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())==expected

def main():
 args=sys.argv[1:];check='--check-plan'in args;light='--baseline-only'not in args;args=[a for a in args if a not in ('--check-plan','--baseline-only')];assert len(args)==15,len(args)
 repo,owner,graph,registry,facades,damage,height,north,combined,wave,east,sw206,sw208,eastTraffic,urn=map(lambda p:Path(p).resolve(),args)
 G=LIGHT_GRAPH if light else BASE_GRAPH;verify_graph(graph,G)
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py';script=pinned(P,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 hb=pinned(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a');hj=pinned(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 nb=pinned(north,NORTH);cb=pinned(combined,COMBINED);wb=pinned(wave,WAVE);a=json.loads(wb);assert len(nb)==777003 and len(cb)==821448 and len(wb)==970553 and a['schema']==9 and len(a['tiles'])==48 and len(a['staticRecords'])==194 and len(a['streetRecords'])==1797
 for p,h in zip((east,sw206,sw208,eastTraffic,urn),TAPES):pinned(p,h)
 flag='HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE';lightFlag=',"HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION"'if light else ''
 def change(a,b):
  nonlocal script
  script=edit(script,a,b)
 change('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{G}"')
 change('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==344 and overlay.digest(files)==GRAPH')
 change('read(route,"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293")',f'read(route,"{TAPES[0]}")')
 change('"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]','"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE","'+flag+'"'+lightFlag+']')
 change('        physical.mkdir()','        physical.mkdir()\n        hp=d/"CityFullHeightStoreV1";hp.mkdir()\n        (hp/"height.bin").write_bytes(HEIGHT_BIN);(hp/"height.json").write_bytes(HEIGHT_JSON)\n        (physical/"terrain-asterion-39.json").write_bytes(NORTH_BYTES)\n        (physical/"terrain-asterion-41.json").write_bytes(COMBINED_BYTES)\n        (physical/"terrain-asterion-48.json").write_bytes(WAVE_BYTES)')
 change('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFullHeightStore.swift","CityFullGroundSampler.swift","CityRouteStopEvidence.swift","NativeCityMap.swift","NativeCityMapSource.generated.swift"}')
 change('ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()','ext=SCOPE_EXTENSION')
 change('probe.write_text(probe_source())','probe.write_text(SCOPE_PROBE)')
 change('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,SW206,SW208,EAST_TRAFFIC,URN)''')
 change('ASHLEY_APPLE_STAGE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} noMetal=true noIPA=true','ASHLEY_CITY_SCOPE48_APPLE_PLAN_PASS exactSelectedGraph={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} archiveSHA='+WAVE+' selectedFlag='+flag+' lightQualification='+str(light).lower()+' oneBuild=true noMetal=true noIPA=true')
 sys.argv=[str(P),*(['--check-plan'] if check else []),*map(str,[owner,graph,registry,facades,damage,east])]
 ext=pinned(HERE/'AppleScope48Extension.swift.txt','1bcd11213b95a6abf08b7b9d238de588a3b8e6b2716659576aa3d6b0117f9cd4').decode();probe=pinned(HERE/'AppleScope48.swift','a857b1554e4d466ec078456dfa628999ab16797b7e3809c923b3ffb8e5c8322f').decode()
 env={'__file__':str(P),'__name__':'__main__','HEIGHT_BIN':hb,'HEIGHT_JSON':hj,'NORTH_BYTES':nb,'COMBINED_BYTES':cb,'WAVE_BYTES':wb,'SW206':sw206,'SW208':sw208,'EAST_TRAFFIC':eastTraffic,'URN':urn,'SCOPE_EXTENSION':ext,'SCOPE_PROBE':probe}
 exec(compile(script,str(P),'exec'),env)
if __name__=='__main__':main()
