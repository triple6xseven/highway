import Foundation

enum GarageTuningGroup: String, CaseIterable {
    case tires, powertrain, brakes, chassis
    var title: String {
        switch self {
        case .tires: return "Tires"
        case .powertrain: return "Powertrain"
        case .brakes: return "Brakes"
        case .chassis: return "Suspension & steering"
        }
    }
}

enum GarageTuningScalar: Equatable {
    case offset(TuningOffset), dial(TuningDial)
    var id: String {
        switch self {
        case let .offset(key): return key.rawValue
        case let .dial(key): return key.rawValue
        }
    }
    func value(in selection: TuningSelection) -> Int {
        switch self {
        case let .offset(key):
            let offsets = TuningOffsets.named(selection.preset) ?? selection.custom ?? TuningOffsets.named(.street)!
            switch key {
            case .balance: return offsets.balance
            case .brakeBias: return offsets.brakeBias
            case .diff: return offsets.diff
            case .lock: return offsets.lock
            case .finalDrive: return offsets.finalDrive
            case .stiffness: return offsets.stiffness
            case .damping: return offsets.damping
            }
        case let .dial(key):
            let a = selection.advanced
            switch key {
            case .frontResponse: return a?.frontResponse ?? 0
            case .rearResponse: return a?.rearResponse ?? 0
            case .rackSpeed: return a?.rackSpeed ?? 0
            case .brakePressure: return a?.brakePressure ?? 0
            case .gear1: return a?.gear1 ?? 0
            case .gear2: return a?.gear2 ?? 0
            case .gear3: return a?.gear3 ?? 0
            case .gear4: return a?.gear4 ?? 0
            case .gear5: return a?.gear5 ?? 0
            case .gear6: return a?.gear6 ?? 0
            }
        }
    }

    /// The very same typed selection/calculator used by the session. A held
    /// slider only paints a provisional readout; it does not write or install.
    func proposal(in draft: TuningSelection, vehicleID: Int, value: Int) throws -> GarageTuningPreview {
        guard draft.preset != .zxcRaw else { throw GarageTuningControlError.parked }
        // No-op preserves preset identity, custom slot, and reversible Reset.
        let selection: TuningSelection
        if self.value(in: draft) == value { selection = draft }
        else {
            switch self {
            case let .offset(key): selection = try draft.settingCustom(key,value,vehicleID:vehicleID)
            case let .dial(key): selection = try draft.settingDial(key,value,vehicleID:vehicleID)
            }
        }
        return try .init(selection: selection, calculated: NativeTuning.setup(vehicleID: vehicleID, tuning: selection))
    }

    func readout(selection: TuningSelection, setup: TuningSetup) -> String {
        func fixed(_ n: Double, _ digits: Int) -> String {
            String(format: "%.*f", locale: Locale(identifier:"en_US_POSIX"), digits, n)
        }
        func round(_ n: Double) -> Int { Int(floor(n+0.5)) }
        func percent(_ n: Double) -> String { "\(round(n*100))%" }
        switch self {
        case let .offset(key):
            switch key {
            case .balance: return setup.balance == 0 ? "Neutral" : percent(abs(setup.balance)) + (setup.balance > 0 ? " front" : " rear")
            case .brakeBias: return percent(setup.brakeBias)
            case .diff: return percent(setup.diff)
            case .lock: return "\(round(setup.lock*180/Double.pi))°"
            case .finalDrive: return fixed(setup.finalDrive,2)+":1"
            case .stiffness: return fixed(setup.stiffness,1)+" rad/s"
            case .damping: return percent(setup.damping)
            }
        case let .dial(key):
            let v = value(in: selection), delta = (v > 0 ? "+" : "") + "\(v)%"
            switch key {
            case .frontResponse,.rearResponse: return delta+" from factory"
            case .rackSpeed: return fixed(setup.steeringRate,2)+" rad/s ("+delta+")"
            case .brakePressure: return fixed(setup.brakeGain ?? 1,2)+"× ("+delta+")"
            case .gear1,.gear2,.gear3,.gear4,.gear5,.gear6:
                let index = Int(key.rawValue.suffix(1))! - 1
                return fixed(setup.gears[index],2)+":1 ("+delta+")"
            }
        }
    }
}

struct GarageTuningScalarSpec {
    let key: GarageTuningScalar
    let group: GarageTuningGroup
    let title,help: String
    let limit: Int
    var range: ClosedRange<Int> { -limit...limit }
    func proposal(in draft: TuningSelection, vehicleID: Int, value: Int) throws -> GarageTuningPreview {
        guard range.contains(value) else { throw GarageTuningControlError.outOfRange }
        return try key.proposal(in: draft, vehicleID: vehicleID, value: value)
    }
}

enum GarageTuningControlError: Error, Equatable { case outOfRange, parked }
struct GarageTuningPreview: Equatable {
    let selection: TuningSelection
    let calculated: TuningSetup
}
enum GarageTuningReadout {
    static func part(_ slot: TuningPartSlot, in tune: TuningSelection) -> TuningPartStage {
        let p = tune.parts
        switch slot {
        case .engine: return p?.engine ?? .factory
        case .gearbox: return p?.gearbox ?? .factory
        case .brakes: return p?.brakes ?? .factory
        case .suspension: return p?.suspension ?? .factory
        case .weight: return p?.weight ?? .factory
        }
    }
    static func compound(in tune: TuningSelection) -> TuningCompound { tune.parts?.compound ?? .street }
    static func summary(_ setup: TuningSetup, stock: TuningSetup) -> String {
        func metric(_ n: Double, _ base: Double, _ unit: String) -> String {
            let value = Int(floor(n+0.5)), delta = Int(floor(n-base+0.5))
            return "\(value) \(unit)" + (delta == 0 ? " (Stock)" : " ("+(delta>0 ? "+" : "")+"\(delta))")
        }
        return [metric(Double(setup.hp),Double(stock.hp),"hp"), metric(setup.torque,stock.torque,"N·m"),
                metric(setup.mass,stock.mass,"kg")].joined(separator: "  ·  ")
    }
}
