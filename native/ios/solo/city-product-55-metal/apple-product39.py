"""Actual Apple offscreen CURRENT product55 source graph. Initial actual
product render/no pre-display permit, then physical qualification of default
Orbital route+Recover on same scoped owner and current Metal renderer.
No link, package, display or signing.
Usage: [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE HEIGHT_ROOT NORTH39 RECOVERY
"""
from pathlib import Path
import tempfile,sys,hashlib,importlib.util
HERE=Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a,s.count(a));return s.replace(a,b)
def source(repo):
 p=repo/'native/ios/solo/city-asterion-product-drawable/AppleProductSmoke.swift'
 s=pinned(p,'e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79').decode()
 s=edit(s,'a.count==7','a.count==9')
 s=edit(s,'CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:CityExpandedWorldDomain.product,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))')
 s=edit(s,'let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot)\n        try need(archive.tileIDs.count==39 && archive.archiveHeightBytes==0 && archive.seekReads==39 && CityExpandedWorldDomain.product == .extended39,"actual selected bundle scope39")')
 s=edit(s,'CityHeliosProductSession.openDrawablePreview(old.stageAssets,physical:physical)','CityHeliosProductSession.openSelectedDrawablePreview(old.stageAssets,physical:physical,domain:CityExpandedWorldDomain.product)')
 s=edit(s,'ASHLEY_ASTERION_PRODUCT_GPU_PASS','ASHLEY_CITY_PRODUCT39_ACTUAL_INITIAL_GPU_PASS')
 assert s.endswith('    }\n}\n')
 return s[:-8]+(HERE/'AppleProduct39Tail.swift.txt').read_text()
def main():
 check=sys.argv[1:2]==['--check-plan']
 args=sys.argv[2:] if check else sys.argv[1:]
 assert len(args)==10
 repo,owner,graph,registry,facades,damage,route,height,north,recovery=map(lambda p:Path(p).resolve(),args)
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py'
 script=pinned(P,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 spec=importlib.util.spec_from_file_location('checkedProduct',HERE.parent/'city-product-55'/'verify-product.py');utility=importlib.util.module_from_spec(spec);spec.loader.exec_module(utility);utility.verify_graph(graph)
 hb=pinned(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
 hj=pinned(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 nb=utility.archive_bytes(north)
 pinned(route,'99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf')
 pinned(recovery,'07b53c1bf7ee3ae51aee1f717d9d41cd53d5c081a63b4113ec555758f63a2d9e')
 def change(a,b):
  nonlocal script
  script=edit(script,a,b)
 change('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{utility.GRAPH}"')
 change('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==344 and overlay.digest(files)==GRAPH')
 change('read(route,"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293")','read(route,"99a700d1d134503bc79a11b6d0ce64affddce667418eca03305583f680a1caaf")')
 change('"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]','"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE"]')
 change('        physical.mkdir()','        physical.mkdir()\n        hp=d/"CityFullHeightStoreV1";hp.mkdir()\n        (hp/"height.bin").write_bytes(HEIGHT_BIN);(hp/"height.json").write_bytes(HEIGHT_JSON)\n        (physical/"terrain-asterion-39.json").write_bytes(NORTH)')
 change('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFullHeightStore.swift","CityFullGroundSampler.swift","CityRouteStopEvidence.swift","NativeCityMap.swift","NativeCityMapSource.generated.swift"}')
 change('ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()','ext=PRODUCT_EXTENSION')
 change('probe.write_text(probe_source())','probe.write_text(PRODUCT_PROBE)')
 change("""        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)""","""        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,RECOVERY)""")
 sys.argv=[str(P),*(['--check-plan'] if check else []),*map(str,[owner,graph,registry,facades,damage,route])]
 env={'__file__':str(P),'__name__':'__main__','HEIGHT_BIN':hb,'HEIGHT_JSON':hj,'NORTH':nb,'RECOVERY':recovery,
      'PRODUCT_EXTENSION':(HERE/'AppleProduct39Extension.swift.txt').read_text(),'PRODUCT_PROBE':source(repo)}
 exec(compile(script,str(P),'exec'),env)
if __name__=='__main__':main()
