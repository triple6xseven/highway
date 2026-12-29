"""Actual Apple offscreen qualification of the final linked graph.

Only the original UIKit loader conditional is adapted for macOS. No changes
to game render/physics owners, shaders, assets, receipts or presentation.
"""
import hashlib,json,plistlib,shutil,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
TEMPLATE=HERE.parents[1]/'appearance/integration/paused-garage/PausedAppleGPUChecks.swift'
PIN='b8d38430c04aa7072db701a701d1ffd4d5f42d5e3928f886d6716402940b5580'
EXCLUDED={'CanyonModeStageController.swift','UnifiedNativeModeApplication.swift','NativeRenderer.swift','NativeArrowTouchSurface.swift','ZxcNativeGarageHost.swift','ZxcX34GarageReceiptBridge.swift','NativeFinishBoardController.swift','NativeGarageBodyBoardController.swift','NativeGarageTuningBoardController.swift'}
LOADER='#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)\nimport UIKit\n'
def need(ok,msg):
 if not ok:raise ValueError(msg)
def source_text(raw):
 need(hashlib.sha256(raw).hexdigest()==PIN,'actual qualified GPU test source drift')
 s=raw.decode()
 a=s.index('        let fitted=try equip(kit,paint)')
 b=s.index('        try require(stage.readout==frozen',a)
 s=s[:a]+'''        func differences(_ a:[UInt32],_ b:[UInt32])->Int {
            zip(a,b).reduce(0){$0+($1.0==$1.1 ? 0:1)}
        }
        func sameView(_ x:CityStageAdvancedQualificationFrame,_ y:CityStageAdvancedQualificationFrame)throws {
            try require(x.camera.view.eye==y.camera.view.eye && x.camera.view.target==y.camera.view.target
                && x.camera.view.glClip==y.camera.view.glClip && x.stamp.snapshot==y.stamp.snapshot
                && stage.readout==frozen,"same frozen physical frame and exact chosen view")
        }
        let fitted=try equip(kit,stock.finish),b=try frame(fitted.generation,1.2),kitPixels=try render(b)
        let kitChanged=differences(before,kitPixels)
        try sameView(a,b)
        try require(kitChanged>100 && fitted.prepared.descriptor==kit
            && fitted.prepared.preparationID != stock.prepared.preparationID && fitted.finish==stock.finish,"independent kit pixels and geometry receipt")
        let painted=try equip(kit,paint),c=try frame(painted.generation,1.2),paintPixels=try render(c)
        let paintChanged=differences(kitPixels,paintPixels)
        try sameView(b,c)
        try require(paintChanged>100 && painted.finish==paint
            && painted.prepared.preparationID==fitted.prepared.preparationID,"independent paint pixels reuse exact geometry")
        let stockPainted=try equip(stock.prepared.descriptor,paint),d=try frame(stockPainted.generation,1.2),stockPaintPixels=try render(d)
        let stockKitChanged=differences(paintPixels,stockPaintPixels)
        try sameView(c,d)
        try require(stockKitChanged>100 && stockPainted.finish==paint
            && stockPainted.prepared.descriptor==stock.prepared.descriptor,"remove kit without changing finish")
        let restored=try equip(stock.prepared.descriptor,stock.finish),e=try frame(restored.generation,1.2),rollback=try render(e)
        try sameView(a,e)
        try require(rollback==before && restored.prepared.preparationID==stockPainted.prepared.preparationID,"factory paint rollback exact, geometry retained")
        let f=try frame(restored.generation,0.3),orbited=try render(f)
        try require(orbited != rollback && f.camera.view.eye != e.camera.view.eye,"actual orbit changes picture")
        let swapped=try equip(kit,stock.finish),g=try frame(swapped.generation,0.3),orbitSwap=try render(g)
        try sameView(f,g)
        let orbitChanged=differences(orbited,orbitSwap)
        try require(orbitChanged>100,"second yaw remains chosen during kit swap")
        let final=try equip(stock.prepared.descriptor,stock.finish),orbitRestoredFrame=try frame(final.generation,0.3),orbitRollback=try render(orbitRestoredFrame)
        try sameView(f,orbitRestoredFrame)
        try require(orbitRollback==orbited,"second yaw exact rollback")
        print("ASHLEY_X44_INTEGRATED_GARAGE_GPU_PASS device=\\(device.name) pixels=\\(w*h) kitChanged=\\(kitChanged) paintChanged=\\(paintChanged) stockKitChanged=\\(stockKitChanged) orbitChanged=\\(orbitChanged) exactRollback=true geometryReused=true sameView=true zeroTicks=true actualDisplay=false physicalDevice=false")
'''+s[b:]
 # Preserve original closing/negative checks, remove only superseded combined marker.
 s=s.replace('scope,generation:restored.generation,yaw:0.3','scope,generation:final.generation,yaw:0.3')
 old='        print("ASHLEY_PAUSED_GARAGE_ACTUAL_METAL_PASS device=\\(device.name) pixels=\\(w*h) changed=\\(changed) exactRollback=true zeroTicks=true actualDisplay=false physicalDevice=false")\n'
 need(s.count(old)==1,'combined proof marker drift')
 # The new marker is printed only after the actual close and closed-scope refusal.
 marker=next(line for line in s.splitlines() if 'print("ASHLEY_X44_INTEGRATED_GARAGE_GPU_PASS' in line)
 s=s.replace(marker+'\n','').replace(old,marker+'\n')
 return s

def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def verify_swap_scope(s,work,swiftc):
 # This is deliberately a host typecheck of the actual generated swap block,
 # not a Metal/Stage mock execution. Keep the original extent binding in
 # the same lexical scope so Swift rejects drawable/receipt name collisions.
 extent=next(line for line in s.splitlines() if 'let w=extent.width,h=extent.height,' in line)
 a=s.index('        func differences(')
 b=s.index('        try require(stage.readout==frozen && stage.closePausedGarage',a)
 block=s[a:b]
 marker=next(line for line in s.splitlines() if 'print("ASHLEY_X44_INTEGRATED_GARAGE_GPU_PASS' in line)
 prefix="""struct View { let eye:Int; let target:Int; let glClip:Int }
struct Camera { let view:View }
struct Stamp { let snapshot:Int }
struct CityStageAdvancedQualificationFrame { let camera:Camera; let stamp:Stamp }
struct Prepared { let descriptor:Int; let preparationID:Int }
struct Selection { let prepared:Prepared; let finish:Int; let generation:UInt64 }
struct Stage { let readout:Int }
struct Device { let name:String }
func require(_ value:Bool,_ what:String)throws {}
func frame(_ generation:UInt64,_ yaw:Double)throws->CityStageAdvancedQualificationFrame { fatalError() }
func render(_ f:CityStageAdvancedQualificationFrame)throws->[UInt32] { fatalError() }
func equip(_ descriptor:Int,_ finish:Int)throws->Selection { fatalError() }
func swapScope(extent:(width:Int,height:Int),stage:Stage,frozen:Int,stock:Selection,
               a:CityStageAdvancedQualificationFrame,before:[UInt32],kit:Int,paint:Int,device:Device)throws {
"""
 fixture=prefix+extent+'\n'+block+marker+'\n        _ = stride\n}\n'
 p=work/'IntegratedGarageSwapScope.swift';p.write_text(fixture)
 args=[swiftc,'-typecheck','-swift-version','5','-module-cache-path',str(work/'scope-module-cache'),str(p)]
 run(*args)
 # Counterexample is the exact prior spelling, including both references.
 need(fixture.count('orbitRestoredFrame')==3,'expected exact restored-frame binding/uses')
 p.write_text(fixture.replace('orbitRestoredFrame','h'))
 bad=subprocess.run(args,text=True,capture_output=True)
 need(bad.returncode!=0 and "invalid redeclaration of 'h'" in bad.stderr,'drawable/frame collision not rejected')
 p.write_text(fixture)
 print('ASHLEY_X44_INTEGRATED_GPU_SCOPE_PASS generatedSwapTypechecked=true previousCollisionRefused=true actualMetal=false',flush=True)

def verify_recipe(work):
 raw=TEMPLATE.read_bytes();s=source_text(raw);p=work/'IntegratedGarageGPUChecks.swift';p.write_text(s)
 try:source_text(raw+b'\n')
 except ValueError:pass
 else:raise ValueError('foreign GPU harness accepted')
 # Parse Swift on host without pretending to provide Metal.
 import os
 swiftc=os.environ.get('SWIFTC','swiftc')
 run(swiftc,'-frontend','-parse','-swift-version','5',p)
 verify_swap_scope(s,work,swiftc)
 print('ASHLEY_X44_INTEGRATED_GPU_RECIPE_PASS independentKit=true independentPaint=true secondOrbit=true staleTemplateRefused=true runtime=false',flush=True)
 return p
def apple(work,graph,manifest,rows,shader_paths):
 mac=work/'integrated-gpu';mac.mkdir();bundle=mac/'CityProbe.bundle';res=bundle/'Contents/Resources'
 shutil.copytree(work/'package/UnifiedResources',res)
 (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.integrated-garage','CFBundleVersion':'1'}))
 need(len(rows)==82,'authentic package inventory')
 for title,sources in shader_paths.items():
  airs=[]
  for i,s in enumerate(sources):
   a=mac/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-fno-fast-math','-c',s,'-o',a);airs.append(a)
  run('xcrun','--sdk','macosx','metallib',*airs,'-o',res/(title+'.metallib'))
 # Exact original offscreen dependency inventory + real durable selection
 # source. Every source is read from the *same* 285-owner final link graph.
 names={x['name'] for x in manifest['candidate']}
 need(len(names)==192 and EXCLUDED<=names,'original GPU owner inventory')
 include=(names-EXCLUDED)|{'CityMechanicalConfigurationX44.swift','NativeGarageInitialAppearance.swift'}
 need(len(include)==185 and include<=set(p.name for p in graph.iterdir()),'integrated GPU owner inventory')
 selected=[]
 for n in sorted(include):
  p=graph/n
  if n=='CityX33PreviewResources.swift':
   s=p.read_text();need(s.count(LOADER)==1,'exact platform loader guard drift')
   p=mac/n;p.write_text(s.replace(LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1))
  selected.append(p)
 harness=mac/'IntegratedGarageGPUChecks.swift';harness.write_text(source_text(TEMPLATE.read_bytes()))
 flags=[f for f in manifest['default_flags'] if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
 run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',mac/'module-cache',*[x for f in flags for x in ('-D',f)],*selected,harness,'-o',mac/'probe')
 result=subprocess.run([str(mac/'probe'),str(bundle)],text=True,capture_output=True)
 print(result.stdout,end='',flush=True)
 if result.stderr:print(result.stderr,file=sys.stderr,end='',flush=True)
 result.check_returncode()
 import re
 receipts=[line for line in result.stdout.splitlines() if re.fullmatch(r'ASHLEY_X44_INTEGRATED_GARAGE_GPU_PASS device=.+ pixels=[1-9][0-9]* kitChanged=[1-9][0-9]* paintChanged=[1-9][0-9]* stockKitChanged=[1-9][0-9]* orbitChanged=[1-9][0-9]* exactRollback=true geometryReused=true sameView=true zeroTicks=true actualDisplay=false physicalDevice=false',line)]
 need(len(receipts)==1,'actual integrated GPU marker required')
 return receipts[0]
