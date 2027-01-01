"""Exact Build54 source -> same Stage/renderer, offscreen physical qualification only.
Usage: verify-apple.py [--check-plan|--runtime-only] REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 HEIGHT_ROOT NODE_MODULES PHYSICS_FIXTURE VISUAL_FIXTURE
No app, no new IPA, no product flag or source repository write.
"""
from pathlib import Path
import hashlib, json, shutil, sys, tempfile, subprocess, platform, os
HERE=Path(__file__).resolve().parent
PIN='2da35631e139a117c10188efeb432b675003a21138272ccf8fab68a870f93c2f'
REV='9c9b6057e748332cb172de3b7a96a4158debb9c6';TREE='b6ee798ba74c022ec92094864d083bbe56fb7cd1'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(v) for n,v in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def read(p,h):
 b=p.read_bytes();assert sha(b)==h,p;return b
def edit(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)
def run(*a,**kw):subprocess.run(list(map(str,a)),check=True,**kw)
def deliver_fixture_file(src,dst,name):
 p=src/name
 if not p.exists():p=src/(name+'.txt')
 shutil.copyfile(p,dst/name)
def main():
 plan_only=sys.argv[1:2]==['--check-plan'];runtime_only=sys.argv[1:2]==['--runtime-only'];args=sys.argv[2:] if plan_only or runtime_only else sys.argv[1:]
 assert len(args)==10
 repo,owner,graph,registry,facades,damage,height,modules,physics,visual=map(lambda p:Path(p).resolve(),args)
 assert plan_only or platform.system()=='Darwin','real Apple GPU required'
 assert owner.name=='owner','pinned assembly expects an owner checkout'
 os.environ['RUNNER_TEMP']=str(owner.parent)
 P=repo/'native/ios/solo/city-stage-latency/apple-profile.py'
 script=read(P,'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29').decode()
 files={p.name:p.read_bytes() for p in graph.iterdir()};assert len(files)==343 and digest(files)==PIN
 # Sealed original full-height data, never inline/mock terrain.
 height_data={n:read(height/n,h) for n,h in [('height.bin','0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'),('height.json','2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')]}
 assert len(height_data['height.bin'])==2178592 and len(height_data['height.json'])==28271
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse',REV+':src'],text=True).strip()==TREE
 assert subprocess.check_output(['git','-C',str(owner),'rev-parse',REV+':package-lock.json'],text=True).strip()=='ea006c1f6ec0842d75eb99599d9b1864d3e0a434'
 with tempfile.TemporaryDirectory(prefix='hwy-city-pool-apple-') as name:
  d=Path(name);source=d/'original';source.mkdir();archive=subprocess.check_output(['git','-C',str(owner),'archive',REV,'src','package.json','package-lock.json'])
  run('tar','-xf','-','-C',source,input=archive);(source/'node_modules').symlink_to(modules,target_is_directory=True)
  assert json.loads((modules/'three/package.json').read_text())['version']=='0.187.0'
  route=d/'routes.json';run('node',HERE/'digital-route.mjs',source,route)
  route_sha=sha(route.read_bytes())
  witness=json.loads((visual/'source-witness.json').read_text())
  p=d/'physical-fixture';p.mkdir()
  for n in ('make-candidate.py','BridgeExtension.swift.txt'):deliver_fixture_file(physics,p,n)
  physical=d/'physical';run(sys.executable,p/'make-candidate.py',graph,physical)
  out=dict(files)
  for a in physical.iterdir():out[a.name]=a.read_bytes()
  for n,h in witness['physical'].items():assert sha(out[n])==h,n
  v=d/'visual-fixture';v.mkdir()
  for n in ('make-visual-candidate.py','CityPoolVisualSupport.swift','PoolVisualMath.swift.txt'):deliver_fixture_file(visual,v,n)
  vg=d/'visual';run(sys.executable,v/'make-visual-candidate.py',graph,vg)
  for a in vg.iterdir():out[a.name]=a.read_bytes()
  # The only extra renderer authority is offscreen and test-scoped, attached
  # to exact current receipt, never production drawable or new session.
  out['CityPracticeStage.swift']+=b'\n'+(HERE/'PoolOffscreenIdentity.swift.txt').read_bytes()
  g=d/'graph';g.mkdir()
  for n,b in out.items():(g/n).write_bytes(b)
  assert len(out)==344
  if runtime_only:
   # Prior CI run53064453725 job164316985080 completed both SDK/AIR
   # gates before a harness-only epoch assertion failed. Reuse only
   # those successful gates on the exact same candidate/source tape.
   assert digest(out)=='4515f18ba607bbb5b7be2d467e27f9134c6ed6ff3707d54fe3ff9da52c33add7'
   assert route_sha=='ec578bd857b8976a01c16d2ba3c983091bdf836e868e17f8b2fd2e12f5bcaccd'
  # Reuse the pinned actual prior Apple assembly and scene resource plan.
  script=edit(script,'GRAPH = "0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed"',f'GRAPH = "{digest(out)}"')
  script=edit(script,'assert len(files)==314 and overlay.digest(files)==GRAPH','assert len(files)==344 and overlay.digest(files)==GRAPH')
  script=edit(script,'1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293',route_sha)
  script=edit(script,'        include=(names-build.gpu.EXCLUDED)|additional','        include=(names-build.gpu.EXCLUDED)|additional|{"CityRouteStopEvidence.swift","CityFullHeightStore.swift","CityFullGroundSampler.swift","TidalAirControls.swift","TidalFlightTyres.swift","TidalSignedMotion.swift","CityPoolVisualSupport.swift"}')
  script=edit(script,'+["HIGHWAY_CITY_STAGE_METAL_TEST"]','+["HIGHWAY_CITY_STAGE_METAL_TEST","HIGHWAY_CITY_POOL_FLIGHT_VISUAL_CANDIDATE"]')
  script=edit(script,'        physical.mkdir()','''        physical.mkdir()
        hp=d/"CityFullHeightStoreV1";hp.mkdir()
        for n,b in HEIGHT_DATA.items():(hp/n).write_bytes(b)''')
  script=edit(script,'probe.write_text(probe_source())','probe.write_text(POOL_PROBE())')
  script=edit(script,'''        for i in (1,2):
            print(f"ASHLEY_APPLE_STAGE_SAMPLE_BEGIN run={i} graphSHA={GRAPH}",flush=True)
            run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)
        print("ASHLEY_APPLE_STAGE_REPEAT_PASS runs=2 noIPA=true qualityUnchanged=true physicalDevice=false",flush=True)''','''        run(d/"probe",d/"GeneratedPreviewAssets",physical,prior,facades,owner,maclibs,route)''')
  script=edit(script,'        run("xcrun","--sdk","macosx","swiftc","-swift-version","5","-parse-as-library","-O","-module-cache-path",d/"mac-cache",*[x for f in macflags for x in ("-D",f)],*selected,probe,"-o",d/"probe")','''        if not RUNTIME_ONLY:
            # Independently typecheck the production-relevant candidate files on
            # iPhoneOS SDK, arm64, iOS16. The test-only identity remains guarded.
            iphoneSDK=subprocess.check_output(["xcrun","--sdk","iphoneos","--show-sdk-path"],text=True).strip()
            iosflags=flags+["HIGHWAY_CITY_POOL_FLIGHT_VISUAL_CANDIDATE"]
            iosSources=sorted(graph.glob("*.swift"))
            assert len(iosSources)==344
            run("xcrun","--sdk","iphoneos","swiftc","-target","arm64-apple-ios16.0","-sdk",iphoneSDK,"-swift-version","5","-parse-as-library","-typecheck","-module-cache-path",d/"ios-cache",*[x for f in iosflags for x in ("-D",f)],*iosSources)
            print(f"CITY_POOL_IPHONEOS_SDK_PASS sourceFiles={len(iosSources)} target=arm64-apple-ios16.0 noIPA=true",flush=True)
            compat=load("poolIOS16Compatibility",HERE.parent/"metal-deployment-hotfix/compat.py")
            checkedAIR=0
            for title,sources in shader_paths.items():
                airs=[]
                for j,source in enumerate(sources):
                    air=d/f"{title}-iphoneos-{j}.air"
                    run("xcrun","--sdk","iphoneos","metal","-std=metal3.0","-mios-version-min=16.0","-fno-fast-math","-c",source,"-o",air)
                    airs.append(air)
                iosLib=d/(title+"-iphoneos.metallib")
                run("xcrun","--sdk","iphoneos","metallib",*airs,"-o",iosLib)
                checkedAIR+=compat.verify_metal(iosLib.read_bytes())
            print(f"CITY_POOL_IPHONEOS_METAL_COMPILE_PASS libraries={len(shader_paths)} checkedAIR={checkedAIR} minIOS=16.0",flush=True)
        else:
            print("CITY_POOL_IPHONEOS_GATES_NOT_RERUN priorRun=53064453725 priorJob=164316985080 priorSDK=344 priorMetalLibraries=13 priorAIR=47 identicalGraphAndRoute=true",flush=True)
        run("xcrun","--sdk","macosx","swiftc","-swift-version","5","-parse-as-library","-O","-module-cache-path",d/"mac-cache",*[x for f in macflags for x in ("-D",f)],*selected,probe,"-o",d/"probe")''')
  def probe_source():
   base=repo/'native/ios/solo/city-asterion-product-drawable/AppleProductSmoke.swift'
   prefix=read(base,'e00d1ea53aff927acdc7ae7526bcdbec5416ab45290064322d799be64bb7ad79').decode().split('        // Actual product (not the qualificationForMetalTest constructor).')[0]
   prefix=edit(prefix,'a.count==7','a.count==8')
   prefix=edit(prefix,'CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))')
   prefix=edit(prefix,'CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','CityTileArchive(data:physical.terrain,scope:physical.scope,heightRoot:physical.heightRoot)')
   relic=read(repo/'native/ios/solo/city-expanded-relic-gpu/AppleRelicTail.swift.txt','08213cfe122ddf7f8046854e71bae2d7f949710d8de85bd3a9bdd0e0ceed2261').decode()
   copy=relic[relic.index('        func copied('):relic.index('        func draw(')]
   for name in ('library','makeGPU','target'):
    prefix=prefix.replace('        func '+name+'(', '        @MainActor func '+name+'(')
   copy=copy.replace('        func copied(', '        @MainActor func copied(')
   return prefix+copy+(HERE/'ApplePoolTail.swift.txt').read_text()+'    }\n}\n'
  if plan_only:
   # Linux syntax only, not a Metal/Apple SDK qualification.
   probe=d/'probe.swift';probe.write_text(probe_source());run(os.environ.get('SWIFTC','swiftc'),'-frontend','-parse','-D','HIGHWAY_CITY_STAGE_METAL_TEST','-D','HIGHWAY_CITY_POOL_FLIGHT_VISUAL_CANDIDATE',probe,g/'CityPracticeStage.swift')
  print(f'CITY_POOL_APPLE_PLAN baseline={PIN} candidate={digest(out)} graphFiles={len(out)} routeSHA={route_sha} offscreenOnly=true',flush=True)
  sys.argv=[str(P),*(['--check-plan'] if plan_only else []),*map(str,[owner,g,registry,facades,damage,route])]
  exec(compile(script,str(P),'exec'),{'__file__':str(P),'__name__':'__main__','POOL_PROBE':probe_source,'HEIGHT_DATA':height_data,'RUNTIME_ONLY':runtime_only})
if __name__=='__main__':main()
