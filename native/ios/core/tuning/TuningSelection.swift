import Foundation

enum NativeTuningError: Error, Equatable {
    case invalidPayload
    case invalidOffsets
    case invalidAdvancedSetting
    case invalidVersion
    case missingCustom
    case wrongVehicleForPreset
    case unknownVehicle
    case unsupportedRuleset
    case invalidRegistry
}

/// The original garage setup identity, not the Sport/Pro handling mode.
enum TuningPreset: String, Codable, CaseIterable {
    case street, drift, grip, highway, custom
    case zxcRaw = "zxc-raw"
}

enum TuningOffset: String, CaseIterable {
    case balance, brakeBias, diff, lock, finalDrive, stiffness, damping
}

struct TuningOffsets: Codable, Equatable {
    let balance, brakeBias, diff, lock, finalDrive, stiffness, damping: Int

    init(balance: Int, brakeBias: Int, diff: Int, lock: Int, finalDrive: Int,
         stiffness: Int, damping: Int) throws {
        guard (-8...8).contains(balance), (-8...8).contains(brakeBias),
              (-25...25).contains(diff), (-8...8).contains(lock),
              (-12...12).contains(finalDrive), (-18...18).contains(stiffness),
              (-14...14).contains(damping) else { throw NativeTuningError.invalidOffsets }
        self.balance = balance; self.brakeBias = brakeBias; self.diff = diff
        self.lock = lock; self.finalDrive = finalDrive; self.stiffness = stiffness; self.damping = damping
    }

    init(from decoder: Decoder) throws {
        let c = try strictContainer(decoder, TuningOffset.allCases.map(\.rawValue))
        try self.init(balance: c.required("balance"), brakeBias: c.required("brakeBias"),
                      diff: c.required("diff"), lock: c.required("lock"),
                      finalDrive: c.required("finalDrive"), stiffness: c.required("stiffness"),
                      damping: c.required("damping"))
    }

    // Fixed source-authored presets. All values are independently checked in
    // tests against validateTuning/getSetup, not a second UI calibration.
    static func named(_ preset: TuningPreset) -> TuningOffsets? {
        switch preset {
        case .street: return try! TuningOffsets(balance: 0, brakeBias: 0, diff: 0, lock: 0, finalDrive: 0, stiffness: 0, damping: 0)
        case .drift: return try! TuningOffsets(balance: 5, brakeBias: 2, diff: 21, lock: 7, finalDrive: 8, stiffness: -4, damping: -5)
        case .grip: return try! TuningOffsets(balance: -1, brakeBias: 1, diff: -12, lock: -2, finalDrive: 3, stiffness: 12, damping: 6)
        case .highway: return try! TuningOffsets(balance: -3, brakeBias: 3, diff: -8, lock: -5, finalDrive: -10, stiffness: -9, damping: 4)
        case .custom, .zxcRaw: return nil
        }
    }

    func setting(_ key: TuningOffset, _ value: Int) throws -> TuningOffsets {
        try .init(balance: key == .balance ? value : balance,
                  brakeBias: key == .brakeBias ? value : brakeBias,
                  diff: key == .diff ? value : diff,
                  lock: key == .lock ? value : lock,
                  finalDrive: key == .finalDrive ? value : finalDrive,
                  stiffness: key == .stiffness ? value : stiffness,
                  damping: key == .damping ? value : damping)
    }
}

enum TuningCompound: String, Codable, CaseIterable {
    case street, sport, grip, drift, drag
}

enum TuningPartStage: Int, Codable, CaseIterable {
    case factory = 0, one, two, three
}

enum TuningPartSlot: String, CaseIterable {
    case engine, gearbox, brakes, suspension, weight
}

struct TuningParts: Codable, Equatable {
    let compound: TuningCompound?
    let engine, gearbox, brakes, suspension, weight: TuningPartStage?

    init(compound: TuningCompound? = nil, engine: TuningPartStage? = nil,
         gearbox: TuningPartStage? = nil, brakes: TuningPartStage? = nil,
         suspension: TuningPartStage? = nil, weight: TuningPartStage? = nil) {
        self.compound = compound == .street ? nil : compound
        self.engine = engine == .factory ? nil : engine
        self.gearbox = gearbox == .factory ? nil : gearbox
        self.brakes = brakes == .factory ? nil : brakes
        self.suspension = suspension == .factory ? nil : suspension
        self.weight = weight == .factory ? nil : weight
    }

    init(from decoder: Decoder) throws {
        let c = try strictContainer(decoder, ["compound"] + TuningPartSlot.allCases.map(\.rawValue))
        self.init(compound: try c.optional("compound"), engine: try c.optional("engine"),
                  gearbox: try c.optional("gearbox"), brakes: try c.optional("brakes"),
                  suspension: try c.optional("suspension"), weight: try c.optional("weight"))
    }

    var isEmpty: Bool { compound == nil && engine == nil && gearbox == nil && brakes == nil && suspension == nil && weight == nil }

    func setting(_ slot: TuningPartSlot, _ stage: TuningPartStage) -> TuningParts {
        .init(compound: compound, engine: slot == .engine ? stage : engine,
              gearbox: slot == .gearbox ? stage : gearbox, brakes: slot == .brakes ? stage : brakes,
              suspension: slot == .suspension ? stage : suspension, weight: slot == .weight ? stage : weight)
    }

    func settingCompound(_ next: TuningCompound) -> TuningParts {
        .init(compound: next, engine: engine, gearbox: gearbox, brakes: brakes, suspension: suspension, weight: weight)
    }
}

enum TuningDial: String, CaseIterable {
    case frontResponse, rearResponse, rackSpeed, brakePressure, gear1, gear2, gear3, gear4, gear5, gear6

    var limit: Int {
        switch self {
        case .frontResponse, .rearResponse: return 15
        case .rackSpeed, .brakePressure: return 20
        default: return 5
        }
    }
}

struct TuningAdvanced: Codable, Equatable {
    let frontResponse, rearResponse, rackSpeed, brakePressure: Int?
    let gear1, gear2, gear3, gear4, gear5, gear6: Int?

    init(frontResponse: Int? = nil, rearResponse: Int? = nil, rackSpeed: Int? = nil,
         brakePressure: Int? = nil, gear1: Int? = nil, gear2: Int? = nil,
         gear3: Int? = nil, gear4: Int? = nil, gear5: Int? = nil, gear6: Int? = nil) throws {
        let values = [frontResponse, rearResponse, rackSpeed, brakePressure, gear1, gear2, gear3, gear4, gear5, gear6]
        for (dial, optional) in zip(TuningDial.allCases, values) {
            if let n = optional, !(-dial.limit...dial.limit).contains(n) {
                throw NativeTuningError.invalidAdvancedSetting
            }
        }
        func nonzero(_ n: Int?) -> Int? { n == 0 ? nil : n }
        self.frontResponse = nonzero(frontResponse); self.rearResponse = nonzero(rearResponse)
        self.rackSpeed = nonzero(rackSpeed); self.brakePressure = nonzero(brakePressure)
        self.gear1 = nonzero(gear1); self.gear2 = nonzero(gear2); self.gear3 = nonzero(gear3)
        self.gear4 = nonzero(gear4); self.gear5 = nonzero(gear5); self.gear6 = nonzero(gear6)
    }

    init(from decoder: Decoder) throws {
        let c = try strictContainer(decoder, TuningDial.allCases.map(\.rawValue))
        try self.init(frontResponse: c.optional("frontResponse"), rearResponse: c.optional("rearResponse"),
                      rackSpeed: c.optional("rackSpeed"), brakePressure: c.optional("brakePressure"),
                      gear1: c.optional("gear1"), gear2: c.optional("gear2"), gear3: c.optional("gear3"),
                      gear4: c.optional("gear4"), gear5: c.optional("gear5"), gear6: c.optional("gear6"))
    }

    var gearOffsets: [Int?] { [gear1, gear2, gear3, gear4, gear5, gear6] }
    var isEmpty: Bool {
        frontResponse == nil && rearResponse == nil && rackSpeed == nil && brakePressure == nil &&
        gearOffsets.allSatisfy { $0 == nil }
    }

    func setting(_ key: TuningDial, _ value: Int) throws -> TuningAdvanced {
        try .init(frontResponse: key == .frontResponse ? value : frontResponse,
                  rearResponse: key == .rearResponse ? value : rearResponse,
                  rackSpeed: key == .rackSpeed ? value : rackSpeed,
                  brakePressure: key == .brakePressure ? value : brakePressure,
                  gear1: key == .gear1 ? value : gear1, gear2: key == .gear2 ? value : gear2,
                  gear3: key == .gear3 ? value : gear3, gear4: key == .gear4 ? value : gear4,
                  gear5: key == .gear5 ? value : gear5, gear6: key == .gear6 ? value : gear6)
    }
}

/// Normalized current tuning choice. Stock/zero sparse fields are omitted.
/// A named preset retains the optional saved custom slot. No arbitrary
/// setup constants can be supplied, and wrong-vehicle Raw never falls back
/// to an apparently successful stock install.
struct TuningSelection: Codable, Equatable {
    let version: Int
    let preset: TuningPreset
    let custom: TuningOffsets?
    let parts: TuningParts?
    let advanced: TuningAdvanced?

    init(version: Int = 2, preset: TuningPreset = .street, custom: TuningOffsets? = nil,
         parts: TuningParts? = nil, advanced: TuningAdvanced? = nil) throws {
        guard version == 1 || version == 2,
              version == 2 || (preset != .zxcRaw && parts == nil && advanced == nil)
        else { throw NativeTuningError.invalidVersion }
        guard preset != .custom || custom != nil else { throw NativeTuningError.missingCustom }
        self.version = version; self.preset = preset; self.custom = custom
        self.parts = parts?.isEmpty == true ? nil : parts
        self.advanced = advanced?.isEmpty == true ? nil : advanced
    }

    init(from decoder: Decoder) throws {
        let c = try strictContainer(decoder, ["version", "preset", "custom", "parts", "advanced"])
        try self.init(version: c.required("version"), preset: c.required("preset"),
                      custom: c.optional("custom"), parts: c.optional("parts"), advanced: c.optional("advanced"))
    }

    static func decode(data: Data, vehicleID: Int) throws -> TuningSelection {
        guard !data.isEmpty, data.count <= 16_384 else { throw NativeTuningError.invalidPayload }
        let result = try JSONDecoder().decode(TuningSelection.self, from: data)
        try result.validateVehicle(vehicleID)
        return result
    }

    func validateVehicle(_ vehicleID: Int) throws {
        guard (0..<33).contains(vehicleID) else { throw NativeTuningError.unknownVehicle }
        if preset == .zxcRaw && vehicleID != 31 { throw NativeTuningError.wrongVehicleForPreset }
    }

    func selecting(_ next: TuningPreset, vehicleID: Int) throws -> TuningSelection {
        try validateVehicle(vehicleID)
        let slot = next == .custom && custom == nil
            ? (TuningOffsets.named(preset) ?? TuningOffsets.named(.street)) : custom
        let result = try TuningSelection(version: next == .zxcRaw ? 2 : version, preset: next,
                                         custom: slot, parts: parts, advanced: advanced)
        try result.validateVehicle(vehicleID)
        return result
    }

    func settingCustom(_ key: TuningOffset, _ value: Int, vehicleID: Int) throws -> TuningSelection {
        try validateVehicle(vehicleID)
        let base = TuningOffsets.named(preset) ?? custom ?? TuningOffsets.named(.street)!
        return try .init(version: version, preset: .custom, custom: base.setting(key, value),
                         parts: parts, advanced: advanced)
    }

    func settingPart(_ key: TuningPartSlot, _ value: TuningPartStage, vehicleID: Int) throws -> TuningSelection {
        try validateVehicle(vehicleID)
        return try .init(version: 2, preset: preset, custom: custom,
                         parts: (parts ?? TuningParts()).setting(key, value), advanced: advanced)
    }

    func settingCompound(_ value: TuningCompound, vehicleID: Int) throws -> TuningSelection {
        try validateVehicle(vehicleID)
        return try .init(version: 2, preset: preset, custom: custom,
                         parts: (parts ?? TuningParts()).settingCompound(value), advanced: advanced)
    }

    func settingDial(_ key: TuningDial, _ value: Int, vehicleID: Int) throws -> TuningSelection {
        try validateVehicle(vehicleID)
        let prior: TuningAdvanced
        if let existing = advanced { prior = existing } else { prior = try TuningAdvanced() }
        return try .init(version: 2, preset: preset, custom: custom, parts: parts, advanced: prior.setting(key, value))
    }
}

/// Decoding JSON with static CodingKeys silently drops unknown keys. The web
/// validation rejects them, including explicit nulls and V1-only extra fields.
private struct TuneKey: CodingKey, Hashable {
    let stringValue: String
    init(_ key: String) { stringValue = key }
    init?(stringValue: String) { self.init(stringValue) }
    var intValue: Int? { nil }
    init?(intValue: Int) { return nil }
}

private func strictContainer(_ d: Decoder, _ keys: [String]) throws -> KeyedDecodingContainer<TuneKey> {
    let c = try d.container(keyedBy: TuneKey.self)
    let allowed = Set(keys)
    guard c.allKeys.allSatisfy({ allowed.contains($0.stringValue) }) else { throw NativeTuningError.invalidPayload }
    return c
}

private extension KeyedDecodingContainer where Key == TuneKey {
    func required<T: Decodable>(_ name: String) throws -> T { try decode(T.self, forKey: TuneKey(name)) }
    func optional<T: Decodable>(_ name: String) throws -> T? {
        let key = TuneKey(name)
        return contains(key) ? try decode(T.self, forKey: key) : nil
    }
}
