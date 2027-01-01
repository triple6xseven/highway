#!/usr/bin/env python3
"""One actual Apple offscreen scope41 run, exact hardened graph. No iOS link/package.

Usage: apple-scope41.py [--check-plan] [--qualify-product] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 HEIGHT_ROOT NORTH39 COMBINED41 NORTH_ROUTE NORTH_RECOVERY EAST_ROUTE SOUTH_ROUTE
  default explicit qualification keeps product selection39;
  --qualify-product makes this disposable *test binary only* use exact future 41 product candidate flag and asserts its actual selected factory. No release workflow is modified.
"""
from pathlib import Path
import sys,hashlib,json
HERE=Path(__file__).resolve().parent
GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
ARCHIVE='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
NORTH='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
TAPES=['99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf','07b53c1bf7ee3ae51aee1f717d9d41cd53d5c081a63b4113ec555758f63a2d9e','cde6cd52c27408e5a4ce27758e9f10926a019adb32266eed76b019a7a96544ff','73625df354ea4469c8c74e8401cd5c15cfd42a2860b2e03f36f641db1f872a22']
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a[:120],s.count(a),n);return s.replace(a,b)
def verify_graph(graph):
 f={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(f)==344 and sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())==GRAPH

def make_probe(repo):
 s=pinned(repo/'native/ios/solo/city-asterion-product-drawable/AppleProductSmoke.swift','e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79').decode()
 s=edit(s,'a.count==7','a.count==11')
 s=edit(s,'        let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot)', '''        #if HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE
        let expectedProduct=CityExpandedWorldDomain.extended41
        let domain=CityExpandedWorldDomain.product
        #else
        let expectedProduct=CityExpandedWorldDomain.extended39
        let domain=CityExpandedWorldDomain.extended41
        #endif
        try need(CityExpandedWorldDomain.product == expectedProduct && domain == .extended41 && domain.available,"actual compiled default and explicitly authenticated scope41")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:domain,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))''')
 s=edit(s,'let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot)\n        try need(archive.tileIDs==domain.tileIDs && archive.tileIDs.count==41 && archive.archiveHeightBytes==0 && archive.seekReads==41,"actual selected archive and seekable height")')
 s=edit(s,'CityHeliosProductSession.openDrawablePreview(old.stageAssets,physical:physical)','CityHeliosProductSession.openSelectedDrawablePreview(old.stageAssets,physical:physical,domain:domain)')
 s=edit(s,'ASHLEY_ASTERION_PRODUCT_GPU_PASS','ASHLEY_CITY_SCOPE41_ACTUAL_INITIAL_GPU_PASS')
 s=edit(s,'noPreDisplayInput=true ticks=0 offscreen=true','noPreDisplayInput=true ticks=0 scope=41 compiledDefault=\\(CityExpandedWorldDomain.product.label) futureActivationFlag=\\(expectedProduct == .extended41) offscreen=true')
 # Ensure actual product renderer is released after synchronous terminal
 # retirement. The unchanged helper reads shared target buffers later.
 start=s.index('        func words(_ b:MTLBuffer)->[UInt32]{');end=s.index('        let rgba=words(readback)',start);reader=s[start:end];s=s[:start]+s[end:]
 marker='        // Actual product (not the qualificationForMetalTest constructor).';s=edit(s,marker,reader+'        try autoreleasepool {\n'+marker)
 # Swift actor inheritance for these small synchronous local helper closures.
 for name in ('library','makeGPU','target'):
  old='        func '+name+'(';new='        @MainActor func '+name+'(';s=edit(s,old,new)
 assert s.endswith('    }\n}\n');return s[:-8]+'        }\n'+(HERE/'AppleScope41Tail.swift.txt').read_text()

def main():
 args=sys.argv[1:];check='--check-plan' in args;future='--qualify-product' in args;args=[a for a in args if a not in ('--check-plan','--qualify-product')]
 if args[:1]==['--emit-probe']:
  assert len(args)==3;Path(args[2]).write_text(make_probe(Path(args[1]).resolve()));return
 assert len(args)==13,len(args)
 repo,owner,graph,registry,facades,damage,height,north,combined,nRoute,nRecovery,eRoute,sRoute=map(lambda p:Path(p).resolve(),args)
 verify_graph(graph)
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py';script=pinned(P,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 hb=pinned(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a');hj=pinned(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 nb=pinned(north,NORTH);cb=pinned(combined,ARCHIVE);a=json.loads(cb)
 assert len(nb)==777003 and len(cb)==821448 and a['schema']==8 and len(a['tiles'])==41 and len(a['staticRecords'])==172 and len(a['streetRecords'])==1519
 for p,h in zip((nRoute,nRecovery,eRoute,sRoute),TAPES):pinned(p,h)
 flag='HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE' if future else 'HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION'
 def change(a,b):
  nonlocal script
  script=edit(script,a,b)
 change('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{GRAPH}"')
 change('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==344 and overlay.digest(files)==GRAPH')
 change('read(route,"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293")',f'read(route,"{TAPES[0]}")')
 change('"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]','"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE","'+flag+'"]')
 change('        physical.mkdir()','        physical.mkdir()\n        hp=d/"CityFullHeightStoreV1";hp.mkdir()\n        (hp/"height.bin").write_bytes(HEIGHT_BIN);(hp/"height.json").write_bytes(HEIGHT_JSON)\n        (physical/"terrain-asterion-39.json").write_bytes(NORTH_BYTES)\n        (physical/"terrain-asterion-41.json").write_bytes(COMBINED_BYTES)')
 change('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFullHeightStore.swift","CityFullGroundSampler.swift","CityRouteStopEvidence.swift","NativeCityMap.swift","NativeCityMapSource.generated.swift"}')
 change('ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()','ext=SCOPE_EXTENSION')
 change('probe.write_text(probe_source())','probe.write_text(SCOPE_PROBE)')
 change('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,N_RECOVERY,E_ROUTE,S_ROUTE)''')
 change('ASHLEY_APPLE_STAGE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} noMetal=true noIPA=true', 'ASHLEY_CITY_SCOPE41_APPLE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} archiveSHA='+ARCHIVE+' testFlag='+flag+' oneBuild=true noMetal=true noIPA=true')
 sys.argv=[str(P),*(['--check-plan'] if check else []),*map(str,[owner,graph,registry,facades,damage,nRoute])]
 ext=(HERE/'AppleScope41Extension.swift.txt').read_text();probe=make_probe(repo)
 env={'__file__':str(P),'__name__':'__main__','HEIGHT_BIN':hb,'HEIGHT_JSON':hj,'NORTH_BYTES':nb,'COMBINED_BYTES':cb,'N_RECOVERY':nRecovery,'E_ROUTE':eRoute,'S_ROUTE':sRoute,'SCOPE_EXTENSION':ext,'SCOPE_PROBE':probe}
 exec(compile(script,str(P),'exec'),env)
if __name__=='__main__':main()
