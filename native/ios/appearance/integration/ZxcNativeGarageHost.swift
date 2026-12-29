import Foundation
import UIKit

/// One injected garage bridge for the *existing* Native Lab car renderer.
/// The application owns the paused stage, its render/receipt callbacks and
/// controller. This object owns no display link, command queue, mesh, camera,
/// physics, app target or package. Retire/recreate at actual owner changes.
@MainActor final class ZxcNativeGarageHost {
    enum Failure:Error {case alreadyOpen, retired}
    private let file:NativeGarageKitFileStore
    private let finishFile:NativeFinishFileStore
    private let shelf:NativeBodyLookShelfStore
    private let tuningFile:NativeGarageTuningFileStore
    private let isInstalledAndEditable:@MainActor ()->Bool
    private let presenter:ZxcGaragePresentationBinding
    private let receipts:NativeGaragePreviewReceiptGate
    private var retired=false
    private weak var board:NativeGarageBodyBoardController?
    private weak var finishBoard:NativeFinishBoardController?
    private weak var tuningBoard:NativeGarageTuningBoardController?
    private var opening=false
    private var editing:Bool {opening || board != nil || finishBoard != nil || tuningBoard != nil}

    init(directory:URL, owner:ZxcAppearanceSelectionOwner, store:ZxcAccessoryKitStore,
         scope:NativeGaragePreviewReceiptGate.Scope,
         isInstalledAndEditable:@escaping @MainActor ()->Bool,
         projectedPixels:@escaping @MainActor ()->Double,
         requestDirtyFrame:@escaping @MainActor (UInt64)->Void) {
        let receipts=NativeGaragePreviewReceiptGate(scope:scope)
        self.receipts=receipts
        self.isInstalledAndEditable=isInstalledAndEditable
        file=NativeGarageKitFileStore(directory:directory)
        finishFile=NativeFinishFileStore(directory:directory)
        shelf=NativeBodyLookShelfStore(directory:directory)
        tuningFile=NativeGarageTuningFileStore(directory:directory)
        presenter=ZxcGaragePresentationBinding(owner:owner,store:store,isInstalledAndEditable:isInstalledAndEditable,
            projectedPixels:projectedPixels,requestPresentation:{ [weak receipts] generation in
                guard receipts?.select(generation)==true else{return}
                requestDirtyFrame(generation)
            },hasPresented:{ [weak receipts] generation in receipts?.hasPresented(generation)==true })
    }

    /// Call after the actual renderer is installed and before resuming the
    /// first drive. A corrupted/unsupported save refuses without deleting it
    /// or silently installing Stock. No new durable write occurs here.
    func restoreSavedAppearance()throws {
        guard !retired else{throw Failure.retired}
        guard !editing else{throw Failure.alreadyOpen}
        // Both independently owned records must be valid before publishing any
        // visual change; do not make a half-restored appearance visible.
        opening=true;defer{opening=false}
        let saved=try file.load(vehicleID:31),finish=try finishFile.load(vehicleID:31)
        let lease=try presenter.present(.init(vehicleID:31,equipped:saved.state.equipped),finish:finish.finish)
        guard lease.isCurrent() else{throw NativeGarageEditError.stalePresentation}
    }

    @discardableResult func open(in parent:UIViewController, inspectYaw:@escaping (Double)->Void,
         didFinish:@escaping (NativeGarageBodyBoardController.Finish)->Void,
         didRefuse:@escaping (Error)->Void)throws -> NativeGarageBodyBoardController {
        guard !retired else{throw Failure.retired}
        guard !editing else{throw Failure.alreadyOpen}
        opening=true;defer{opening=false}
        let session=NativeGarageEditSession(store:file,present:presenter.present)
        let opened=try NativeGarageBodyBoardController.open(in:parent,vehicleID:31,session:session,shelf:shelf,
            readEquipped:{[weak self] in
                guard let self,!self.retired,self.isInstalledAndEditable()else{throw NativeGarageEditError.stalePresentation}
                let saved=try self.file.load(vehicleID:31)
                return try .init(vehicleID:31,equipped:saved.state.equipped)
            },inspectYaw:inspectYaw,
            didFinish:{[weak self] result in self?.board=nil;didFinish(result)},didRefuse:didRefuse)
        board=opened
        return opened
    }

    /// Opening a second tab while the previous draft is live is refused.
    /// User can Apply/Cancel it before selecting a different editor.
    @discardableResult func openFinish(in parent:UIViewController,
         didFinish:@escaping (NativeFinishBoardController.Outcome)->Void,
         didRefuse:@escaping (Error)->Void)throws -> NativeFinishBoardController {
        guard !retired else{throw Failure.retired}
        guard !editing else{throw Failure.alreadyOpen}
        opening=true;defer{opening=false}
        let session=NativeFinishEditSession(store:finishFile,present:presenter.presentFinish)
        let opened=try NativeFinishBoardController.open(in:parent,vehicleID:31,session:session,
            didFinish:{[weak self] result in self?.finishBoard=nil;didFinish(result)},didRefuse:didRefuse)
        finishBoard=opened
        return opened
    }

    /// Separate mechanical value editor. Current stock-only physical sessions
    /// remain untouched: Save setup is a durable future-drive request, not
    /// a confirmation that this Stage installed modified handling.
    @discardableResult func openTuning(in parent:UIViewController,
         isCurrent:@escaping @MainActor ()->Bool = { true },
         didFinish:@escaping (NativeGarageTuningBoardController.Outcome)->Void,
         didRefuse:@escaping (Error)->Void)throws -> NativeGarageTuningBoardController {
        guard !retired else{throw Failure.retired}
        guard !editing else{throw Failure.alreadyOpen}
        guard isInstalledAndEditable(),isCurrent()else{throw NativeGarageEditError.stalePresentation}
        opening=true;defer{opening=false}
        let session=NativeGarageTuningEditSession(store:tuningFile,isCurrent:{[weak self] in
            guard let self,!self.retired else{return false}
            return self.isInstalledAndEditable() && isCurrent()
        })
        let opened=try NativeGarageTuningBoardController.open(in:parent,vehicleID:31,session:session,
            didFinish:{[weak self] result in self?.tuningBoard=nil;didFinish(result)},didRefuse:didRefuse)
        tuningBoard=opened
        return opened
    }

    /// Explicit Agent X handoff for a NEW qualified physical session. Never
    /// called by restoreSavedAppearance, a visual edit, or current Stage.
    func savedSetupForFutureDrive()throws->NativeGarageSetupHandoff {
        guard !retired,!editing else{throw Failure.alreadyOpen}
        return try .saved(vehicleID:31,store:tuningFile)
    }

    /// Actual Back requires rollback even if the screen is about to leave.
    func cancelAndClose()throws {
        if let board {try board.cancelAndClose()}
        else if let finishBoard {try finishBoard.cancelAndClose()}
        else if let tuningBoard {try tuningBoard.cancelAndClose()}
    }

    /// Call from real submitted-frame ownership after actual command commit,
    /// with the exact source's appearance generation, render receipt identity
    /// and monotonic submission ordinal. No fabricated presentation events.
    @discardableResult func submitted(_ exact:NativeGaragePreviewReceiptGate.Submission)->Bool {receipts.submitted(exact)}
    @discardableResult func terminal(_ exact:NativeGaragePreviewReceiptGate.Submission,completed:Bool)->Bool {
        let observed=receipts.terminal(exact,completed:completed)
        if observed && receipts.hasPresented(exact.generation){board?.presentationDidChange();finishBoard?.presentationDidChange()}
        return observed
    }
    @discardableResult func presented(_ exact:NativeGaragePreviewReceiptGate.Submission,actualTime:Double)->Bool {
        let observed=receipts.presented(exact,actualTime:actualTime)
        if observed && receipts.hasPresented(exact.generation){board?.presentationDidChange();finishBoard?.presentationDidChange()}
        return observed
    }

    /// Only after the application's actual scene is destroyed; never use in
    /// place of user Cancel. Already submitted GPU custody remains with Stage.
    func abandonDestroyedScene()throws {
        retired=true;receipts.retire();try board?.abandonDestroyedScene();try finishBoard?.abandonDestroyedScene();try tuningBoard?.abandonDestroyedScene();board=nil;finishBoard=nil;tuningBoard=nil
    }
}
