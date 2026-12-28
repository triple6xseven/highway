import Foundation

/// Optional cosmetic selection authority, independent of the actual City
/// pose/scene/command owner. A store authenticates its own prepared assets;
/// only this owner identifies the *current* selection, including A→B→A.
/// No frame clock, physics state, persistence or GPU command is owned here.
@MainActor
final class ZxcAppearanceSelectionOwner {
    enum Failure:Error,Equatable {case retired, nestedFrame, exhausted, invalidPrepared}
    struct Request:Equatable {
        fileprivate let owner:UUID
        let generation:UInt64
        let descriptor:NativeBodyAppearanceDescriptor
        fileprivate init(owner:UUID,generation:UInt64,descriptor:NativeBodyAppearanceDescriptor) {
            self.owner=owner;self.generation=generation;self.descriptor=descriptor
        }
    }
    /// The preparation result is sealed to its original request. A caller
    /// cannot re-label a late A payload with the generation of a new A.
    struct PreparedSelection {
        fileprivate let request:Request
        fileprivate let prepared:ZxcAccessoryKitStore.Prepared
        fileprivate init(request:Request,prepared:ZxcAccessoryKitStore.Prepared) {
            self.request=request;self.prepared=prepared
        }
    }
    struct Snapshot {
        fileprivate let owner:UUID
        let generation:UInt64
        let prepared:ZxcAccessoryKitStore.Prepared
        let catalogSHA256:String
        // A submitted snapshot strongly retains its exact store and uploads.
        // The real stage must retain it until that command's terminal drain.
        // Unsubmitted snapshots confer no encode authority after a commit.
        fileprivate let store:ZxcAccessoryKitStore
        fileprivate init(owner:UUID,generation:UInt64,prepared:ZxcAccessoryKitStore.Prepared,catalogSHA256:String,store:ZxcAccessoryKitStore) {
            self.owner=owner;self.generation=generation;self.prepared=prepared
            self.store=store;self.catalogSHA256=catalogSHA256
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

    init(store:ZxcAccessoryKitStore,initial:NativeBodyAppearanceDescriptor,projectedPixels:Double)throws {
        let prepared=try store.prepare(initial,projectedPixels:projectedPixels)
        current=Snapshot(owner:id,generation:0,prepared:prepared,catalogSHA256:store.catalogSHA256,store:store)
    }

    /// The latest request supersedes every older uncompleted request even
    /// when the descriptor returns to exactly the same stable kit code.
    /// Last good active snapshot remains until a complete successful result.
    func request(_ descriptor:NativeBodyAppearanceDescriptor,store:ZxcAccessoryKitStore)throws->Request {
        guard !retired else{throw Failure.retired}
        guard !encoding else{throw Failure.nestedFrame}
        guard sequence<UInt64.max else{throw Failure.exhausted}
        sequence+=1
        let next=Request(owner:id,generation:sequence,descriptor:descriptor)
        pending=Pending(request:next,store:store)
        return next
    }

    /// May do synchronous cold I/O/upload, therefore must run outside any
    /// actual frame scope. A stale request performs no preparation. The
    /// integrator must measure cold preparation separately from encoding.
    func prepare(_ ticket:Request,projectedPixels:Double)throws->PreparedSelection? {
        guard !encoding else{throw Failure.nestedFrame}
        guard !retired,let pending,pending.request==ticket else{return nil}
        return .init(request:ticket,prepared:try pending.store.prepare(ticket.descriptor,projectedPixels:projectedPixels))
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
        let next=Snapshot(owner:id,generation:ticket.generation,prepared:prepared,catalogSHA256:pending.store.catalogSHA256,store:pending.store)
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
            current.store === snapshot.store && current.prepared.descriptor==snapshot.prepared.descriptor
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
