import Foundation

enum NativeSoloRecordError: Error, Equatable {
    case route, mode, invalid, stale, archive, damaged, exhausted, closed, unsupported
}

enum NativePassDirection: Int, Codable, CaseIterable { case downhill = 1, uphill = -1 }
enum NativePassMode: String, Codable, CaseIterable { case standalone, city }
enum NativePassDivision: String, Codable, CaseIterable { case standard, adrenaline }
enum NativeSoloHandling: String, Codable, CaseIterable {
    case sport, pro, adrenaline, downhill, noobies, classic, personal
    var passDivision: NativePassDivision? {
        switch self { case .adrenaline: return .adrenaline; case .sport, .pro, .downhill: return .standard; default: return nil }
    }
}
enum NativeSoloWeather: String, Codable, CaseIterable { case clear, rain, cycle, mist, mix }
enum NativePassMetric: String, Codable, CaseIterable { case time, drift }
struct NativePassRoute: Equatable, Codable {
    let index: Int, id: String, name: String, pose: Int, replay: Int, layout: Int
    let previousLayout: Int?
    let shared: Bool
}
struct NativePassBoardKey: Equatable, Hashable, Codable {
    let mode: NativePassMode
    let direction: NativePassDirection
    let index: Int
    let division: NativePassDivision
    let layout: Int

    init(mode: NativePassMode, direction: NativePassDirection, index: Int, division: NativePassDivision, previous: Bool = false) throws {
        guard let route = NativeSoloRecordCatalog.route(index) else { throw NativeSoloRecordError.route }
        if previous && route.previousLayout == nil { throw NativeSoloRecordError.archive }
        self.mode = mode; self.direction = direction; self.index = index; self.division = division
        layout = previous ? route.previousLayout! : route.layout
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        mode = try c.decode(NativePassMode.self, forKey: .mode); direction = try c.decode(NativePassDirection.self, forKey: .direction)
        index = try c.decode(Int.self, forKey: .index); division = try c.decode(NativePassDivision.self, forKey: .division)
        layout = try c.decode(Int.self, forKey: .layout)
        guard let route = NativeSoloRecordCatalog.route(index), route.layout == layout || route.previousLayout == layout else {
            throw NativeSoloRecordError.route
        }
    }
    var previous: Bool { NativeSoloRecordCatalog.route(index)?.layout != layout }
    var table: String {
        if mode == .city { return direction == .uphill ? "ridgeUp2" : "ridgeDown2" }
        return direction == .uphill ? "ascent2" : "descent2"
    }
    var wireStorageKey: String {
        "highway." + table + (layout > 1 ? ".layout\(layout)" : "") + "/all/\(division.rawValue)/\(index)"
    }
}

enum NativeSoloIdentity {
    // Match the source ECMAScript whitespace set (not Swift Unicode whitespace).
    static func trim(_ string: String) -> String {
        func space(_ n: UInt32) -> Bool {
            n == 9 || n == 10 || n == 11 || n == 12 || n == 13 || n == 32 || n == 0xa0 || n == 0x1680 ||
            (0x2000...0x200a).contains(n) || n == 0x2028 || n == 0x2029 || n == 0x202f || n == 0x205f || n == 0x3000 || n == 0xfeff
        }
        let scalars = Array(string.unicodeScalars)
        var a = 0, b = scalars.count
        while a < b && space(scalars[a].value) { a += 1 }
        while b > a && space(scalars[b-1].value) { b -= 1 }
        return String(String.UnicodeScalarView(scalars[a..<b]))
    }
    private static func clipped(_ s: String) -> String { String(String.UnicodeScalarView(s.unicodeScalars.prefix(14))) }
    static func validSourceFinishName(_ raw:String)->String? {
        guard raw.utf16.count<=32 else{return nil}
        let clean=raw.precomposedStringWithCanonicalMapping.unicodeScalars.filter {
            $0.properties.generalCategory != .control && $0.properties.generalCategory != .format
        }
        let result=trim(String(String.UnicodeScalarView(clean)))
        return !result.isEmpty && result.unicodeScalars.count<=14 ? result : nil
    }
    static func passName(_ raw: String) -> String {
        let clean = raw.precomposedStringWithCanonicalMapping.unicodeScalars.filter {
            $0.properties.generalCategory != .control && $0.properties.generalCategory != .format
        }
        let result = trim(clipped(trim(String(String.UnicodeScalarView(clean)))))
        return result.isEmpty ? "Driver" : result
    }
    static func cityName(_ raw: String) -> String? {
        guard raw.utf16.count <= 32 else { return nil }
        let clean = raw.unicodeScalars.filter { a in
            let n = a.value
            return !(n <= 31 || (0x7f...0x9f).contains(n) || (0x202a...0x202e).contains(n) || (0x2066...0x2069).contains(n))
        }
        let result = clipped(trim(String(String.UnicodeScalarView(clean))))
        return result.isEmpty ? nil : result
    }
    static func identity(_ s: String) -> Data {
        guard let name = cityName(s) else { return Data() }
        return Data(defaultLowercase(name.precomposedStringWithCanonicalMapping).utf8)
    }
    // Unicode default lower-case contextual sigma rule from ECMAScript.
    private static func defaultLowercase(_ s: String) -> String {
        let a = Array(s.unicodeScalars)
        var out = ""
        for (i,c) in a.enumerated() {
            if c.value != 0x03a3 { out += String(c).lowercased(); continue }
            let before = a[..<i].reversed().first(where:{ !$0.properties.isCaseIgnorable })?.properties.isCased ?? false
            let after = a[(i+1)...].first(where:{ !$0.properties.isCaseIgnorable })?.properties.isCased ?? false
            out += before && !after ? "ς" : "σ"
        }
        return out
    }
}
struct NativePassFinish: Codable, Equatable {
    let name: String, time: Int, drift: Int, car: String
    let handling: NativeSoloHandling
    func value(_ metric: NativePassMetric) -> Int { metric == .time ? time : drift }
    func validate(_ division: NativePassDivision) throws {
        guard !name.isEmpty, name.utf16.count <= 32, name.unicodeScalars.count <= 14,
              name.utf8.elementsEqual(NativeSoloIdentity.passName(name).utf8),
              (14_500...1_800_000).contains(time), (0...999_999).contains(drift),
              NativeSoloRecordCatalog.cars.contains(car), handling.passDivision == division else { throw NativeSoloRecordError.invalid }
    }
}
struct NativePassBoard: Codable, Equatable {
    private(set) var time: [NativePassFinish] = []
    private(set) var drift: [NativePassFinish] = []
    func rows(_ metric: NativePassMetric) -> [NativePassFinish] { metric == .time ? time : drift }
    func validate(_ key: NativePassBoardKey) throws {
        for metric in NativePassMetric.allCases {
            let list = rows(metric)
            guard list.count <= 32, Set(list.map{ NativeSoloIdentity.identity($0.name) }).count == list.count else { throw NativeSoloRecordError.damaged }
            for (i,row) in list.enumerated() {
                try row.validate(key.division)
                guard row.value(metric) > 0 else { throw NativeSoloRecordError.damaged }
                if i > 0 && better(row, list[i-1], metric) { throw NativeSoloRecordError.damaged }
            }
        }
    }
    private func better(_ a: NativePassFinish, _ b: NativePassFinish, _ metric: NativePassMetric) -> Bool {
        metric == .time ? a.time < b.time : a.drift > b.drift
    }
    @discardableResult mutating func record(_ run: NativePassFinish, in key: NativePassBoardKey) throws -> [NativePassMetric] {
        guard !key.previous else { throw NativeSoloRecordError.archive }; try run.validate(key.division)
        return insert(run)
    }
    /// In-memory source migration only; old-layout storage remains read-only.
    @discardableResult fileprivate mutating func insert(_ run: NativePassFinish) -> [NativePassMetric] {
        var changed: [NativePassMetric] = []
        for metric in NativePassMetric.allCases where run.value(metric) > 0 {
            var list = rows(metric)
            let id = NativeSoloIdentity.identity(run.name)
            let existing = list.firstIndex(where:{ NativeSoloIdentity.identity($0.name) == id })
            let prior = existing.map{ list[$0] } ?? (list.count >= 32 ? list.last : nil)
            if let prior, !better(run, prior, metric) { continue }
            if let existing { list.remove(at:existing) }
            let rank = list.firstIndex(where:{ better(run,$0,metric) }) ?? list.endIndex
            list.insert(run,at:rank)
            if list.count > 32 { list.removeLast() }
            if metric == .time { time = list } else { drift = list }
            changed.append(metric)
        }
        return changed
    }
    /// Import explicit prior format snapshots. No new layout reinterpretation.
    static func fromLegacyWeather(_ inputs: [NativeSoloWeather: Data], key: NativePassBoardKey) throws -> Self {
        guard inputs.values.allSatisfy({ $0.count <= 32_000 }) else { throw NativeSoloRecordError.invalid }
        var result = Self()
        for weather in NativeSoloWeather.allCases {
            guard let bytes = inputs[weather] else { continue }
            guard let raw=try? JSONSerialization.jsonObject(with:bytes),let obj=raw as? [String:Any] else{continue}
            for metric in NativePassMetric.allCases {
                for item in (obj[metric.rawValue] as? [Any] ?? []).prefix(50) {
                    guard let object=item as? [String:Any],let bytes=try? JSONSerialization.data(withJSONObject:object) else{continue}
                    guard let raw = try? JSONDecoder().decode(NativePassFinish.self,from:bytes),
                          let name=NativeSoloIdentity.validSourceFinishName(raw.name) else { continue }
                    let row=NativePassFinish(name:name,time:raw.time,drift:raw.drift,car:raw.car,handling:raw.handling)
                    guard (try? row.validate(key.division)) != nil,row.value(metric)>0 else{continue}
                    result.insert(row)
                }
            }
        }
        return result
    }
}

enum NativeCityRecordDivision: String, Codable, CaseIterable { case standard, adrenaline, noobies }
enum NativeCityRecordKind: String, Codable, CaseIterable {
    case radar, pulse, slalom, drift, flow, jump
    var lowerIsBetter: Bool { self == .pulse || self == .slalom }
    var range: ClosedRange<Int> {
        switch self {
        case .radar: return 100...5100
        case .pulse: return 2200...45000
        case .slalom: return 2550...120000
        case .drift: return 5...30000
        case .flow: return 85...999999
        case .jump: return 80...9000
        }
    }
}
struct NativeCityAttempt: Codable, Equatable {
    let name: String, value: Int
    let car: String?
}
struct NativeCityRecords: Codable, Equatable {
    private(set) var lists: [String:[NativeCityAttempt]] = [:]
    private(set) var flight = 0

    func rank(_ kind: NativeCityRecordKind) -> [NativeCityAttempt] {
        (lists[kind.rawValue] ?? []).enumerated().sorted {
            if $0.element.value == $1.element.value { return $0.offset < $1.offset }
            return kind.lowerIsBetter ? $0.element.value < $1.element.value : $0.element.value > $1.element.value
        }.map(\.element)
    }
    func validate() throws {
        guard flight == 0 || NativeCityRecordKind.jump.range.contains(flight) else { throw NativeSoloRecordError.damaged }
        for (key, rows) in lists {
            guard let kind = NativeCityRecordKind(rawValue:key), rows.count <= 32,
                  Set(rows.map{ NativeSoloIdentity.identity($0.name) }).count == rows.count else { throw NativeSoloRecordError.damaged }
            for row in rows {
                guard let name = NativeSoloIdentity.cityName(row.name), name.utf8.elementsEqual(row.name.utf8),
                      kind.range.contains(row.value), row.car.map({ NativeSoloRecordCatalog.cars.contains($0) }) ?? true
                else { throw NativeSoloRecordError.damaged }
            }
        }
    }
    /// Source localBook.put: most RECENT attempt by driver, including slower,
    /// unlike the Mountain PB. Caller is the physical local event owner.
    mutating func put(kind: NativeCityRecordKind, name: String, value: Int, vehicleID: Int) throws {
        guard let name = NativeSoloIdentity.cityName(name), kind.range.contains(value),
              NativeSoloRecordCatalog.cars.indices.contains(vehicleID) else { throw NativeSoloRecordError.invalid }
        var rows = lists[kind.rawValue] ?? []
        rows.removeAll{ NativeSoloIdentity.identity($0.name) == NativeSoloIdentity.identity(name) }
        rows.insert(.init(name:name,value:value,car:NativeSoloRecordCatalog.cars[vehicleID]),at:0)
        if rows.count > 32 { rows.removeLast() }
        lists[kind.rawValue] = rows
        if kind == .jump { flight = max(flight,value) }
    }
}
