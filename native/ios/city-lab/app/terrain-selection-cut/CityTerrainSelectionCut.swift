import Foundation

/// CPU selection experiments only. A receipt is not a camera, physics,
/// framebuffer, or presentation capability. The stage and look owner remain
/// authoritative; a failed Recover cannot invalidate current CPU work.
@MainActor final class CityTerrainSelectionCut<Look> {
    struct CameraRequest {
        fileprivate let owner,epoch,id:UUID
        fileprivate let run:CityStageRun
        fileprivate let tick:Int
        fileprivate let warp:Int?
        fileprivate let look:Look
    }
    struct Sample {
        fileprivate let camera:CameraRequest
        fileprivate let selection:CityTerrainVisualSelectionCache.Receipt
        var bins:[CityTerrainVisualBin]{selection.bins}
    }
    private let owner=UUID()
    private let adapter:CityQualifiedRecoveryAdapter
    private let cache:CityTerrainVisualSelectionCache
    private let capture:()->Look?
    private let accepts:(Look)->Bool
    private var stageRun:CityStageRun?,selectionRun:CityTerrainVisualSelectionCache.Run?
    private var epoch=UUID(),latest:UUID?,consumed:UUID?
    init(adapter:CityQualifiedRecoveryAdapter,context:CityTerrainVisualContext,capture:@escaping ()->Look?,accepts:@escaping (Look)->Bool) {
        self.adapter=adapter;self.cache = .init(context);self.capture=capture;self.accepts=accepts
    }

    /// Follow the actual adapter, including interruptions or Recover calls
    /// made through another reference. A stale caller cannot cut a *new*
    /// run: the comparison uses observed state, not the caller's token.
    private func synchronize() {
        let live=adapter.state.activeRun
        guard live != stageRun else{return}
        if let old=selectionRun {_=cache.retire(old)}
        epoch=UUID();latest=nil;stageRun=live;selectionRun=live == nil ? nil:cache.begin()
    }
    func camera(run:CityStageRun)->CameraRequest? {
        synchronize()
        guard stageRun==run,selectionRun != nil else{return nil}
        latest=nil
        guard let look=capture(),accepts(look) else{return nil}
        let state=adapter.state,id=UUID()
        guard state.activeRun==run,state.readout.phase == .running else{return nil}
        latest=id
        return .init(owner:owner,epoch:epoch,id:id,run:run,tick:state.readout.snapshot.ticks,
                     warp:state.readout.snapshot.recoveryWarp,look:look)
    }
    private func valid(_ r:CameraRequest)->Bool {
        let s=adapter.state
        return r.owner==owner && r.epoch==epoch && r.id==latest && r.run==s.activeRun &&
            s.readout.phase == .running && r.tick==s.readout.snapshot.ticks &&
            r.warp==s.readout.snapshot.recoveryWarp && accepts(r.look)
    }
    /// Latest camera request wins even across A→B→A at identical tick.
    /// The caller supplies qualified frustum/eye; the stage supplies the
    /// physical origin. This boundary cannot authenticate the optics.
    func resolve(_ camera:CameraRequest,input:CityTerrainVisualInput)throws->Sample? {
        synchronize()
        guard valid(camera),camera.id != consumed,let run=selectionRun else{return nil}
        consumed=camera.id
        let p=adapter.state.readout.snapshot.pose.body
        guard input.tick==camera.tick,input.x==p.x,input.z==p.z else{latest=nil;return nil}
        guard let receipt=try cache.select(input,run:run)else{return nil}
        return .init(camera:camera,selection:receipt)
    }
    func current(_ sample:Sample)->Bool {
        synchronize();return valid(sample.camera) && cache.isCurrentSelection(sample.selection)
    }
    @discardableResult func recover(_ receipt:CityStageRecoveryReceipt,run:CityStageRun)throws->CityStageReadout {
        let result=try adapter.recover(receipt,run:run)
        synchronize()
        return result
    }

    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Exact lifecycle test only. The advanced renderer does not exist in
    // this lane. No production submission/retirement interface and no
    // synthetic displayed frame. A holds its original look and rows even
    // when B becomes effective, until the actual reducer accepts its terminal.
    private var old:(CityStageCommandIdentity,Sample)?
    func retainForTest(_ sample:Sample,id:CityStageCommandIdentity)->Bool {
        guard old==nil,current(sample),id.tick==sample.camera.tick,
              adapter.recordSyntheticFlightForHost(id,run:sample.camera.run)else{return false}
        old=(id,sample);return true
    }
    var retainedLookForTest:Look?{old?.1.camera.look}
    func terminalForTest(_ t:CityStageCommandCompletion)->Bool {
        guard old?.0==t.identity,adapter.receiveTerminal(t)else{return false}
        old=nil;return true
    }
    #endif
}
