#!/usr/bin/env python3
"""One actual Build57 City route paired exact terrain vertex specialization, no CI/IPA."""
from pathlib import Path
import tempfile,sys,hashlib,importlib.util,json,platform,os,subprocess
os.environ['PYTHONDONTWRITEBYTECODE']='1';sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def load(n,p):
 sp=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(sp);sp.loader.exec_module(m);return m
def pinned(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def main():
 check=sys.argv[1:2]==['--check-plan'];args=sys.argv[2:] if check else sys.argv[1:]
 assert len(args)==12
 assert check or platform.system()=='Darwin','actual Apple Metal required'
 repo,owner,graph,registry,facades,damage,height,north,combined,wave,route,out=map(lambda p:Path(p).resolve(),args)
 assert not out.exists()
 files={p.name:p.read_bytes() for p in graph.iterdir()}
 old=digest(files);assert old=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f' and len(files)==344,'exact selected Build57 graph'
 overlay=load('zero_overlay',HERE/'zero-overlay.py')
 files['CityTerrainContextMetal.swift']=overlay.owner(files['CityTerrainContextMetal.swift'])
 files['CityTerrainZeroCertificate.swift']=(HERE/'CityTerrainZeroCertificate.swift').read_bytes()
 files['CityAsterionSceneMetal.swift']=overlay.scene(files['CityAsterionSceneMetal.swift'])
 probe=load('zero_probe',HERE/'probe.py')
 p=repo/'native/ios/solo/city-stage-latency/apple-profile.py';src=pinned(p,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 ext=pinned(repo/'native/ios/solo/city-product-57/apple/AppleScope48Extension.swift.txt','1bcd11213b95a6abf08b7b9d238de588a3b8e6b2716659576aa3d6b0117f9cd4').decode()
 hb=pinned(height/'height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a')
 hj=pinned(height/'height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')
 nb=pinned(north,'df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22')
 cb=pinned(combined,'3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69')
 wb=pinned(wave,'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949')
 pinned(route,'21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad')
 def edit(a,b):
  nonlocal src
  assert src.count(a)==1,a[:150];src=src.replace(a,b,1)
 edit('GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{digest(files)}"')
 edit('assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==345 and overlay.digest(files)==GRAPH')
 edit('read(route,"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293")','read(route,"21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad")')
 edit('owner, graph, registry, facades, damage, route =','owner, graph, registry, facades, damage, route, result =')
 edit('"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE"]','"HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE","HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE","HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION"]')
 edit('        physical.mkdir()','        physical.mkdir()\n        hp=d/"CityFullHeightStoreV1";hp.mkdir()\n        (hp/"height.bin").write_bytes(HEIGHT_BIN);(hp/"height.json").write_bytes(HEIGHT_JSON)\n        (physical/"terrain-asterion-39.json").write_bytes(NORTH_BYTES)\n        (physical/"terrain-asterion-41.json").write_bytes(COMBINED_BYTES)\n        (physical/"terrain-asterion-48.json").write_bytes(WAVE_BYTES)')
 edit('        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityFullHeightStore.swift","CityFullGroundSampler.swift","CityRouteStopEvidence.swift","NativeCityMap.swift","NativeCityMapSource.generated.swift","CityTerrainZeroCertificate.swift"}')
 edit('ext=read(ADMISSION/"AppleQualificationExtension.swift.txt","45d933b686b83620fa638071ff508f2098c0a6da20995837222ca65e774303ab").decode()','ext=SCOPE_EXTENSION')
 edit('probe.write_text(probe_source())','probe.write_text(ZERO_PROBE())')
 edit('''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER''','''        assert len(shader_paths)==13 and plan.sha(plan.canonical(shader_rows))==SHADER
        original=shader_paths["Terrain"][0].read_bytes()
        assert plan.sha(original)=="efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146"
        candidate=d/"TerrainZero.metal";candidate.write_bytes(ZERO_SHADER())
        assert candidate.read_bytes().startswith(original)
        shader_paths["TerrainZero"]=[candidate]
        print("TERRAIN_ZERO_SHADER",plan.sha(candidate.read_bytes()),flush=True)
        if not check_plan:
            run("xcrun","--sdk","iphoneos","metal","-std=metal3.0","-mios-version-min=16.0","-fno-fast-math","-c",candidate,"-o",d/"terrain-zero-ios.air")
            run("xcrun","--sdk","iphoneos","metallib",d/"terrain-zero-ios.air","-o",d/"terrain-zero-ios.metallib")
            print("TERRAIN_ZERO_IOS16_SHADER_COMPILED actualAppleSDK=true physicalDevice=false",flush=True)''')
 edit('''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        result.mkdir()
        log=result/"terrain-zero.log"
        with log.open("w") as stream:
            subprocess.run(list(map(str,[d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route,result/"frames"])),stdout=stream,check=True)
        run(sys.executable,ZERO_COMPARE,result/"frames",log)''')
 def shader():
  return pinned(HERE/'TerrainZero.metal','2334e2c06fd01e1636bf1370c539dd192f57b4f5bd5bb223d6c3a35c2a81c699')
 with tempfile.TemporaryDirectory(prefix='hwy-terrain-zero-graph-') as name:
  g=Path(name)
  for n,b in files.items():(g/n).write_bytes(b)
  sys.argv=[str(p),*(['--check-plan'] if check else []),*map(str,[owner,g,registry,facades,damage,route,out])]
  print(f'TERRAIN_ZERO_GRAPH pinned={old} diagnostic={digest(files)} sources={len(files)} noProductChange=true')
  env={'__file__':str(p),'__name__':'__main__','ZERO_PROBE':lambda:probe.source(repo),'ZERO_SHADER':shader,'ZERO_COMPARE':HERE/'compare.py',
       'HEIGHT_BIN':hb,'HEIGHT_JSON':hj,'NORTH_BYTES':nb,'COMBINED_BYTES':cb,'WAVE_BYTES':wb,'SCOPE_EXTENSION':ext}
  exec(compile(src,str(p),'exec'),env)
if __name__=='__main__':main()
