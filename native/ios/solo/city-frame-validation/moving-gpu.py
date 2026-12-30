"""Real Apple Metal moving-route qualification using the original Stage
harness prefix, actual packaged assets, one persistent color/depth target
per run, and terminal-identified GPU timing (never displayed FPS)."""
import hashlib,plistlib,shutil,subprocess
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def harness():
 p=HERE.parent/'city-street-shared/AppleStageChecks.swift'
 raw=p.read_bytes();overlay.need(overlay.sha(raw)=='e2e2fc1fd85a0f9be5c37a7e482f4a1eb4f03d076bc37c5106789d6d5fae524c','exact earlier GPU harness')
 s=raw.decode()
 s=overlay.edit(s,'        let pointRows,opaqueRows:Int','        let pointRows,opaqueRows:Int\n        let cpuMs:Double,gpuMs:Double?')
 s=overlay.edit(s,'let pack=try CityX44StreetPlacements.load(root:URL(fileURLWithPath:CommandLine.arguments[2]))','let pack=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements",isDirectory:true))')
 s=overlay.edit(s,'func render(_ full:Bool)throws->Result {','func render(_ full:Bool)throws->[Result] {')
 s=overlay.edit(s,'            let frame=try nonnil(stage.advancedQualificationFrame(run:run,dt:0,width:w,height:h),"live initial frame")','''            let selector=try CityX44StreetSelector(pack:pack,mesh:r.composed.street)
            var frames=[Result]()
            for index in 0..<96 {
            if index>0 {
                let step=try nonnil(stage.advance(seconds:1.0/60,run:run,sampleInput:{.init(steer:0,throttle:0.45,brake:0,handbrake:0,nitro:false)}),"actual drive step")
                try require(step.committed==2,"two committed source ticks")
            }
            let start=DispatchTime.now().uptimeNanoseconds
            let frame=try nonnil(stage.advancedQualificationFrame(run:run,dt:index==0 ? 0:1.0/60,width:w,height:h),"live moving frame")''')
 s=overlay.edit(s,'            let terminal=try wait(box),id=submission.commandIdentity','''            let cpu=Double(DispatchTime.now().uptimeNanoseconds-start)/1_000_000
            let terminal=try wait(box),id=submission.commandIdentity''')
 s=overlay.edit(s,'id.tick==0 && id.viewID','id.tick==frame.stamp.snapshot.ticks && id.viewID')
 s=overlay.edit(s,'            let cmd=try nonnil(queue.makeCommandBuffer(),"readback command")','''            var pixels=[UInt32]()
            // Real readbacks at predetermined chronological indices only.
            if index%12==0 || index==95 {
            let cmd=try nonnil(queue.makeCommandBuffer(),"readback command")''')
 s=overlay.edit(s,'            var pixels=[UInt32]();pixels.reserveCapacity(w*h);var nonblack=0','            pixels.reserveCapacity(w*h);var nonblack=0')
 s=overlay.edit(s,'            let counts=submission.counts,cam=frame.camera\n            let selector=try CityX44StreetSelector(pack:pack,mesh:r.composed.street)','            }\n            let counts=submission.counts,cam=frame.camera')
 s=overlay.edit(s,'''            try require(stage.pause(run:run),"explicit actual pause")
            return .init(pixels:pixels,snapshot:frame.stamp.snapshot,eye:cam.view.eye,clip:cam.view.glClip,counts:counts,pointRows:selection.glowIDs.count,opaqueRows:selection.opaqueRows)''','''            frames.append(.init(pixels:pixels,snapshot:frame.stamp.snapshot,eye:cam.view.eye,clip:cam.view.glClip,counts:counts,pointRows:selection.glowIDs.count,opaqueRows:selection.opaqueRows,cpuMs:cpu,gpuMs:terminal.gpuMilliseconds))
            }
            try require(stage.pause(run:run),"explicit actual pause")
            return frames''')
 a=s.index('        let base=try render(false)')
 return s[:a]+'''        let base=try render(false),lit=try render(true)
        try require(base.count==96 && lit.count==96,"all actual matched frames")
        let i=try nonnil(CityX34OpaqueLayer.allCases.firstIndex(of:.streetOpaque),"street lane")
        var changed=0,readbacks=0,opaqueRows=0,pointRows=0
        for (a,b) in zip(base,lit) {
            try require(a.snapshot==b.snapshot && a.eye==b.eye && a.clip==b.clip,"identical moving physics and camera")
            try require(a.counts.opaque.indices.allSatisfy{$0==i || a.counts.opaque[$0]==b.counts.opaque[$0]} && a.counts.glowOrder==b.counts.glowOrder,"unchanged other draw lanes")
            try require(a.pixels.count==b.pixels.count,"same readback schedule")
            if !a.pixels.isEmpty {
                readbacks+=1
                changed+=zip(a.pixels,b.pixels).reduce(0){$0+($1.0==$1.1 ? 0:1)}
            }
            opaqueRows+=b.opaqueRows;pointRows+=b.pointRows
        }
        try require(readbacks==9 && changed>0 && opaqueRows>0 && pointRows>0,"visible authored source street delta")
        func p95(_ x:[Double])->Double?{let a=x.sorted();return a.isEmpty ? nil:a[Int(ceil(Double(a.count)*0.95))-1]}
        print("ASHLEY_CITY_MOVING_GPU_PASS device=\\(device.name) frames=96 readbacks=\\(readbacks) changed=\\(changed) opaqueRows=\\(opaqueRows) pointRows=\\(pointRows) identicalPhysics=true identicalCamera=true actualDisplay=false physicalDevice=false")
        print("ASHLEY_CITY_MOVING_GPU_TIMING oldCPU95=\\(p95(base.map(\\.cpuMs)) ?? -1) fullCPU95=\\(p95(lit.map(\\.cpuMs)) ?? -1) oldGPU95=\\(p95(base.compactMap(\\.gpuMs)) ?? -1) fullGPU95=\\(p95(lit.compactMap(\\.gpuMs)) ?? -1) matchedTerminals=192 presentedFPS=false")
    }
}
'''
def apple(work,graph,manifest,rows,shader_paths,build,placement):
 mac=work/'moving-gpu';mac.mkdir();bundle=mac/'CityProbe.bundle';res=bundle/'Contents/Resources'
 shutil.copytree(work/'package/UnifiedResources',res)
 (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.city-moving','CFBundleVersion':'1'}))
 placement(res)
 for title,sources in shader_paths.items():
  airs=[]
  for i,s in enumerate(sources):
   a=mac/f'{title}-{i}.air';run('xcrun','--sdk','macosx','metal','-fno-fast-math','-c',s,'-o',a);airs.append(a)
  run('xcrun','--sdk','macosx','metallib',*airs,'-o',res/(title+'.metallib'))
 names={r['name'] for r in manifest['candidate']}
 overlay.need(len(names)==192 and build.gpu.EXCLUDED<=names,'actual offscreen inventory drift')
 include=(names-build.gpu.EXCLUDED)|{'CityMechanicalConfigurationX44.swift','NativeGarageInitialAppearance.swift','CityBuildingGlowOrder.swift','CityBuildingGlowFrameMetal.swift','CityBuildingGlowMetal.swift','CityLandmarkDrawData.swift','CityLandmarksMetal.swift','NativeRelicHunt.swift','NativeRelicCatalog.generated.swift','NativeRelicDrawPlan.swift','NativeCityRelicProgress.swift','CityHeliosProductBindingX44.swift','CityX44StreetPlacements.swift','CityStreetSharedPacket.swift'}
 overlay.need(len(include)==197 and include<=set(p.name for p in graph.iterdir()),'actual offscreen source selection drift')
 selected=[]
 for n in sorted(include):
  p=graph/n
  if n=='CityX33PreviewResources.swift':
   s=p.read_text();overlay.need(s.count(build.gpu.LOADER)==1,'platform loader seam drift');p=mac/n;p.write_text(s.replace(build.gpu.LOADER,'#if canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW\n',1))
  selected.append(p)
 test=mac/'MovingGPU.swift';test.write_text(harness())
 flags=[f for f in manifest['default_flags'] if f not in ('HIGHWAY_NATIVE_UNIFIED_X34','HIGHWAY_RESTRICTED_PRACTICE')]+['HIGHWAY_CITY_STAGE_METAL_TEST']
 run('xcrun','--sdk','macosx','swiftc','-swift-version','5','-parse-as-library','-O','-module-cache-path',mac/'module-cache',*[x for f in flags for x in ('-D',f)],*selected,test,'-o',mac/'probe')
 run(mac/'probe',bundle)
