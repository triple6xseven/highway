import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func check(_ yes:Bool,_ why:String)throws{if !yes{throw Failure(why)}}
private func need<T>(_ value:T?,_ why:String)throws->T{guard let x=value else{throw Failure(why)};return x}
private struct Source:Decodable {
    struct View:Decodable {
        let x,z,azimuth,reach:Double
        let tick,warp,width,height:Int
        let eye:[Double],planes:[[Double]],bins:[[[UInt32]]]
        func input(_ s:CitySessionSnapshot)->CityTerrainVisualInput {
            .init(x:s.pose.body.x,z:s.pose.body.z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:tick)
        }
    }
    struct Shot:Decodable {let before,rotate,after:View}
    struct Row:Decodable {let raw:PassAssistCommand,camera:View}
    let pin,tree:String,shots:[Shot],rows:[Row]
}
@main @MainActor private enum CutChecks {
    typealias Scope=CityTerrainSelectionCut<ZxcAppearanceSelectionOwner.Snapshot>
    static func main(){do{try run()}catch{print("FAIL: \(error)");exit(1)}}
    static func run()throws{
        let a=CommandLine.arguments
        try check(a.count==5,"source, region bytes, legacy and advanced packages")
        func bytes(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let source=try JSONDecoder().decode(Source.self,from:bytes(1))
        try check(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree&&source.shots.count==2&&source.rows.count==120,"source")
        let context=try CityTerrainVisualContext(bytes(2))
        let legacy=try CityPracticeResourceBundle.load(root:URL(fileURLWithPath:a[3])),advanced=try CityPracticeAdvancedResourcesV1.load(root:URL(fileURLWithPath:a[4]))
        func open()throws->CityQualifiedRecoveryAdapter {
            let x=try CityQualifiedRecoveryAdapter.openForHost(legacy:legacy,advanced:advanced,streamDigest:{read in var d=Data();try read{d.append($0)};return CityArchiveDigest.hex(d)},digest:{CityArchiveDigest.hex($0)})
            try check(x.handlers() != nil && x.confirmAttachment(true),"real attachment");x.setFocused(true);return x
        }
        let adapter=try open(),other=try open(),otherRun=try other.resume()
        var run=try adapter.resume()
        let physical=adapter.physicalOwnerForHost,lease=adapter.physicalLeaseForHost
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),kit=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let store=ZxcAccessoryKitStore("source-role-fixture"),looks=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:1000)
        let cut=Scope(adapter:adapter,context:context,capture:looks.capture,accepts:looks.accepts)
        let foreign=Scope(adapter:other,context:context,capture:looks.capture,accepts:looks.accepts)
        let foreignRecover=try need(other.recoveryPoint(run:otherRun),"foreign actual Recover")
        let stageID=UUID(),ownerID=UUID()
        var binRows=0,ticks=0,comparisons=0
        func compare(_ s:CitySessionSnapshot,_ v:Source.View)throws{
            try check(s.ticks==v.tick&&s.recoveryWarp==v.warp&&abs(s.pose.body.x-v.x)<2e-10&&abs(s.pose.body.z-v.z)<2e-10&&abs(s.pose.body.azimuth-v.azimuth)<2e-12,"real source physics replay")
        }
        func shot(_ v:Source.View)throws->Scope.Sample{
            let s=adapter.state.readout.snapshot;try compare(s,v)
            let camera=try need(cut.camera(run:run),"current request")
            let got=try need(cut.resolve(camera,input:v.input(s)),"actual selection")
            try check(try cut.resolve(camera,input:v.input(s))==nil,"camera resolves exactly once")
            let raw=got.bins.map{bin in bin.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}
            try check(raw==v.bins,"original ordered bins/IDs/coordinates")
            try check(cut.current(got) && !foreign.current(got),"sample belongs to current owner only")
            binRows+=raw.reduce(0){$0+$1.count};comparisons+=1;return got
        }
        var previous:Scope.Sample?
        for (i,s) in source.shots.enumerated(){
            let old=try shot(s.before),id=CityStageCommandIdentity(id:UUID(),stageID:stageID,ownerID:ownerID,frameEpoch:UUID(),tick:s.before.tick,viewID:UUID(),presentationRequested:true,materialID:UUID())
            try check(cut.retainForTest(old,id:id),"host-only old flight")
            let initial=try need(looks.capture(),"effective A")
            let b=i==0 ? kit:stock
            let ticket=try looks.request(b,store:store)
            let prepared=try need(looks.prepare(ticket,projectedPixels:960),"asynchronous request prepared, not yet committed")
            try check(cut.current(old)&&looks.accepts(initial),"pending B leaves A effective")
            let lost=try need(cut.camera(run:run),"camera superseded at same tick")
            let current=try shot(s.rotate)
            try check(try cut.resolve(lost,input:s.before.input(adapter.state.readout.snapshot))==nil && !cut.current(old)&&cut.current(current),"same-clock superseded camera refused")
            let f=try need(foreign.camera(run:otherRun),"foreign camera")
            try check(try cut.resolve(f,input:s.rotate.input(adapter.state.readout.snapshot))==nil && cut.current(current),"foreign camera cannot retire current")
            let before=adapter.state
            do{_=try cut.recover(foreignRecover,run:run);throw Failure("foreign Recover applied")}catch CityStageError.invalidTransition{}
            try check(adapter.state==before&&cut.current(current)&&looks.accepts(initial),"refused Recover preserves live context and look")
            let r=try need(adapter.recoveryPoint(run:run),"actual stage Recover")
            let returned=try cut.recover(r,run:run)
            try compare(returned.snapshot,s.after)
            try check(returned.snapshot.ticks==before.readout.snapshot.ticks&&returned.snapshot.pose==before.readout.snapshot.pose&&adapter.physicalOwnerForHost==physical&&adapter.physicalLeaseForHost==lease,"Recover does not reset physical owner or clock")
            try check(!cut.current(current)&&cut.camera(run:run)==nil&&looks.accepts(initial),"Recover retires camera but preserves effective appearance")
            let accepted=try need(looks.commit(prepared),"pre-cut pending cosmetic request survives pose cut")
            try check(looks.accepts(accepted) && !looks.accepts(initial)&&accepted.prepared.descriptor==b,"explicit cosmetic commit independent of physics")
            try check(cut.retainedLookForTest?.generation==initial.generation,"old flight keeps exact A while B is effective")
            let wrong=CityStageCommandIdentity(id:id.id,stageID:id.stageID,ownerID:id.ownerID,frameEpoch:UUID(),tick:id.tick,viewID:id.viewID,presentationRequested:true,materialID:id.materialID)
            try check(!cut.terminalForTest(.init(identity:wrong,status:.completed))&&cut.retainedLookForTest?.generation==initial.generation,"same-clock wrong terminal cannot retire A")
            do{_=try adapter.resume();throw Failure("resumed before drain")}catch CityQualifiedRecoveryAdapter.Failure.terminalPending{}
            let terminal=CityStageCommandCompletion(identity:id,status:i==0 ? .completed:.failed)
            try check(cut.terminalForTest(terminal)&&cut.retainedLookForTest==nil && !cut.terminalForTest(terminal)&&adapter.state.activeRun==nil&&looks.accepts(accepted),"exact terminal retires only A, never appearance/physics")
            run=try adapter.resume()
            let restored=try shot(s.after);try check(!cut.current(current) && !cut.current(old)&&cut.current(restored),"identical resampled camera cannot revive old run")
            previous=restored
        }
        var timestamp=0.0
        try check(adapter.advanceSourceForHost(at:timestamp,run:run,raw:source.rows[0].raw)?.due==0,"neutral epoch timing")
        for r in source.rows{
            timestamp+=TickClock.stepSeconds
            let adv=try need(adapter.advanceSourceForHost(at:timestamp,run:run,raw:r.raw),"actual replay tick")
            try check(adv.committed==1,"actual fixed tick")
            if let p=previous {try check(!cut.current(p),"advanced same run invalidates old tick")}
            previous=try shot(r.camera)
            try check(try adapter.frameForHost()==nil,"no fake advanced frame");ticks+=1
        }
        if let p=previous {
            let snap=adapter.state.readout.snapshot,v=source.rows.last!.camera,req=try need(cut.camera(run:run),"invalid anchor")
            let bad=CityTerrainVisualInput(x:snap.pose.body.x+1,z:snap.pose.body.z,eye:v.eye,planes:v.planes,reach:v.reach,width:v.width,height:v.height,tick:v.tick)
            try check(try cut.resolve(req,input:bad)==nil && !cut.current(p),"wrong origin refuses selection")
        }
        // Pure cosmetic A→B→A at the same live stage/run/coordinate/tick.
        // Equal payload codes, including the final A, are not equal generations.
        let saved=adapter.state
        let oldA=try shot(source.rows.last!.camera)
        let twin=Scope(adapter:adapter,context:context,capture:looks.capture,accepts:looks.accepts)
        let twinCamera=try need(twin.camera(run:run),"foreign context, same actual stage")
        try check(try cut.resolve(twinCamera,input:source.rows.last!.camera.input(saved.readout.snapshot))==nil && cut.current(oldA),"identical stage and optics do not share context owner")
        let bRequest=try looks.request(kit,store:store)
        let bPrepared=try need(looks.prepare(bRequest,projectedPixels:800),"new prepared B")
        _=try need(looks.commit(bPrepared),"B commit")
        try check(!cut.current(oldA)&&adapter.state==saved,"live appearance generation retires old selection without recreating simulation")
        let liveB=try shot(source.rows.last!.camera)
        let aRequest=try looks.request(stock,store:store)
        let aPrepared=try need(looks.prepare(aRequest,projectedPixels:800),"new prepared A")
        _=try need(looks.commit(aPrepared),"A commit")
        try check(!cut.current(liveB) && !cut.current(oldA)&&adapter.state==saved,"same-code A cannot revive obsolete selection")
        let now=try shot(source.rows.last!.camera)
        adapter.setFocused(false)
        try check(!cut.current(now)&&cut.camera(run:run)==nil,"external focus cut invalidates evidence")
        try adapter.retire();try other.retire()
        print("CITY_X29_TERRAIN_CUT_PASS sourceTicks=\(ticks) sourceRecover=2 sameClockOldFlights=2 sourceComparisons=\(comparisons) sourceOrderedRows=\(binRows) realLookOwner=Ashley simulatedStore=true GPU=false")
    }
}
