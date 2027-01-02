import Foundation

struct NativeSoloFilmSlot: Codable, Equatable {
    let finish: NativePassFinish
    let weather: NativeSoloWeather
    let data: Data
}
struct NativeSoloPassSnapshot: Codable, Equatable {
    let revision: UInt64
    let board: NativePassBoard
    /// One visual film may own both metric slots; never duplicate those bytes.
    fileprivate let films: [NativeSoloFilmSlot]
    func film(row: NativePassFinish, metric: NativePassMetric) -> NativeSoloFilmSlot? {
        guard board.rows(metric).contains(row) else { return nil }
        return films.first(where:{ $0.finish == row })
    }
}
struct NativeSoloCitySnapshot: Codable, Equatable {
    let revision: UInt64
    let records: NativeCityRecords
}

/// Bounded local-only record files, distinct from tuning and online ledgers.
/// The existing MainActor runtime is the sole writer; no external process or
/// shared group writes. Rebase against disk before each mutation. Writes
/// occur only at an event boundary, not per simulation or rendering tick.
@MainActor final class NativeSoloRecordStore {
    static let maxPassBytes = 5_600_000 // 64 distinct films max x 85,400 Base64 bytes + rows/envelope
    static let maxCityBytes = 32_000
    private let folder: URL
    private static var writing=false
    private static func beginMutation() throws {
        guard !writing else { throw NativeSoloRecordError.stale }
        writing=true
    }
    private static func endMutation() { writing=false }
    init(directory: URL) { folder = directory.appendingPathComponent("Highway.SoloRecords.v1",isDirectory:true) }

    private struct Envelope<Value: Codable>: Codable {
        let version: Int
        let key: String
        let value: Value
    }

    private func attributes(_ url: URL) throws -> [FileAttributeKey:Any]? {
        do { return try FileManager.default.attributesOfItem(atPath:url.path) }
        catch {
            let e = error as NSError
            if (e.domain == NSCocoaErrorDomain && (e.code == NSFileNoSuchFileError || e.code == NSFileReadNoSuchFileError)) ||
                (e.domain == NSPOSIXErrorDomain && e.code == Int(ENOENT)) { return nil }
            throw error
        }
    }
    private func canonical<T:Encodable>(_ value:T) throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys,.withoutEscapingSlashes]
        return try encoder.encode(value)
    }
    // Table-driven CRC, not a seal against deliberate modification.
    private static let table: [UInt32] = (0..<256).map { n in
        var c = UInt32(n); for _ in 0..<8 { c = (c>>1)^((c&1) != 0 ? 0xedb88320 : 0) }; return c
    }
    private func crc(_ data:Data) -> UInt32 {
        var c: UInt32 = .max
        for b in data { c = (c>>8)^Self.table[Int((c^UInt32(b))&255)] }
        return ~c
    }
    private func path(_ key:String) -> URL {
        folder.appendingPathComponent(key.replacingOccurrences(of:"/",with:"_") + ".hgsr")
    }
    private func read<Value:Codable>(_ value:Value.Type, _ key:String, limit:Int) throws -> Value? {
        if let a = try attributes(folder), a[.type] as? FileAttributeType != .typeDirectory { throw NativeSoloRecordError.damaged }
        let url = path(key)
        guard let a = try attributes(url) else { return nil }
        guard a[.type] as? FileAttributeType == .typeRegular, let size = a[.size] as? NSNumber,
              size.int64Value > 8, size.int64Value <= Int64(limit) else { throw NativeSoloRecordError.damaged }
        let file = try FileHandle(forReadingFrom:url); defer { try? file.close() }
        var bytes = Data()
        while bytes.count <= limit, let chunk = try file.read(upToCount:min(65_536,limit+1-bytes.count)), !chunk.isEmpty { bytes.append(chunk) }
        guard bytes.count == size.int64Value, bytes.prefix(4).elementsEqual([72,71,83,82]) else { throw NativeSoloRecordError.damaged }
        let checksum = bytes.dropFirst(4).prefix(4).reduce(UInt32(0)) { ($0<<8)|UInt32($1) }
        let json = Data(bytes.dropFirst(8))
        guard crc(json) == checksum else { throw NativeSoloRecordError.damaged }
        let record = try JSONDecoder().decode(Envelope<Value>.self,from:json)
        guard record.version == 1, record.key == key, try canonical(record) == json else { throw NativeSoloRecordError.damaged }
        return record.value
    }
    private func write<Value:Codable>(_ value:Value, _ key:String, limit:Int) throws {
        let json = try canonical(Envelope(version:1,key:key,value:value))
        guard json.count <= limit-8 else { throw NativeSoloRecordError.damaged }
        var bytes = Data([72,71,83,82])
        let checksum = crc(json)
        for shift in [24,16,8,0] { bytes.append(UInt8(truncatingIfNeeded:checksum>>shift)) }
        bytes.append(json)
        try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
        try bytes.write(to:path(key),options:.atomic)
    }

    private func validate(_ s:NativeSoloPassSnapshot, board:NativePassBoardKey) throws {
        try s.board.validate(board)
        guard s.revision>0, s.films.count<=64, !board.previous || s.films.isEmpty else { throw NativeSoloRecordError.damaged }
        for (i,f) in s.films.enumerated() {
            guard s.board.time.contains(f.finish) || s.board.drift.contains(f.finish),
                  !s.films[..<i].contains(where:{ $0.finish == f.finish }) else { throw NativeSoloRecordError.damaged }
            try NativeSoloPassFilm.validate(f.data,board:board,row:f.finish,weather:f.weather)
        }
    }
    func pass(_ key:NativePassBoardKey) throws -> NativeSoloPassSnapshot {
        guard let s = try read(NativeSoloPassSnapshot.self,key.wireStorageKey,limit:Self.maxPassBytes) else {
            return .init(revision:0,board:NativePassBoard(),films:[])
        }
        try validate(s,board:key)
        return s
    }
    /// Archive-only read of user-supplied old per-weather PB rows. The
    /// caller must bind the archived layout explicitly. Never writable by
    /// the current simulation or attached to an old ghost.
    func previousWeatherView(_ key:NativePassBoardKey, inputs:[NativeSoloWeather:Data]) throws -> NativeSoloPassSnapshot {
        guard key.previous else { throw NativeSoloRecordError.archive }
        return .init(revision:0,board:try NativePassBoard.fromLegacyWeather(inputs,key:key),films:[])
    }

    struct PassSave {
        let snapshot: NativeSoloPassSnapshot
        let personalBests: [NativePassMetric]
        let filmStored: Bool
    }
    /// Only actual Solo simulation owner calls this after its finish. The
    /// receipt is not a trusted signature, and no global score is emitted.
    /// A caller must cancel the judge when leaving/replacing the route. An
    /// invalid film is optional; the valid local row is still recorded, and
    /// an obsolete film can no longer attach to a faster/new row.
    func finish(_ receipt:NativeSoloPassReceipt,nickname:String,film:Data? = nil,
                isCurrentLocalRun: @MainActor ()->Bool) throws -> PassSave {
        try Self.beginMutation();defer{Self.endMutation()}
        guard isCurrentLocalRun() else { throw NativeSoloRecordError.stale }
        let key = receipt.board, row = try receipt.finish(nickname:nickname)
        let old = try pass(key); var board = old.board
        let changed = try board.record(row,in:key)
        guard !changed.isEmpty else { return .init(snapshot:old,personalBests:[],filmStored:false) }
        guard old.revision < .max else { throw NativeSoloRecordError.exhausted }
        // Keep only film rows still present after the PB update. If time and
        // drift diverge, both genuine films can coexist under one driver.
        var films = old.films.filter{ board.time.contains($0.finish) || board.drift.contains($0.finish) }
        var stored = false
        if let film, let data = try? NativeSoloPassFilm.localize(film,board:key,row:row,weather:receipt.weather) {
            if let i=films.firstIndex(where:{ $0.finish == row }) { films[i] = .init(finish:row,weather:receipt.weather,data:data) }
            else { films.append(.init(finish:row,weather:receipt.weather,data:data)) }
            stored = true
        }
        let next = NativeSoloPassSnapshot(revision:old.revision+1,board:board,films:films)
        try validate(next,board:key)
        guard isCurrentLocalRun() else { throw NativeSoloRecordError.stale }
        try write(next,key.wireStorageKey,limit:Self.maxPassBytes)
        return .init(snapshot:next,personalBests:changed,filmStored:stored)
    }

    private func cityKey(_ division:NativeCityRecordDivision)->String {
        let suffix = division == .standard ? "" : division == .adrenaline ? ".adrenaline2" : ".noobies"
        return "highway.city.\(NativeSoloRecordCatalog.cityVersion).\(NativeSoloRecordCatalog.physicsVersion).\(NativeSoloRecordCatalog.cityScoring).combined"+suffix
    }
    func city(_ division:NativeCityRecordDivision) throws -> NativeSoloCitySnapshot {
        guard let r = try read(NativeSoloCitySnapshot.self,cityKey(division),limit:Self.maxCityBytes) else { return .init(revision:0,records:.init()) }
        guard r.revision > 0 else { throw NativeSoloRecordError.damaged }; try r.records.validate()
        return r
    }
    /// No implied event completion: this is a typed persistence boundary for
    /// the integrated City owner's actual completed activity, with original
    /// ID-to-card mapping. Flow/jump are free-drive observations, not a forged
    /// challenge ID. City stores last attempt, separate from mountain PB.
    enum CityResult {
        case completedEvent(id:String)
        case measuredFreeDrive(kind:NativeCityRecordKind)
    }
    func cityFinish(_ event:CityResult,division:NativeCityRecordDivision,vehicleID:Int,nickname:String,value:Int,
                    isCurrentCompletedEvent:@MainActor ()->Bool) throws -> NativeSoloCitySnapshot {
        try Self.beginMutation();defer{Self.endMutation()}
        guard isCurrentCompletedEvent() else { throw NativeSoloRecordError.stale }
        let kind:NativeCityRecordKind
        switch event {
        case .completedEvent(let id):
            guard let card = NativeSoloRecordCatalog.cityEventKinds[id] else { throw NativeSoloRecordError.invalid }; kind = card
        case .measuredFreeDrive(let k):
            guard k == .flow || k == .jump else { throw NativeSoloRecordError.invalid }; kind = k
        }
        let old = try city(division); guard old.revision < .max else { throw NativeSoloRecordError.exhausted }
        var records = old.records
        try records.put(kind:kind,name:nickname,value:value,vehicleID:vehicleID)
        let next = NativeSoloCitySnapshot(revision:old.revision+1,records:records)
        guard isCurrentCompletedEvent() else { throw NativeSoloRecordError.stale }
        try write(next,cityKey(division),limit:Self.maxCityBytes)
        return next
    }

    private struct Discoveries: Codable { let revision:UInt64; let ids:[String] }
    private let discoveryKey = "city-stops.v1"
    private func discoverySnapshot() throws -> Discoveries {
        guard let v = try read(Discoveries.self,discoveryKey,limit:2048) else { return .init(revision:0,ids:[]) }
        guard v.revision>0, v.ids == Array(Set(v.ids)).sorted(),
              Set(v.ids).isSubset(of:NativeSoloRecordCatalog.cityStops) else { throw NativeSoloRecordError.damaged }
        return v
    }
    func discoveries() throws -> [String] { try discoverySnapshot().ids }
    @discardableResult func discover(_ id:String,isActualLocalDiscovery:@MainActor ()->Bool) throws -> Bool {
        try Self.beginMutation();defer{Self.endMutation()}
        guard NativeSoloRecordCatalog.cityStops.contains(id), isActualLocalDiscovery() else { throw NativeSoloRecordError.invalid }
        let old = try discoverySnapshot()
        guard !old.ids.contains(id) else { return false }
        guard old.revision < .max else { throw NativeSoloRecordError.exhausted }
        try write(Discoveries(revision:old.revision+1,ids:(old.ids+[id]).sorted()),discoveryKey,limit:2048)
        return true
    }
}

extension NativeSoloRecordStore {
    private struct Attack:Codable { let revision:UInt64; let bytes:Data }
    private struct Slide:Codable { let revision:UInt64; let score:Int }
    /// On reload return only a replay candidate: display a checked Best only
    /// after actual physical qualification. Do not treat stored bytes as proof.
    func attackCandidate(_ scope:NativeSoloTougeScope) throws -> NativeSoloAttackTape? {
        try scope.validate()
        guard let a=try read(Attack.self,scope.keyStem+"_attack",limit:408_000) else { return nil }
        guard a.revision>0 else { throw NativeSoloRecordError.damaged }
        return try NativeSoloAttackTape.decode(a.bytes,scope:scope)
    }
    /// Pass previously verified incumbent, if any, from the exact disk
    /// candidate. A stale or unchecked incumbent cannot be overwritten.
    @discardableResult func saveAttack(_ run:NativeSoloAttackReplayAudit.Qualified,
        incumbent:NativeSoloAttackReplayAudit.Qualified?, isCurrent:@MainActor ()->Bool) throws -> Bool {
        try Self.beginMutation();defer{Self.endMutation()}
        guard isCurrent() else { throw NativeSoloRecordError.stale }
        let scope=run.tape.scope,key=scope.keyStem+"_attack"
        let old=try read(Attack.self,key,limit:408_000)
        if let old {
            guard old.revision>0,let incumbent,incumbent.tape.scope==scope,
                  incumbent.tape.originalJSON==old.bytes else { throw NativeSoloRecordError.stale }
            if incumbent.penalizedTicks<=run.penalizedTicks { return false }
        } else if incumbent != nil { throw NativeSoloRecordError.stale }
        guard (old?.revision ?? 0)<UInt64.max,isCurrent() else { throw NativeSoloRecordError.stale }
        try write(Attack(revision:(old?.revision ?? 0)+1,bytes:run.tape.originalJSON),key,limit:408_000)
        return true
    }
    func slideBest(_ scope:NativeSoloTougeScope)throws->Int? {
        try scope.validate()
        guard let r=try read(Slide.self,scope.keyStem+"_slide",limit:2048) else { return nil }
        guard r.revision>0,(1...100_000_000).contains(r.score) else { throw NativeSoloRecordError.damaged }
        return r.score
    }
    @discardableResult func saveSlide(_ run:NativeSoloSlideReceipt,isCurrent:@MainActor ()->Bool)throws->Bool {
        try Self.beginMutation();defer{Self.endMutation()}
        guard isCurrent() else { throw NativeSoloRecordError.stale }
        let key=run.scope.keyStem+"_slide"
        let old=try read(Slide.self,key,limit:2048)
        if let old {
            guard old.revision>0,(1...100_000_000).contains(old.score) else { throw NativeSoloRecordError.damaged }
            if old.score>=run.score { return false }
        }
        guard (old?.revision ?? 0)<UInt64.max,isCurrent() else { throw NativeSoloRecordError.stale }
        try write(Slide(revision:(old?.revision ?? 0)+1,score:run.score),key,limit:2048)
        return true
    }
}

#if HIGHWAY_NATIVE_SWITCHBACK_SOURCE
extension NativeSoloRecordStore {
    // Separate local 8-bit lesson progress, not an online/PB/score record.
    // Same bounded canonical envelope, CRC, mutation permit and atomic write
    // as all of the actual existing local record files.
    private struct AcademyProgress:Codable {let revision:UInt64,mask:Int}
    private var academyKey:String {"switchback-academy.v1"}
    private func academyProgress()throws->AcademyProgress {
        guard let value=try read(AcademyProgress.self,academyKey,limit:2048) else{return .init(revision:0,mask:0)}
        guard value.revision>0,(1..<256).contains(value.mask),value.revision==UInt64(value.mask.nonzeroBitCount) else{throw NativeSoloRecordError.damaged}
        return value
    }
    func academyMask()throws->Int {try academyProgress().mask}
    @discardableResult
    func recordAcademy(_ completion:NativeAcademyCompletion,isCurrent:@MainActor ()->Bool)throws->Bool {
        try Self.beginMutation();defer{Self.endMutation()}
        guard (0..<8).contains(completion.lesson),completion.ticks>0,completion.ticks<=1_000_000,
              completion.time.isFinite,abs(completion.time-Double(completion.ticks)/120)<1e-5,
              isCurrent() else{throw NativeSoloRecordError.invalid}
        let old=try academyProgress(),bit=1<<completion.lesson
        guard isCurrent()else{throw NativeSoloRecordError.stale}
        guard old.mask&bit==0 else{return false}
        guard old.revision<UInt64.max else{throw NativeSoloRecordError.exhausted}
        try write(AcademyProgress(revision:old.revision+1,mask:old.mask|bit),academyKey,limit:2048)
        return true
    }
}
#endif
