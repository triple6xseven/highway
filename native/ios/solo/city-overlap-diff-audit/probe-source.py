"""Create same-process ABBA source from the exact previous 52-pair probe."""
from pathlib import Path
import importlib.util,hashlib
HERE=Path(__file__).resolve().parent
def source(repo):
 p=repo/'native/ios/solo/city-expanded-frame-overlap/overlap-probe.py'
 assert hashlib.sha256(p.read_bytes()).hexdigest()=='3aeacf36acef8ca2d0df305643a6c1a13a2c00f44032a1f87a2e3d88d4157bf4'
 spec=importlib.util.spec_from_file_location('base_overlap_probe',p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 s=m.source()
 def edit(a,b):
  nonlocal s
  assert s.count(a)==1,a[:100]
  s=s.replace(a,b,1)
 edit('a.count==10','a.count==9')
 edit('func makeGPU()throws->CityAsterionSceneMetal{','func makeGPU(_ facadeName:String="Buildings")throws->CityAsterionSceneMetal{')
 edit('facadeLibrary:library("Buildings"),trafficLibrary:','facadeLibrary:library(facadeName),trafficLibrary:')
 edit('        let routeStage=try CityHeliosProductSession.expandedOrbitalQualificationForMetalTest',r'''        let result=URL(fileURLWithPath:a[8],isDirectory:true)
        try FileManager.default.createDirectory(at:result,withIntermediateDirectories:false)
        func perform(_ mode:String)throws{
        print("ASHLEY_CITY_ABBA_BEGIN mode=\(mode)");fflush(stdout)
        let routeStage=try CityHeliosProductSession.expandedOrbitalQualificationForMetalTest''')
 edit('''        let mode=a[8]
        try need(["A1","A2","B","C"].contains(mode),"known pair mode")
        let overlap=mode=="B" || mode=="C"
        let captureRoot=URL(fileURLWithPath:a[9],isDirectory:true)''','''        let overlap=mode=="B1" || mode=="B2"
        let captureRoot=result.appendingPathComponent(mode,isDirectory:true)''')
 edit('''        let suspectTicks:Set<Int>=[0,1,8880,8881,9120,9121,9360,9361]''','''        let suspectTicks:Set<Int>=[0,1,7680,7681,8880,8881,9120,9121,9360,9361]
        let debugTicks:Set<Int>=[0,7680,9120,9121,9361]
        // Serial A controls also repeat the *same* authenticated packet and
        // exercise test-only shader attribution. B modes have no debug work.
        let debugNames=overlap ? []:["Tag","Rough","Light","Ribs"]
        let debugGPUs=try debugNames.map{try makeGPU("Buildings"+$0)}
        func mipDigest(_ gpu:CityAsterionSceneMetal)throws->String{
            let tex=try gpu.overlapDiagnosticRough()
            try need(tex.pixelFormat == .rgba8Unorm&&tex.mipmapLevelCount>1,"actual immutable rough mip chain")
            var bytes=Data()
            for level in 0..<tex.mipmapLevelCount{
                let sw=max(1,tex.width>>level),sh=max(1,tex.height>>level),pitch=((sw*4+255)/256)*256
                let memory=try nonnil(device.makeBuffer(length:pitch*sh,options:.storageModeShared),"texture readback")
                let cmd=try nonnil(queue.makeCommandBuffer(),"texture readback command")
                let blit=try nonnil(cmd.makeBlitCommandEncoder(),"texture readback blit")
                blit.copy(from:tex,sourceSlice:0,sourceLevel:level,sourceOrigin:.init(),sourceSize:.init(width:sw,height:sh,depth:1),
                    to:memory,destinationOffset:0,destinationBytesPerRow:pitch,destinationBytesPerImage:pitch*sh)
                blit.endEncoding();cmd.commit();cmd.waitUntilCompleted()
                try need(cmd.status == .completed,"actual rough mip readback")
                for y in 0..<sh{bytes.append(memory.contents().advanced(by:y*pitch).assumingMemoryBound(to:UInt8.self),count:sw*4)}
            }
            return CityArchiveDigest.hex(bytes)
        }
        let roughHash=try mipDigest(routeGPU)
        print("ASHLEY_CITY_ABBA_ROUGH mode=\\(mode) digest=\\(roughHash)")
        for gpu in debugGPUs{try need(try mipDigest(gpu)==roughHash,"diagnostic rough texture exactly stock mip bytes")}
'''.replace('\\\\','\\'))
 edit('''        let depths=[depth,mode=="C" ? secondDepth:depth]''','''        // Independent depth textures in every lane, including both serial controls.
        let depths=[depth,secondDepth]''')
 edit("        // Allocate identical targets in every mode; C alone uses a distinct\n        // depth target for the second command as a hazard counterexample.","        // Identical per-flight attachment allocation for all four ABBA lanes.")
 edit("        // All lanes allocate identical two-slot targets before the run.\n        // A1/A2/B share tracked depth. C has independent second depth;\n        // every mode shares the same actual queue. Blit precedes reuse.","        // All lanes use independent tracked depth textures and one real queue.\n        // Blit precedes slot reuse. Only B1/B2 overlap real adjacent work.")
 edit('''                    let n=try routeGPU.encode(p,authority:auth,run:run,command:cmd,color:colors[slot],depth:depths[slot],current:current)
                    try need(current()&&n.terrain>0&&n.facade>0&&n.player>0,"same actual world")
                    return n''',r'''                    if debugTicks.contains(t)&&!overlap {
                        // Only the serial control. Each diagnostic uses the exact same
                        // still-authorized frame, actual full ordered render pass and
                        // physical owner. No source receipt escapes this closure.
                        @MainActor func capture(_ gpu:CityAsterionSceneMetal,_ label:String)throws {
                            let probe=try nonnil(queue.makeCommandBuffer(),"actual diagnostic command")
                            let n=try gpu.encode(p,authority:auth,run:run,command:probe,color:colors[slot],depth:depths[slot],current:current)
                            try need(current()&&n.terrain>0&&n.facade>0&&n.player>0,"complete actual diagnostic draw")
                            let blit=try nonnil(probe.makeBlitCommandEncoder(),"diagnostic readback")
                            for (texture,buffer) in [(colors[slot],colorReads[slot]),(depths[slot],depthReads[slot])] {
                                blit.copy(from:texture,sourceSlice:0,sourceLevel:0,sourceOrigin:.init(),sourceSize:.init(width:w,height:h,depth:1),
                                    to:buffer,destinationOffset:0,destinationBytesPerRow:row,destinationBytesPerImage:row*h)
                            }
                            blit.endEncoding();probe.commit();probe.waitUntilCompleted()
                            try need(probe.status == .completed,"diagnostic real terminal")
                            let c=packed(colorReads[slot]),z=packed(depthReads[slot])
                            try c.write(to:captureRoot.appendingPathComponent("\(t).\(label).bgra"))
                            let draws=[n.terrain,n.facade,n.street,n.traffic,n.skyline,n.streetGlow,n.player,n.sky,n.palms,n.parked,n.optics,n.rail,n.relic,n.building,n.air,n.dynamicIndices]
                            print("ASHLEY_CITY_ABBA_DEBUG tick=\(t) kind=\(label) color=\(CityArchiveDigest.hex(c)) depth=\(CityArchiveDigest.hex(z)) draws=\(draws.map(String.init).joined(separator:","))")
                        }
                        // One additional exact unmodified frame, plus diagnostic
                        // shader outputs. These are not visual quality replacements.
                        try capture(routeGPU,"Repeat")
                        for (i,name) in debugNames.enumerated(){try capture(debugGPUs[i],name)}
                    }
                    let n=try routeGPU.encode(p,authority:auth,run:run,command:cmd,color:colors[slot],depth:depths[slot],current:current)
                    try need(current()&&n.terrain>0&&n.facade>0&&n.player>0,"same actual world")
                    return n'''.replace('&&!',' && !'))
 # Keep command commit/wait/draw order unchanged in each ABBA lane.
 end='''    }
}
'''
 assert s.endswith(end)
 s=s[:-len(end)]+r'''        print("ASHLEY_CITY_ABBA_END mode=\(mode)");fflush(stdout)
        }
        // All four real physical route replays are recreated inside one process.
        // Equal assets, same queue and independent depth slots; no cross-process
        // nondeterministic startup, no sample or color tolerance.
        for mode in ["A1","B1","B2","A2"]{try autoreleasepool{try perform(mode)}}
    }
}
'''
 return s
if __name__=='__main__':
 import sys
 repo,out=map(Path,sys.argv[1:]);assert not out.exists();out.write_text(source(repo))
