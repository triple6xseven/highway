import Foundation

/// Optional cosmetic selection authority, independent of the actual City
/// pose/scene/command owner. A store authenticates its own prepared assets;
/// only this owner identifies the *current* selection, including A→B→A.
/// No frame clock, physics state, persistence or GPU command is owned here.
@MainActor
final class ZxcAppearanceSelectionOwner {
    enum Failure:Error,Equatable {case retired, nestedFrame, exhausted, invalidPrepared, invalidProjection}
    struct Request:Equatable {
        fileprivate let owner:UUID
        let generation:UInt64
        let descriptor:NativeBodyAppearanceDescriptor
        let finish:NativeVehicleFinish
        fileprivate init(owner:UUID,generation:UInt64,descriptor:NativeBodyAppearanceDescriptor,finish:NativeVehicleFinish) {
            self.owner=owner;self.generation=generation;self.descriptor=descriptor;self.finish=finish
        }
    }
    /// The preparation result is sealed to its original request. A caller
    /// cannot re-label a late A payload with the generation of a new A.
    struct PreparedSelection {
        fileprivate let request:Request
        fileprivate let prepared:ZxcAccessoryKitStore.Prepared
        fileprivate let colors:NativeVehicleFinish.UniformColors
        fileprivate init(request:Request,prepared:ZxcAccessoryKitStore.Prepared,colors:NativeVehicleFinish.UniformColors) {
            self.request=request;self.prepared=prepared;self.colors=colors
        }
    }
    struct Snapshot {
        fileprivate let owner:UUID
        let generation:UInt64
        let prepared:ZxcAccessoryKitStore.Prepared
        let catalogSHA256:String
        let finish:NativeVehicleFinish
        let colors:NativeVehicleFinish.UniformColors
        // A submitted snapshot strongly retains its exact store and uploads.
        // The real stage must retain it until that command's terminal drain.
        // Unsubmitted snapshots confer no encode authority after a commit.
        fileprivate let store:ZxcAccessoryKitStore
        fileprivate init(owner:UUID,generation:UInt64,prepared:ZxcAccessoryKitStore.Prepared,catalogSHA256:String,store:ZxcAccessoryKitStore,finish:NativeVehicleFinish,colors:NativeVehicleFinish.UniformColors) {
            self.owner=owner;self.generation=generation;self.prepared=prepared
            self.store=store;self.catalogSHA256=catalogSHA256;self.finish=finish;self.colors=colors
        }
    }
    private struct Pending {
        let request:Request
        let store:ZxcAccessoryKitStore
    }
    private let id=UUID()
    private var sequence:UInt64=0
    private var pending:Pending?
    private var current:Snapshot?
    private var encoding=false,retired=false

    init(store:ZxcAccessoryKitStore,initial:NativeBodyAppearanceDescriptor,projectedPixels:Double,finish:NativeVehicleFinish?=nil)throws {
        let effective=try finish ?? NativeVehicleFinish.stock(vehicleID:initial.vehicleID)
        let colors=try effective.preparedColors()
        let prepared=try store.prepare(initial,projectedPixels:projectedPixels)
        current=Snapshot(owner:id,generation:0,prepared:prepared,catalogSHA256:store.catalogSHA256,store:store,finish:effective,colors:colors)
    }

    /// The latest request supersedes every older uncompleted request even
    /// when the descriptor returns to exactly the same stable kit code.
    /// Last good active snapshot remains until a complete successful result.
    func request(_ descriptor:NativeBodyAppearanceDescriptor,store:ZxcAccessoryKitStore,finish:NativeVehicleFinish?=nil)throws->Request {
        guard !retired else{throw Failure.retired}
        guard !encoding else{throw Failure.nestedFrame}
        guard sequence<UInt64.max else{throw Failure.exhausted}
        let effective=try finish ?? (current?.prepared.descriptor.vehicleID==descriptor.vehicleID ? current?.finish:nil) ?? NativeVehicleFinish.stock(vehicleID:descriptor.vehicleID)
        sequence+=1
        let next=Request(owner:id,generation:sequence,descriptor:descriptor,finish:effective)
        pending=Pending(request:next,store:store)
        return next
    }

    /// May do synchronous cold I/O/upload, therefore must run outside any
    /// actual frame scope. A stale request performs no preparation. The
    /// integrator must measure cold preparation separately from encoding.
    func prepare(_ ticket:Request,projectedPixels:Double)throws->PreparedSelection? {
        guard !encoding else{throw Failure.nestedFrame}
        guard !retired,let pending,pending.request==ticket else{return nil}
        guard projectedPixels.isFinite,projectedPixels>=0 else{throw Failure.invalidProjection}
        // Color/stripe admission precedes any asset work. For a real color-only
        // revision the current catalog/descriptor is identical: this store
        // admits exactly one authored LOD per asset, so the immutable prepared
        // geometry already is the requested set. No repeat cache lookup/upload.
        let colors=try ticket.finish.preparedColors()
        if let current,current.store === pending.store,current.prepared.descriptor==ticket.descriptor,
           current.finish != ticket.finish,pending.store.owns(current.prepared) {
            return .init(request:ticket,prepared:current.prepared,colors:colors)
        }
        return .init(request:ticket,prepared:try pending.store.prepare(ticket.descriptor,projectedPixels:projectedPixels),colors:colors)
    }

    /// Only the latest exact request and exact catalog instance can
    /// publish a complete snapshot. Failed/mismatched preparation does not
    /// change the active appearance (or a user save, which belongs outside).
    @discardableResult
    func commit(_ result:PreparedSelection)throws->Snapshot? {
        let ticket=result.request,prepared=result.prepared
        guard !encoding else{throw Failure.nestedFrame}
        guard !retired,let pending,pending.request==ticket else{return nil}
        guard prepared.descriptor==ticket.descriptor,pending.store.owns(prepared)else{throw Failure.invalidPrepared}
        let next=Snapshot(owner:id,generation:ticket.generation,prepared:prepared,catalogSHA256:pending.store.catalogSHA256,store:pending.store,finish:ticket.finish,colors:result.colors)
        current=next;self.pending=nil
        return next
    }

    @discardableResult
    func cancel(_ ticket:Request)throws->Bool {
        guard !encoding else{throw Failure.nestedFrame}
        guard !retired,pending?.request==ticket else{return false}
        pending=nil;return true
    }

    func capture()->Snapshot? {retired ? nil:current}

    /// Capture before the actual drawable acquire and recheck after the
    /// existing scene callback. This is NOT a physics/view/encoder token.
    func accepts(_ snapshot:Snapshot)->Bool {
        guard !retired,let current else{return false}
        return snapshot.owner==id && current.generation==snapshot.generation &&
            current.store === snapshot.store && current.prepared.descriptor==snapshot.prepared.descriptor && current.finish==snapshot.finish && current.colors==snapshot.colors
    }

    /// Call only from the actual pose/scene owner after it has accepted its
    /// own frame. Reentrant selects/commits/retirement fail before changes.
    func withAccepted<T>(_ snapshot:Snapshot,_ body:(ZxcAccessoryKitStore,ZxcAccessoryKitStore.Prepared)throws->T)throws->T? {
        guard !encoding else{throw Failure.nestedFrame}
        guard accepts(snapshot),let current else{return nil}
        encoding=true;defer{encoding=false}
        return try body(current.store,current.prepared)
    }

    func retire()throws {
        guard !encoding else{throw Failure.nestedFrame}
        retired=true;pending=nil;current=nil
        // Does not pretend to finish an in-flight command. Its retained
        // Snapshot belongs to the actual stage's terminal resource drain.
    }
}
