#if HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW
import Foundation

/// Value bridge for Agent X's exact X34 stage receipts. Construct only after
/// submitAdvancedPreviewDrawable returned its real submission. The
/// immutable frame is the same one retained by Stage until terminal drain.
/// No stage mutation, GPU ownership, fabricated ordinal or display event.
@MainActor struct ZxcX34GarageSubmittedPreview {
    private let identity:CityStageCommandIdentity
    private let receipt:NativeGaragePreviewReceiptGate.Submission
    init?(frame:CityStageAdvancedQualificationFrame,identity:CityStageCommandIdentity,ordinal:UInt64) {
        let stamp=frame.stamp,look=frame.look
        guard identity.presentationRequested,identity.stageID==stamp.stageID,
              identity.frameEpoch==stamp.epoch,identity.tick==stamp.snapshot.ticks,
              identity.viewID==stamp.viewID,identity.materialID==stamp.materialID,
              look.prepared.descriptor.vehicleID==31 else{return nil}
        self.identity=identity
        receipt = .init(scope:.init(stage:identity.stageID,resourceOwner:identity.ownerID,frameEpoch:identity.frameEpoch),
                      generation:look.generation,view:stamp.viewID,material:stamp.materialID,command:identity.id,
                      ordinal:ordinal,presentationRequested:identity.presentationRequested)
    }
    var scope:NativeGaragePreviewReceiptGate.Scope {receipt.scope}
    @discardableResult func submitted(to host:ZxcNativeGarageHost)->Bool {host.submitted(receipt)}
    @discardableResult func completed(_ exact:CityStageCommandCompletion,host:ZxcNativeGarageHost)->Bool {
        guard exact.identity==identity else{return false}
        return host.terminal(receipt,completed:exact.completed)
    }
    @discardableResult func presented(_ exact:CityStageDrawablePresentation,host:ZxcNativeGarageHost)->Bool {
        guard CityStageDrawablePresentation.observationAvailableOnCurrentBuild,exact.identity==identity else{return false}
        return host.presented(receipt,actualTime:exact.presentedTime)
    }
}
#endif
