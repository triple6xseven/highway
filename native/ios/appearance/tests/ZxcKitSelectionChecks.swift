import Foundation
import Dispatch
import Metal
import simd

/// Actual prepared kits and a real committed offscreen command. The real
/// City stage integration still must retain the snapshot in its own
/// submitted-command record and release only on its terminal receipt.
@MainActor
enum ZxcKitSelectionChecks {
    typealias H=ZxcAccessoryMetalChecks
    static func verify(root:URL,device:MTLDevice,lib:MTLLibrary,queue:MTLCommandQueue,
                       base:ZxcMaterialMesh,a:ZxcAccessoryKitStore,b:ZxcAccessoryKitStore)throws {
        let stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock)
        let signature=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.signatureKit())
        let wingless=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.fitting(1,at:.wing))
        let owner=try ZxcAppearanceSelectionOwner(store:a,initial:stock,projectedPixels:1000)
        guard let start=owner.capture()else{throw H.Failure(message:"initial stock snapshot")}
        let oldA=try owner.request(signature,store:a)
        guard let delayed=try owner.prepare(oldA,projectedPixels:1000)else{throw H.Failure(message:"old A preparation")}
        let nextB=try owner.request(wingless,store:a)
        let stalePrep=try owner.prepare(oldA,projectedPixels:1000)
        try H.check(stalePrep==nil,"superseded request still prepared")
        guard let preparedB=try owner.prepare(nextB,projectedPixels:1000),
              let committedB=try owner.commit(preparedB)else{throw H.Failure(message:"B commit")}
        let nextA=try owner.request(signature,store:a)
        guard let latestA=try owner.prepare(nextA,projectedPixels:1000),
              let committedA=try owner.commit(latestA)else{throw H.Failure(message:"new A commit")}
        let staleCommit=try owner.commit(delayed)
        try H.check(staleCommit==nil && committedA.generation>committedB.generation &&
            !owner.accepts(start) && !owner.accepts(committedB) && owner.accepts(committedA),"late A replaced current A")
        let foreignTicket=try owner.request(signature,store:a)
        let alienOwner=try ZxcAppearanceSelectionOwner(store:b,initial:stock,projectedPixels:1000)
        let alienTicket=try alienOwner.request(signature,store:b)
        guard let alien=try alienOwner.prepare(alienTicket,projectedPixels:1000)else{throw H.Failure(message:"alien preparation")}
        let foreignResult=try owner.commit(alien)
        try H.check(foreignResult==nil,"foreign catalog selection committed")
        let cancelled=try owner.cancel(foreignTicket)
        try H.check(cancelled && owner.accepts(committedA),"failure/cancel changed last good look")
        let reentrant=try owner.withAccepted(committedA){_,prepared -> Bool in
            try H.check(prepared.descriptor==signature,"current appearance")
            do {_=try owner.request(stock,store:a);throw H.Failure(message:"reentrant selection")}
            catch ZxcAppearanceSelectionOwner.Failure.nestedFrame {}
            do {try owner.retire();throw H.Failure(message:"reentrant retire")}
            catch ZxcAppearanceSelectionOwner.Failure.nestedFrame {}
            return true
        }
        try H.check(reentrant==true && owner.accepts(committedA),"reentrant refusal changed committed look")
        let other=try ZxcAppearanceSelectionOwner(store:a,initial:stock,projectedPixels:1000)
        try H.check(!other.accepts(committedA),"foreign selection owner accepted snapshot")
        try owner.retire()
        try H.check(owner.capture()==nil && !owner.accepts(committedA),"retired owner accepted old snapshot")

        // Use a fresh store to isolate retained-resource lifetime. Actual
        // old command is committed first; it may already complete by the
        // time a later selection is prepared. No fake timer or completion.
        let folder=root.appendingPathComponent("a")
        var oldStore:ZxcAccessoryKitStore?=try ZxcAccessoryKitStore(manifest:Data(contentsOf:folder.appendingPathComponent("catalog.json")),
            root:folder,device:device,library:lib,color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1)
        weak var retainedStore:ZxcAccessoryKitStore?=oldStore
        let live=try ZxcAppearanceSelectionOwner(store:oldStore!,initial:stock,projectedPixels:1000)
        // A genuine failed source preparation must not replace the
        // selected snapshot. Test a not-yet-cached workshop rear payload.
        let rear=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:NativeBodyKitCode.stock.fitting(5,at:.rear))
        let missing=try live.request(rear,store:oldStore!)
        let badURL=folder.appendingPathComponent("vehicles/zxc-mobile/rear/part-5.native.bin")
        let bytes=try Data(contentsOf:badURL)
        var corrupt=bytes;corrupt[0]^=1
        do {
            try corrupt.write(to:badURL);defer{try? bytes.write(to:badURL)}
            do {
                _=try live.prepare(missing,projectedPixels:1000)
                throw H.Failure(message:"tampered requested kit prepared")
            }catch ZxcAccessoryNativePack.Failure.integrity {}
            try H.check(live.capture()?.prepared.descriptor==stock && oldStore!.cachedCount==0,"failed preparation replaced stock")
        }
        let failedCancelled=try live.cancel(missing)
        try H.check(failedCancelled,"failed pending request not cancelled")

        var coldNs:UInt64=0,warmNs:UInt64=0
        do {
            let coldRequest=try live.request(signature,store:oldStore!)
            let start=DispatchTime.now().uptimeNanoseconds
            guard let cold=try live.prepare(coldRequest,projectedPixels:1000)else{throw H.Failure(message:"cold preparation")}
            coldNs=DispatchTime.now().uptimeNanoseconds-start
            _=try live.commit(cold)
        }
        do {
            let warmRequest=try live.request(signature,store:oldStore!)
            let start=DispatchTime.now().uptimeNanoseconds
            guard let warm=try live.prepare(warmRequest,projectedPixels:1000)else{throw H.Failure(message:"warm preparation")}
            warmNs=DispatchTime.now().uptimeNanoseconds-start
            _=try live.commit(warm)
        }
        try H.check(oldStore!.cachedCount==5,"warm prepare repeated resource upload")
        var retained=live.capture()
        guard retained != nil,let cmd=queue.makeCommandBuffer()else{throw H.Failure(message:"command allocation")}
        let target=try H.Target(device),p=MTLRenderPassDescriptor()
        p.colorAttachments[0].texture=target.color;p.colorAttachments[0].loadAction = .clear
        p.colorAttachments[0].storeAction = .store
        p.depthAttachment.texture=target.depth;p.depthAttachment.loadAction = .clear;p.depthAttachment.clearDepth=1
        p.depthAttachment.storeAction = .dontCare
        guard let e=cmd.makeRenderCommandEncoder(descriptor:p)else{throw H.Failure(message:"encoder")}
        let u=H.frame(center:SIMD3(0,0.65,0),radius:2.55,pose:0,paint:base.paintLinear,rim:base.rimLinear)
        let accepted:Bool?
        do {
            accepted=try live.withAccepted(retained!){store,prepared in
                try store.encode(e,prepared:prepared,uniforms:u);return true
            }
        }catch {e.endEncoding();throw error}
        e.endEncoding()
        try H.check(accepted==true,"current submission denied")
        cmd.commit()
        // Same kit code but different verified catalog must be a new scope.
        let revise=try live.request(signature,store:b)
        guard let revised=try live.prepare(revise,projectedPixels:1000),
              let actual=try live.commit(revised)else{throw H.Failure(message:"catalog revision swap")}
        try H.check(actual.catalogSHA256 != retained!.catalogSHA256 && actual.prepared.descriptor==retained!.prepared.descriptor,
                    "stable descriptor and distinct visual revision")
        oldStore=nil
        let stale=try live.withAccepted(retained!){_,_ in false}
        try H.check(retainedStore != nil && stale==nil && live.accepts(actual),"submitted lifetime or old unsubmitted authorization")
        cmd.waitUntilCompleted()
        try H.check(cmd.status == .completed,"actual command failed")
        // The actual City stage will retain the old snapshot to its real
        // terminal drain. Local witness explicitly releases it now.
        retained=nil
        try H.check(retainedStore==nil,"completed old store still retained")
        try live.retire()
        print("NATIVE_ZXC_SELECTION_AUTHORITY_PASS lateABA=0 foreignCommit=0 staleEncode=0 reentrant=0 failedPreparePreserved=1 oldStoreDrained=1 coldPrepareNs=\(coldNs) warmPrepareNs=\(warmNs) twoWarmRevisionLogicalBytes=\(a.cachedBytes+b.cachedBytes)")
    }
}
