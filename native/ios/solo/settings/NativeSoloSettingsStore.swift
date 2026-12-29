import Foundation

struct NativeSoloSettingsRecord: Equatable, Sendable {
    let revision:UInt64
    let settings:NativeSoloSettings
}

/// Private single-process App Support record. No browser/online profile import,
/// no writes during view construction, no overwrite of malformed/future data.
@MainActor final class NativeSoloSettingsStore {
    static let maxBytes=16_384
    let directory:URL
    private let reducedMotion:Bool
    private var folder:URL {directory.appendingPathComponent("Highway.SoloSettings.v1",isDirectory:true)}
    private var file:URL {folder.appendingPathComponent("settings.hgs",isDirectory:false)}
    init(directory:URL,reducedMotion:Bool){self.directory=directory;self.reducedMotion=reducedMotion}
    private struct Envelope:Codable {let revision:UInt64;let settings:NativeSoloSettings}
    private static let magic=Data([72,71,83,79,1,0,0,0]) // HGSO v1
    private func attributes(_ url:URL)throws->[FileAttributeKey:Any]? {
        do {return try FileManager.default.attributesOfItem(atPath:url.path)} catch {
            let e=error as NSError
            if e.domain==NSCocoaErrorDomain && (e.code==NSFileNoSuchFileError || e.code==NSFileReadNoSuchFileError) || e.domain==NSPOSIXErrorDomain && e.code==Int(ENOENT){return nil}
            throw error
        }
    }
    private static func encode(_ r:Envelope)throws->Data {
        let e=JSONEncoder();e.outputFormatting=[.sortedKeys,.withoutEscapingSlashes];return try e.encode(r)
    }
    private static func crc(_ d:Data)->UInt32 {
        var c:UInt32=0xffffffff
        for b in d {c ^= UInt32(b);for _ in 0..<8 {c=(c>>1)^((c&1)==0 ? 0:0xedb88320)}}
        return ~c
    }
    func read()throws->NativeSoloSettingsRecord {
        let fresh=NativeSoloSettingsRecord(revision:0,settings:.fresh(reducedMotion:reducedMotion))
        guard let parent=try attributes(folder) else{return fresh}
        guard parent[.type] as? FileAttributeType == .typeDirectory else{throw NativeSoloSettings.Fault.corrupt}
        guard let a=try attributes(file) else{return fresh}
        guard a[.type] as? FileAttributeType == .typeRegular,let n=(a[.size] as? NSNumber)?.intValue,n>12,n<=Self.maxBytes else{throw NativeSoloSettings.Fault.corrupt}
        let handle=try FileHandle(forReadingFrom:file);defer{try? handle.close()}
        var bytes=Data()
        while bytes.count<=Self.maxBytes,let more=try handle.read(upToCount:Self.maxBytes+1-bytes.count),!more.isEmpty{bytes.append(more)}
        guard bytes.count==n,bytes.prefix(8)==Self.magic else{throw NativeSoloSettings.Fault.corrupt}
        let encoded=Data(bytes.dropLast(4));let check=bytes.suffix(4).reduce(UInt32(0)){$0<<8|UInt32($1)}
        guard Self.crc(encoded)==check else{throw NativeSoloSettings.Fault.corrupt}
        let json=Data(encoded.dropFirst(8));let e=try JSONDecoder().decode(Envelope.self,from:json)
        guard e.revision>0,try Self.encode(e)==json else{throw NativeSoloSettings.Fault.corrupt}
        try e.settings.validate();return .init(revision:e.revision,settings:e.settings)
    }
    func save(_ wanted:NativeSoloSettings,replacing record:NativeSoloSettingsRecord)throws->NativeSoloSettingsRecord {
        try wanted.validate()
        guard try read()==record else{throw NativeSoloSettings.Fault.conflict}
        guard wanted != record.settings else{return record}
        guard record.revision<UInt64.max else{throw NativeSoloSettings.Fault.overflow}
        let next=NativeSoloSettingsRecord(revision:record.revision+1,settings:wanted)
        var bytes=Self.magic;bytes.append(try Self.encode(.init(revision:next.revision,settings:wanted)))
        let c=Self.crc(bytes);for i in (0..<4).reversed(){bytes.append(UInt8(truncatingIfNeeded:c>>(i*8)))}
        guard bytes.count<=Self.maxBytes else{throw NativeSoloSettings.Fault.invalid}
        try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        try bytes.write(to:file,options:.atomic);return next
    }
}

@MainActor final class NativeSoloSettingsSession {
    struct Draft:Equatable {
        fileprivate let owner:UUID, generation:UInt64
        let settings:NativeSoloSettings
    }
    private let store:NativeSoloSettingsStore
    private let scope:@MainActor ()->Bool
    private let initial:NativeSoloSettingsRecord
    private let owner=UUID()
    private var generation:UInt64=0
    private(set) var closed=false
    private(set) var settings:NativeSoloSettings
    var draft:Draft {.init(owner:owner,generation:generation,settings:settings)}
    init(store:NativeSoloSettingsStore,isCurrent:@escaping @MainActor ()->Bool)throws {
        guard isCurrent() else{throw NativeSoloSettings.Fault.scope}
        self.store=store;scope=isCurrent;initial=try store.read();settings=initial.settings
        guard isCurrent() else{throw NativeSoloSettings.Fault.scope}
    }
    func preview(_ value:NativeSoloSettings,using exact:Draft)throws->Draft {
        guard !closed,scope(),exact==draft else{throw NativeSoloSettings.Fault.scope}
        try value.validate();if value==settings{return draft}
        guard generation<UInt64.max else{throw NativeSoloSettings.Fault.overflow}
        settings=value;generation+=1;return draft
    }
    func confirm(_ exact:Draft)throws->NativeSoloSettingsRecord {
        guard !closed,scope(),exact==draft else{throw NativeSoloSettings.Fault.scope}
        let result=try store.save(settings,replacing:initial);closed=true;return result
    }
    func cancel(){guard !closed else{return};settings=initial.settings;closed=true}
}
