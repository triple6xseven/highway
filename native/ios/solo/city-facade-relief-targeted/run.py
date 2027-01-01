"""One actual targeted Apple A/O/B facade material relief diagnostic on exact product41 graph.
Usage: run.py [--check-plan] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 HEIGHT_ROOT NORTH39 COMBINED41 OLD_ROUTE OUT
No product activation or IPA. The established product graph and 13 original shader libraries are pinned.
"""
from pathlib import Path
import sys,os,hashlib,json,platform,subprocess
sys.dont_write_bytecode=True;os.environ['PYTHONDONTWRITEBYTECODE']='1'
from probe import source,edit
from shader import prepare,MAP
HERE=Path(__file__).resolve().parent
GRAPH='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
ARCHIVE='3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69'
NORTH='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
def sha(b):return hashlib.sha256(b).hexdigest()
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def main():
 args=sys.argv[1:];check=args[:1]==['--check-plan'];args=args[1:] if check else args
 assert len(args)==11,__doc__
 assert check or platform.system()=='Darwin','actual Apple Metal required'
 repo,owner,graph,registry,facades,damage,height,north,combined,route,out=map(lambda p:Path(p).resolve(),args)
 assert not out.exists()
 files={p.name:sha(p.read_bytes()) for p in graph.iterdir()};assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())==GRAPH
 p=repo/'native/ios/solo/city-stage-latency/apple-profile.py';s=pinned(p,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 hb=pinned(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a');hj=pinned(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 nb=pinned(north,NORTH);cb=pinned(combined,ARCHIVE);a=json.loads(cb)
 assert len(nb)==777003 and len(cb)==821448 and a['schema']==8 and len(a['tiles'])==41 and len(a['staticRecords'])==172 and len(a['streetRecords'])==1519
 ext=pinned(repo/'native/ios/solo/city-product-56-metal/AppleScope41Extension.swift.txt','3b2cc4f21aaac89873586d37ac5ff15fd96f4c26185b21c583ff654ff9ed57aa').decode()
 probe=source(repo)
 def change(a,b):
  nonlocal s
  s=edit(s,a,b)
 change('import hashlib\nimport importlib.util','import hashlib\nimport json\nimport importlib.util')
 change('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{GRAPH}"')
 change('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==344 and overlay.digest(files)==GRAPH')
 change('owner, graph, registry, facades, damage, route =','owner, graph, registry, facades, damage, route, result =')
 change('"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]','"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE"]')
 change('        physical.mkdir()','        physical.mkdir()\n        hp=d/"CityFullHeightStoreV1";hp.mkdir()\n        (hp/"height.bin").write_bytes(HEIGHT_BIN);(hp/"height.json").write_bytes(HEIGHT_JSON)\n        (physical/"terrain-asterion-39.json").write_bytes(NORTH_BYTES)\n        (physical/"terrain-asterion-41.json").write_bytes(COMBINED_BYTES)')
 change('''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER''','''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER
        extraShaders,privateOwner,privateScene,mapPath=RELIEF_PREPARE(shader_paths["Buildings"][0],d/"GeneratedPreviewAssets",d)
        assert len(extraShaders)==3
        identities={"baseGraph":GRAPH,"archiveSHA":ARCHIVE_SHA,"sourceResourcePlan":RESOURCE,"originalShaderPlan":SHADER,"originalBuildingSHA":hashlib.sha256(shader_paths["Buildings"][0].read_bytes()).hexdigest(),"originalTerrainSHA":hashlib.sha256(shader_paths["Terrain"][0].read_bytes()).hexdigest(),"atlasSHA":hashlib.sha256(mapPath.read_bytes()).hexdigest(),"privateOwnerSHA":hashlib.sha256(privateOwner.read_bytes()).hexdigest(),"privateSceneSHA":hashlib.sha256(privateScene.read_bytes()).hexdigest(),"extraShaderSHA":{n:hashlib.sha256(paths[0].read_bytes()).hexdigest() for n,paths in extraShaders.items()},"probeSHA":hashlib.sha256(RELIEF_PROBE.encode()).hexdigest()}
        shader_paths.update(extraShaders)
        assert identities["atlasSHA"]==EXPECTED_MAP and identities["originalTerrainSHA"]=="efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146"
        if not check_plan:
            candidate=extraShaders["BuildingsRelief"][0]
            run("xcrun","--sdk","iphoneos","metal","-std=metal3.0","-mios-version-min=16.0","-fno-fast-math","-c",candidate,"-o",d/"relief-ios.air")
            run("xcrun","--sdk","iphoneos","metallib",d/"relief-ios.air","-o",d/"relief-ios.metallib")
            compat=load("reliefCompat16",HERE.parent/"metal-deployment-hotfix/compat.py")
            identities["candidateIOS16AIR"]=compat.verify_metal((d/"relief-ios.metallib").read_bytes())''')
 change('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFullHeightStore.swift","CityFullGroundSampler.swift","CityRouteStopEvidence.swift","NativeCityMap.swift","NativeCityMapSource.generated.swift"}')
 change('ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()','ext=SCOPE_EXTENSION')
 change('            selected.append(p)','            if n=="CityBuildingsVisualMetal.swift":p=privateOwner\n            if n=="CityAsterionSceneMetal.swift":p=privateScene\n            selected.append(p)')
 change('probe.write_text(probe_source())','probe.write_text(RELIEF_PROBE)')
 change('''        if check_plan:
            print(f"ASHLEY_APPLE_STAGE_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} noMetal=true noIPA=true",flush=True)
            return''','''        if check_plan:
            run("swiftc","-frontend","-parse",privateOwner,privateScene,probe)
            print("FACADE_RELIEF_TARGET_SOURCE_IDENTITIES "+json.dumps(identities,sort_keys=True),flush=True)
            print(f"FACADE_RELIEF_TARGET_PLAN_PASS graphSHA={GRAPH} resources={len(full)} shaders={len(shader_paths)} macSwift={len(selected)} ticks=10252 draws=44 noMetal=true noIPA=true",flush=True)
            return''')
 change('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        result.mkdir()
        identities["macLibrarySHA"]={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(maclibs.glob("*.metallib"))}
        (result/"identities.json").write_text(json.dumps(identities,sort_keys=True,indent=2)+"\\n")
        log=result/"capture.log"
        with log.open("w") as stream:
            subprocess.run(list(map(str,[d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,mapPath,result/"frames"])),stdout=stream,check=True)
        run(sys.executable,COMPARE,result)''')
 sys.argv=[str(p),*(['--check-plan'] if check else []),*map(str,[owner,graph,registry,facades,damage,route,out])]
 env={'__file__':str(p),'__name__':'__main__','HEIGHT_BIN':hb,'HEIGHT_JSON':hj,'NORTH_BYTES':nb,'COMBINED_BYTES':cb,'ARCHIVE_SHA':ARCHIVE,'SCOPE_EXTENSION':ext,'RELIEF_PROBE':probe,'RELIEF_PREPARE':lambda orig,res,d:prepare(repo,owner,graph,orig,res,d),'EXPECTED_MAP':MAP,'COMPARE':HERE/'compare.py'}
 exec(compile(s,str(p),'exec'),env)
if __name__=='__main__':main()
