"""Expand the exact prior Apple Stage latency probe to A/A/B with seam readbacks."""
from pathlib import Path
import hashlib,importlib.util,sys
HERE=Path(__file__).resolve().parent
P=HERE.parent/'city-stage-latency/apple-profile.py'
assert hashlib.sha256(P.read_bytes()).hexdigest()=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
spec=importlib.util.spec_from_file_location('old_stage_probe',P);old=importlib.util.module_from_spec(spec);spec.loader.exec_module(old)
edit=old.edit
def source():
 s=old.probe_source()
 s='import CryptoKit\nimport CoreGraphics\nimport ImageIO\n'+s
 s=edit(s,'a.count==8','a.count==11')
 s=edit(s,'        let routeStage=try CityHeliosProductSession.expandedOrbitalQualificationForMetalTest(old.stageAssets,physical:physical)',r'''        let mode=a[9],output=URL(fileURLWithPath:a[10],isDirectory:true)
        try need(["A1","A2","B"].contains(mode),"exact A/A/B mode")
        let seek=mode=="B"
        let routePhysical=CityHeliosProductAssets(terrain:physical.terrain,registry:physical.registry,npcGround:physical.npcGround,scope:physical.scope,
            heightRoot:seek ? URL(fileURLWithPath:a[8],isDirectory:true):nil)
        let coldStart=DispatchTime.now().uptimeNanoseconds
        let routeStage=try CityHeliosProductSession.expandedOrbitalQualificationForMetalTest(old.stageAssets,physical:routePhysical)
        let coldMS=Double(DispatchTime.now().uptimeNanoseconds-coldStart)/1e6''')
 s=edit(s,'        var peakAllocated=device.currentAllocatedSize,renderedOwners=Set<Int>()',r'''        var peakAllocated=device.currentAllocatedSize,renderedOwners=Set<Int>()
        let initialTransport=try nonnil(routeStage.seekStageObservation(),"real physical archive observation")
        try need(initialTransport.archiveBytes==(seek ? 0:255512) && initialTransport.reads==(seek ? 42:0) && initialTransport.changes==0,"exact old/new archive and initial cache")
        let crossingTicks=[1909,3961,5874,8938,10253],captureTicks=Set(crossingTicks.flatMap{[$0-1,$0]})
        var seamReadbacks=[[String:Any]](),physicalWords=Data(),stepReadCounts=0,actualCrossings=[Int]()
        physicalWords.reserveCapacity(11263*160)
        var maxAdmissionMS=0.0
        func appendPhysical(_ raw:UInt64){var v=raw.littleEndian;withUnsafeBytes(of:&v){physicalWords.append(contentsOf:$0)}}
        func hash(_ b:Data)->String{SHA256.hash(data:b).map{String(format:"%02x",$0)}.joined()}
        func png(_ rgba:[UInt32],tick:Int)throws{
            let data=rgba.withUnsafeBytes{Data($0)}
            guard let provider=CGDataProvider(data:data as CFData),let space=CGColorSpace(name:CGColorSpace.sRGB),
                  let image=CGImage(width:w,height:h,bitsPerComponent:8,bitsPerPixel:32,bytesPerRow:w*4,space:space,
                    bitmapInfo:[.byteOrder32Little,CGBitmapInfo(rawValue:CGImageAlphaInfo.noneSkipFirst.rawValue)],provider:provider,decode:nil,shouldInterpolate:false,intent:.defaultIntent),
                  let destination=CGImageDestinationCreateWithURL(output.appendingPathComponent(String(format:"seam-%05d.png",tick)) as CFURL,"public.png" as CFString,1,nil)else{throw Fail.message("seam PNG creation")}
            CGImageDestinationAddImage(destination,image,nil);try need(CGImageDestinationFinalize(destination),"write actual GPU readback")
        }''')
 s=edit(s,'            let advanceStart=DispatchTime.now().uptimeNanoseconds',r'''            let transportBefore=try nonnil(routeStage.seekStageObservation(),"before real Stage admission")
            let advanceStart=DispatchTime.now().uptimeNanoseconds''')
 s=edit(s,'            let step=try nonnil(advanceResult,"actual Apple physical callback")',r'''            let step=try nonnil(advanceResult,"actual Apple physical callback")
            let transportAfter=try nonnil(routeStage.seekStageObservation(),"after real Stage admission")
            try need(transportAfter.owner==initialTransport.owner&&transportBefore.owner==initialTransport.owner,"same actual physical owner")''')
 s=edit(s,'            timings.append(.init(tick:t,owner:at,priorOwner:priorOwner,ids:ids,priorIDs:priorIDs,ns:advanceNS))',r'''            timings.append(.init(tick:t,owner:at,priorOwner:priorOwner,ids:ids,priorIDs:priorIDs,ns:advanceNS))
            let readDelta=transportAfter.reads-transportBefore.reads,changeDelta=transportAfter.changes-transportBefore.changes
            let admitMS=Double(transportAfter.admissionNS-transportBefore.admissionNS)/1e6
            let readMS=Double(transportAfter.readNS-transportBefore.readNS)/1e6
            let expectedReads=seek ? ids.filter{!priorIDs.contains($0)}.count:0
            try need(changeDelta==(windowChanged ? 1:0)&&readDelta==expectedReads,"only real changed-window reads")
            stepReadCounts+=readDelta
            if windowChanged{
                actualCrossings.append(t);maxAdmissionMS=max(maxAdmissionMS,admitMS)
                print("ASHLEY_CITY_SEEK_STAGE_CROSS mode=\(mode) tick=\(t) reads=\(readDelta) admissionMS=\(admitMS) readMS=\(readMS) advanceMS=\(Double(advanceNS)/1e6) actualOffscreen=true")
            }
            // Exact selected body/kinematic/event/window witness. Host A/B
            // already compared the entire snapshot (including wheel state).
            let p=step.readout.snapshot.pose
            for v in [b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.azimuth,p.yawRate]{appendPhysical(v.bitPattern)}
            for v in [t,p.gear,b.airborne ? 1:0,step.readout.snapshot.wallHistory.gameHits,step.readout.snapshot.streetHistory.total,step.readout.snapshot.trafficHistory?.destroyed ?? -1,ids.count]+ids{appendPhysical(UInt64(bitPattern:Int64(v)))}''')
 s=edit(s,'if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count {','if t==0 || changed || windowChanged || t%240==0 || t==journey.rows.count || captureTicks.contains(t) {')
 s=edit(s,'                if renderedOwners.insert(at).inserted || t==journey.rows.count {',r'''                let firstOwner=renderedOwners.insert(at).inserted
                if firstOwner || t==journey.rows.count || captureTicks.contains(t) {''')
 s=edit(s,'                    routeReadbacks+=1',r'''                    routeReadbacks+=1
                    if captureTicks.contains(t){
                        let nonBlack=rgba.filter{($0&0x00ffffff) != 0}.count,occupiedDepth=z.filter{Float(bitPattern:$0)<1}.count
                        try need(nonBlack>w*h/2&&occupiedDepth>0,"visible moving seam, nonempty depth")
                        let colorSHA=rgba.withUnsafeBytes{hash(Data($0))},depthSHA=z.withUnsafeBytes{hash(Data($0))}
                        let materials=f.materialWords.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                        let camera=f.camera.view.glClip.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                        let materialSHA=materials.withUnsafeBytes{hash(Data($0))},cameraSHA=camera.withUnsafeBytes{hash(Data($0))}
                        let sceneCounts=[counts.terrain,counts.facade,counts.street,counts.traffic,counts.skyline,counts.streetGlow,counts.omittedDynamicIndices,counts.player,counts.sky,counts.palms,counts.parked,counts.optics,counts.rail,counts.relic,counts.building,counts.air,counts.dynamicIndices]
                        seamReadbacks.append(["tick":t,"colorSHA":colorSHA,"depthSHA":depthSHA,"materialSHA":materialSHA,"cameraSHA":cameraSHA,"nonBlack":nonBlack,"occupiedDepth":occupiedDepth,"drawCounts":sceneCounts,"owner":at,"window":ids])
                        try png(rgba,tick:t)
                    }''')
 s=edit(s,'        try need(routeStage.pause(run:routeRun)&&routeHandlers.currentLease()==nil && !routeStage.presentationAvailable,"physical-only run paused")',r'''        try need(actualCrossings==crossingTicks&&seamReadbacks.count==captureTicks.count&&stepReadCounts==(seek ? 8:0),"five real admissions, ten paired moving readbacks, exact read counts")
        let finalTransport=try nonnil(routeStage.seekStageObservation(),"final physical archive observation")
        try need(finalTransport.changes==5&&finalTransport.reads==initialTransport.reads+stepReadCounts&&finalTransport.archiveBytes==initialTransport.archiveBytes,"final transport receipt")
        let stateSHA=hash(physicalWords)
        let receipt:[String:Any]=["mode":mode,"ticks":journey.rows.count,"stateSHA":stateSHA,"crossings":actualCrossings,"seams":seamReadbacks,"readCount":stepReadCounts,"archiveBytes":finalTransport.archiveBytes,"coldMS":coldMS,"maxAdmissionMS":maxAdmissionMS,"frames":routeRenders,"skipped":routeSkipped,"readbacks":routeReadbacks,"peakTiles":peakWindow,"peakMetalBytes":peakAllocated,"actualOffscreen":true,"actualPresented":false,"physicalDevice":false]
        try JSONSerialization.data(withJSONObject:receipt,options:[.sortedKeys,.prettyPrinted]).write(to:output.appendingPathComponent("receipt.json"),options:.atomic)
        print("ASHLEY_CITY_SEEK_STAGE_PASS mode=\(mode) ticks=11262 windows=5 readbacks=\(seamReadbacks.count) readCount=\(stepReadCounts) archiveBytes=\(finalTransport.archiveBytes) stateSHA=\(stateSHA) maxAdmissionMS=\(maxAdmissionMS) actualOffscreen=true actualPresented=false physicalDevice=false")
        try need(routeStage.pause(run:routeRun)&&routeHandlers.currentLease()==nil && !routeStage.presentationAvailable,"physical-only run paused")''')
 return s
if __name__=='__main__':Path(sys.argv[1]).write_text(source())
