import Foundation

/// Existing two original bitmap keys are retained. The full ledger writes
/// first; its old 50-bit projection is repairable after an interruption.
/// Storage errors or unsupported existing values must not erase a record.
@MainActor protocol NativeCityRelicStorage:AnyObject {
    func read(_ key:String)throws->String?
    func write(_ value:String,key:String)throws
}

enum NativeCityRelicStorageError:Error {case malformed,changed,writeRefused}
@MainActor final class NativeCityRelicDefaultsStorage:NativeCityRelicStorage {
    private let defaults:UserDefaults
    init(_ defaults:UserDefaults){self.defaults=defaults}
    func read(_ key:String)throws->String? {
        guard let value=defaults.object(forKey:key) else{return nil}
        guard let bits=value as? String else{throw NativeCityRelicStorageError.malformed}
        return bits
    }
    func write(_ value:String,key:String)throws {
        defaults.set(value,forKey:key)
        guard defaults.object(forKey:key) as? String==value else{throw NativeCityRelicStorageError.writeRefused}
    }
}

/// One app-lifetime owner. Only a receipt minted by the existing Stage
/// after its real physical step may advance the hunt. No caller pose
/// adapter, camera callback, practice/replay/online or garage authority.
@MainActor final class NativeCityRelicProgress {
    enum SaveState:Equatable {case clean,pending,unavailable}
    struct Status:Equatable {
        let found,total:Int
        let save:SaveState
        var label:String { "ReflexCore \(found)/\(total)" + (save == .clean ? "" : save == .pending ? " · save pending" : " · save unavailable") }
    }
    private struct Active {
        let identity:CityRelicRunIdentity
        var tick:Int,time:Double
    }
    private let storage:NativeCityRelicStorage
    private var hunt=NativeRelicHunt()
    private var active:Active?
    private var saveState:SaveState = .clean
    private var retryAfter:Int?
    private var newSinceAttempt=false
    private(set) var commits=0
    var visualHunt:NativeRelicHunt {hunt} // value-only, never reads or writes storage
    var status:Status {.init(found:hunt.found.count,total:NativeRelicHunt.count,save:saveState)}
    init(storage:NativeCityRelicStorage){
        self.storage=storage;refresh()
    }
    private func valid(_ bits:String?,legacy:Bool)throws {
        guard let bits else{return}
        guard !bits.isEmpty,bits.utf8.count<=4096,bits.utf8.allSatisfy({$0==48 || $0==49}),
              !legacy || bits.utf8.count==NativeRelicHunt.originalCount else{throw NativeCityRelicStorageError.malformed}
    }
    private func read()throws->(String?,String?) {
        var old:String?,ledger:String?,failed=false
        do{old=try storage.read(NativeRelicHunt.originalKey);try valid(old,legacy:true);hunt.load(original:old,ledger:nil)}
        catch{failed=true}
        do{ledger=try storage.read(NativeRelicHunt.ledgerKey);try valid(ledger,legacy:false);hunt.load(original:nil,ledger:ledger)}
        catch{failed=true}
        guard !failed else{throw NativeCityRelicStorageError.malformed}
        return (old,ledger)
    }
    private func refresh(){
        do{_=try read();saveState=hunt.dirty ? .pending:.clean}
        catch{saveState = .unavailable}
    }
    @discardableResult func begin(_ receipt:CityRelicRunIdentity)->Bool {
        guard active==nil,receipt.startTick>=0,receipt.startTime.isFinite,receipt.startTime>=0 else{return false}
        refresh()
        active = .init(identity:receipt,tick:receipt.startTick,time:receipt.startTime)
        retryAfter=nil;newSinceAttempt=hunt.dirty
        return true
    }
    @discardableResult func committed(_ receipt:CityRelicCommittedTick)->[Int] {
        guard var owner=active,owner.identity==receipt.identity,owner.tick<Int.max,
              receipt.tick==owner.tick+1,receipt.time.isFinite,receipt.time>owner.time,
              abs((receipt.time-owner.time)-1.0/120.0)<1e-8 else{return []}
        owner.tick=receipt.tick;owner.time=receipt.time;active=owner;commits+=1
        let found=hunt.tick(receipt.pose,scope:.localCity)
        if !found.isEmpty {newSinceAttempt=true;if saveState != .unavailable {saveState = .pending}}
        return found
    }
    /// At most one save attempt per actual batch (not once per 120 Hz tick).
    /// A failed write is retried after one second of committed gameplay or
    /// on the explicit run-end cut; never pauses the car or allocates a timer.
    func endBatch(_ identity:CityRelicRunIdentity) {
        guard let owner=active,owner.identity==identity,hunt.dirty else{return}
        guard newSinceAttempt || retryAfter.map({owner.tick >= $0}) == true else{return}
        flush();newSinceAttempt=false
        retryAfter=hunt.dirty ? owner.tick+min(120,Int.max-owner.tick):nil
    }
    func finish(_ identity:CityRelicRunIdentity) {
        guard active?.identity==identity else{return}
        active=nil
        if hunt.dirty{flush()}
        retryAfter=nil;newSinceAttempt=false
    }
    private func flush(){
        guard hunt.dirty else{return}
        do {
            let (old,ledger)=try read()
            guard let p=hunt.pending(original:old,ledger:ledger) else{return}
            if ledger != p.ledger {
                try storage.write(p.ledger,key:NativeRelicHunt.ledgerKey)
                guard try storage.read(NativeRelicHunt.ledgerKey)==p.ledger else{throw NativeCityRelicStorageError.writeRefused}
            }
            if old != p.original {
                try storage.write(p.original,key:NativeRelicHunt.originalKey)
                guard try storage.read(NativeRelicHunt.originalKey)==p.original else{throw NativeCityRelicStorageError.writeRefused}
            }
            hunt.didSave();saveState = .clean
        } catch {saveState = .unavailable}
    }
}

/// Atomically written primary bitmaps in the existing Native Lab sandbox.
/// UserDefaults is a read/import and best-effort compatibility mirror,
/// not the durability receipt (Foundation may flush asynchronously).
/// Does not create its directory until the first legitimate pickup.
@MainActor final class NativeCityRelicAtomicStorage:NativeCityRelicStorage {
    private let directory:URL,legacy:NativeCityRelicStorage?
    private let fm=FileManager.default
    init(directory:URL,legacy:NativeCityRelicStorage?=nil){
        self.directory=directory.standardizedFileURL.resolvingSymlinksInPath();self.legacy=legacy
    }
    private func path(_ key:String)throws->URL{
        switch key{
        case NativeRelicHunt.originalKey:return directory.appendingPathComponent("highway.reflex.r1.bitmap")
        case NativeRelicHunt.ledgerKey:return directory.appendingPathComponent("highway.reflex.r2.bitmap")
        default:throw NativeCityRelicStorageError.malformed
        }
    }
    private func valid(_ value:String,_ key:String)throws {
        let n=value.utf8.count
        guard n>0,n<=4096,value.utf8.allSatisfy({$0==48 || $0==49}),
              key != NativeRelicHunt.originalKey || n==NativeRelicHunt.originalCount else{throw NativeCityRelicStorageError.malformed}
    }
    private func primary(_ key:String)throws->String? {
        let p=try path(key)
        let attrs:[FileAttributeKey:Any]
        do{attrs=try fm.attributesOfItem(atPath:p.path)}
        catch let e as NSError where e.domain==NSCocoaErrorDomain && (e.code==NSFileNoSuchFileError || e.code==NSFileReadNoSuchFileError){return nil}
        guard attrs[.type] as? FileAttributeType == .typeRegular,
              let n=attrs[.size] as? NSNumber,n.intValue>0,n.intValue<=4096,
              p.resolvingSymlinksInPath()==p else{throw NativeCityRelicStorageError.malformed}
        let data=try Data(contentsOf:p)
        guard data.count==n.intValue,let value=String(data:data,encoding:.utf8) else{throw NativeCityRelicStorageError.malformed}
        try valid(value,key);return value
    }
    func read(_ key:String)throws->String? {
        let a=try primary(key)
        let b:String?
        do {
            b=try legacy?.read(key)
            if let b{try valid(b,key)}
        }catch{
            // A valid primary is authoritative; never overwrite a malformed
            // old compatibility value. If no primary exists, fail closed.
            if let a{return a}
            throw error
        }
        guard let a else{return b};guard let b else{return a}
        let x=Array(a.utf8),y=Array(b.utf8)
        return String(decoding:(0..<max(x.count,y.count)).map{i in
            (i<x.count && x[i]==49) || (i<y.count && y[i]==49) ? UInt8(49):UInt8(48)
        },as:UTF8.self)
    }
    func write(_ value:String,key:String)throws {
        try valid(value,key)
        let p=try path(key)
        if let prior=try read(key){
            let next=Array(value.utf8),old=Array(prior.utf8)
            guard next.count>=old.count,old.indices.allSatisfy({old[$0] != 49 || next[$0]==49})
            else{throw NativeCityRelicStorageError.changed}
        }
        try fm.createDirectory(at:directory,withIntermediateDirectories:true)
        guard directory.resolvingSymlinksInPath()==directory else{throw NativeCityRelicStorageError.malformed}
        try Data(value.utf8).write(to:p,options:.atomic)
        guard try primary(key)==value else{throw NativeCityRelicStorageError.writeRefused}
        // Retain original defaults keys for compatible readers. A failed
        // mirror cannot revoke the already verified atomic primary; never
        // replace malformed legacy values with a guess.
        if let legacy {
            do {
                if let before=try legacy.read(key){try valid(before,key)}
                try legacy.write(value,key:key)
            }catch{}
        }
    }
}
