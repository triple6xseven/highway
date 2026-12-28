import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif

// Host-only observational trace. No application, native session, or
// production tire source is modified or enabled by this diagnostic.
func tireBits(_ v: Double) -> String {
    let hex = String(v.bitPattern, radix: 16)
    return String(repeating: "0", count: max(0, 16 - hex.count)) + hex
}
struct TireTraceField: Codable, Equatable { let name, bits: String }
struct TireTraceMath: Codable, Equatable { let fn: String; let args: [String]; let result: String }
struct TireTraceMark: Codable, Equatable { let label: String; let fields: [TireTraceField] }
struct TireTraceAxle: Codable, Equatable {
    let front: Bool
    let u, v: String
    var math: [TireTraceMath]
    var marks: [TireTraceMark]
}
func tireFields(_ values: [(String, Double)]) -> [TireTraceField] {
    values.map { .init(name: $0.0, bits: tireBits($0.1)) }
}

enum TireLocalizationMode: String, CaseIterable, Hashable {
    case native, slipOnly, shapeOnly, bothAngles
    var slipPinned: Bool { self == .slipOnly || self == .bothAngles }
    var shapePinned: Bool { self == .shapeOnly || self == .bothAngles }
}

/// The temporary generated copy records the *actual* native call operands
/// and results. Its original-native variant must reproduce the real
/// unmodified PassTires component bit-for-bit before any trace is used.
enum TireLocalizationTrace {
    static var mode: TireLocalizationMode = .native
    static var frame: [TireTraceField] = []
    static var axles: [TireTraceAxle] = []
    static var active: Int?
    static func reset(_ variant: TireLocalizationMode) {
        mode = variant; frame = []; axles = []; active = nil
    }
    static func recordFrame(_ fields: [(String, Double)]) { frame = tireFields(fields) }
    static func begin(front: Bool, u: Double, v: Double) {
        active = axles.count
        axles.append(.init(front: front, u: tireBits(u), v: tireBits(v), math: [], marks: []))
    }
    static func end() { active = nil }
    static func mark(_ label: String, _ fields: [(String, Double)]) {
        if let n = active { axles[n].marks.append(.init(label: label, fields: tireFields(fields))) }
    }
    private static func record(_ fn: String, _ args: [Double], _ result: Double) -> Double {
        if let n = active { axles[n].math.append(.init(fn: fn, args: args.map(tireBits), result: tireBits(result))) }
        return result
    }
    static func squareRoot(_ x: Double) -> Double { record("sqrt", [x], sqrt(x)) }
    static func exponential(_ x: Double) -> Double { record("exp", [x], exp(x)) }
    static func sine(_ x: Double) -> Double { record("sin", [x], sin(x)) }
    static func slipAngle(_ y: Double, _ x: Double) -> Double {
        record("atan2", [y, x], mode.slipPinned ? PinnedV8MacARM64Angles.atan2(y,x) : atan2(y,x))
    }
    static func shapeAngle(_ x: Double) -> Double {
        record("atan", [x], mode.shapePinned ? PinnedV8MacARM64Angles.atan(x) : atan(x))
    }
}

@main
enum TireLocalizationChecks {
    struct Failure: Error, CustomStringConvertible { let description: String; init(_ s: String) { description = s } }
    struct BitDouble: Decodable {
        let v: Double
        init(from decoder: Decoder) throws {
            let raw = try decoder.singleValueContainer().decode(String.self)
            guard raw.count == 16, let bits = UInt64(raw, radix: 16) else { throw Failure("invalid source binary64") }
            v = Double(bitPattern: bits)
            guard v.isFinite else { throw Failure("non-finite source state") }
        }
    }
    struct Input: Decodable {
        let longitudinal, lateral, yawRate, wheelAngle: BitDouble
        let frontLoad, rearLoad, transfer, axleTorque, overrun: BitDouble
        let boost, brake, handbrake, steer, grip: BitDouble
        let airborne: Bool
        var value: PassTireInput {
            .init(longitudinal: longitudinal.v, lateral: lateral.v, yawRate: yawRate.v, wheelAngle: wheelAngle.v,
                  frontLoad: frontLoad.v, rearLoad: rearLoad.v, transfer: transfer.v, axleTorque: axleTorque.v, overrun: overrun.v,
                  boost: boost.v, brake: brake.v, handbrake: handbrake.v, steer: steer.v, grip: grip.v, airborne: airborne)
        }
    }
    struct AxleMemory: Decodable {
        let wheel, flex, slide: BitDouble
        var value: PassAxleMemory { .init(wheel: wheel.v, flex: flex.v, slide: slide.v) }
    }
    struct Memory: Decodable {
        let front, rear: AxleMemory
        var value: PassTireState { .init(front: front.value, rear: rear.value) }
    }
    struct AxleForce: Decodable {
        let fx, fy, limit, slip, longSlip: BitDouble
        var value: PassAxleForces { .init(fx: fx.v, fy: fy.v, limit: limit.v, slip: slip.v, longSlip: longSlip.v) }
    }
    struct Forces: Decodable {
        let front, rear: AxleForce
        let ax, ay, yawMoment: BitDouble
        var value: PassTireForces { .init(front: front.value, rear: rear.value, ax: ax.v, ay: ay.v, yawMoment: yawMoment.v) }
    }
    struct Row: Decodable {
        let commandIndex: Int
        let input: Input
        let initial, expected: Memory
        let frame: [TireTraceField]
        let axles: [TireTraceAxle]
        let forces: Forces
    }
    struct Oracle: Decodable {
        let schemaVersion: Int
        let sourceRevision, vehicleSHA, tireSHA, node, v8, platform, arch: String
        let rows: [Row]
    }
    struct Summary {
        var rows = 0, mismatchingRows = 0, mismatchingFields = 0, strictBreaches = 0
        var differingForceRows = 0, differingForceFields = 0
        var firstOutput: String? = nil
        var firstPhysicalForce: String? = nil
        var firstMath: String? = nil
        var firstStage: String? = nil
    }
    static func report(_ s: String) { FileHandle.standardError.write(Data((s + "\n").utf8)) }
    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws { if !yes() { throw Failure(why) } }
    static func fromBits(_ s: String) throws -> Double {
        guard s.count == 16, let b = UInt64(s, radix: 16) else { throw Failure("invalid source math bits") }
        return Double(bitPattern: b)
    }
    static func output(_ m: PassTireState, _ f: PassTireForces) -> [(String, Double)] {
        func memory(_ name: String, _ s: PassAxleMemory) -> [(String, Double)] {
            [(name+".wheel",s.wheel),(name+".flex",s.flex),(name+".slide",s.slide)]
        }
        func force(_ name: String, _ s: PassAxleForces) -> [(String, Double)] {
            [(name+".slip",s.slip),(name+".fx",s.fx),(name+".fy",s.fy),(name+".limit",s.limit),(name+".longSlip",s.longSlip)]
        }
        return force("front",f.front) + memory("front",m.front) + force("rear",f.rear) + memory("rear",m.rear) +
            [("ax",f.ax),("ay",f.ay),("yawMoment",f.yawMoment)]
    }
    static func differences(_ expected: [(String,Double)], _ actual: [(String,Double)]) -> (Int, Int, String?) {
        var count = 0, strict = 0, first: String?
        for (e,a) in zip(expected,actual) where e.1.bitPattern != a.1.bitPattern {
            count += 1
            // Existing ride numerical tolerance, reported independently; it
            // does NOT define the exact-bit diagnostic or replace any gate.
            let delta = abs(a.1-e.1)
            if !a.1.isFinite || delta > max(1e-7,abs(e.1)*2e-10) { strict += 1 }
            if first == nil { first = "\(e.0) source=\(tireBits(e.1)) native=\(tireBits(a.1)) delta=\(a.1-e.1)" }
        }
        return (count,strict,first)
    }
    static func physicalForce(_ fields: [(String,Double)]) -> [(String,Double)] {
        let names = Set(["front.fx","front.fy","rear.fx","rear.fy","ax","ay","yawMoment"])
        return fields.filter { names.contains($0.0) }
    }
    static func fieldDiff(_ expected: [TireTraceField], _ actual: [TireTraceField]) -> String? {
        if expected.count != actual.count { return "field count \(expected.count)/\(actual.count)" }
        for (e,a) in zip(expected,actual) where e != a { return "\(e.name) source=\(e.bits) native=\(a.name):\(a.bits)" }
        return nil
    }
    static func stageDiff(_ row: Row, _ frame: [TireTraceField], _ axles: [TireTraceAxle]) -> String? {
        if let f = fieldDiff(row.frame, frame) { return "front-frame \(f)" }
        guard row.axles.count == axles.count else { return "axle count" }
        for (e,a) in zip(row.axles,axles) {
            let name = e.front ? "front" : "rear"
            if e.front != a.front || e.u != a.u || e.v != a.v { return "\(name) axle input source=\(e.u)/\(e.v) native=\(a.u)/\(a.v)" }
            guard e.marks.count == a.marks.count else { return "\(name) mark count" }
            for (em,am) in zip(e.marks,a.marks) {
                if em.label != am.label { return "\(name) mark shape" }
                if let f = fieldDiff(em.fields,am.fields) { return "\(name) \(em.label) \(f)" }
            }
        }
        return nil
    }
    static func mathDiff(_ row: Row, _ axles: [TireTraceAxle]) -> String? {
        guard row.axles.count == axles.count else { return "axle count" }
        for (e,a) in zip(row.axles,axles) {
            let name = e.front ? "front" : "rear"
            guard e.math.count == a.math.count else { return "\(name) direct math path source=\(e.math.map{$0.fn}) native=\(a.math.map{$0.fn})" }
            for (em,am) in zip(e.math,a.math) where em != am {
                return "\(name) \(em.fn) sourceArgs=\(em.args) nativeArgs=\(am.args) sourceResult=\(em.result) nativeResult=\(am.result)"
            }
        }
        return nil
    }
    static func evaluate(_ m: TireTraceMath, pinned: Bool) throws -> String {
        let a = try m.args.map(fromBits)
        let x: Double
        switch m.fn {
        case "sqrt": try require(a.count == 1,"sqrt arity"); x = sqrt(a[0])
        case "exp": try require(a.count == 1,"exp arity"); x = exp(a[0])
        case "sin": try require(a.count == 1,"sin arity"); x = sin(a[0])
        case "atan": try require(a.count == 1,"atan arity"); x = pinned ? PinnedV8MacARM64Angles.atan(a[0]) : atan(a[0])
        case "atan2": try require(a.count == 2,"atan2 arity"); x = pinned ? PinnedV8MacARM64Angles.atan2(a[0],a[1]) : atan2(a[0],a[1])
        default: throw Failure("unexpected math \(m.fn)")
        }
        return tireBits(x)
    }
    static func main() {
        do { try run() } catch { report("TIRE LOCALIZATION ERROR: \(error)"); exit(2) }
    }
    static func run() throws {
        try require(CommandLine.arguments.count == 2,"usage: tire-localization source.json")
        let url = URL(fileURLWithPath: CommandLine.arguments[1])
        let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? -1
        try require(size > 0 && size <= 10_000_000,"source byte bound")
        let oracle = try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:url))
        try require(oracle.schemaVersion == 1 && oracle.sourceRevision == "2bb35b1ea71b80acae63d5effbf8e616adc08274" &&
                    oracle.vehicleSHA == "b39b04f1b16bf32611eb33d7bc54b6bdd088c2ce14958a76cfa2e363ab12f0cb" &&
                    oracle.tireSHA == "5720317673f51d50f132ca312ff6f4eef91ab75f4a5cb55a67830ccd39282534" &&
                    oracle.node == "24.24.0" && oracle.v8 == "13.6.233.17-node.66" &&
                    oracle.platform == "darwin" && oracle.arch == "arm64" && oracle.rows.count == 960,
                    "expected exact Mac arm64 original source fixture")
        let mode = try StockPassMode(handling: "pro", ruleset: StockPassMode.supportedRuleset, scope: "standalone-pass", stock: true)
        let unmodified = try PassTires(vehicleID: 1, mode: mode)
        let traced = try TireLocalizationPass(vehicleID: 1, mode: mode)
        var summaries: [TireLocalizationMode: Summary] = [:]
        var totalMath: [String:Int] = [:], pureMathDifferences: [String:Int] = [:], pinnedDifferences: [String:Int] = [:]
        var firstPure: [String:String] = [:]
        let detail = Set([133,134,135,146,152,359])
        for (n,row) in oracle.rows.enumerated() {
            try require(row.commandIndex == n + 3 && row.axles.map{$0.front} == [true,false], "actual command/axle identity")
            let expected = output(row.expected.value,row.forces.value)
            // Evaluate exact actual SOURCE operands independently from native
            // intermediate state. This isolates system function discrepancies.
            for axle in row.axles { for m in axle.math {
                totalMath[m.fn,default:0] += 1
                let native = try evaluate(m,pinned:false), pinned = try evaluate(m,pinned:true)
                let desc = "cmd=\(row.commandIndex) axle=\(axle.front ? "front":"rear") fn=\(m.fn) args=\(m.args) source=\(m.result) Darwin=\(native) pinned=\(pinned)"
                if m.result != native {
                    pureMathDifferences[m.fn,default:0] += 1
                    if firstPure[m.fn] == nil { firstPure[m.fn] = desc; report("FIRST PURE SOURCE MATH DIFFERENCE \(desc)") }
                }
                if m.result != pinned { pinnedDifferences[m.fn,default:0] += 1 }
                if detail.contains(row.commandIndex) { report("SOURCE MATH \(desc)") }
            }}
            // Same original source seed for each variant, no accumulated
            // changes, no concealed mutation or substitution of previous
            // axle memory. Baseline actual source file is built separately.
            var base = row.initial.value
            let real = try unmodified.step(state:&base,input:row.input.value)
            let baseOutput = output(base,real)
            for variant in TireLocalizationMode.allCases {
                var local = row.initial.value
                TireLocalizationTrace.reset(variant)
                let actual = try traced.step(state:&local,input:row.input.value)
                let fields = output(local,actual)
                try require(TireLocalizationTrace.active == nil && TireLocalizationTrace.axles.count == 2,"incomplete native trace")
                if variant == .native {
                    let observed = differences(baseOutput,fields)
                    try require(observed.0 == 0,"observation changed actual native force at \(row.commandIndex): \(observed.2 ?? "unknown")")
                }
                var summary = summaries[variant,default:Summary()]; summary.rows += 1
                let diff = differences(expected,fields)
                summary.mismatchingFields += diff.0; summary.strictBreaches += diff.1
                if diff.0 > 0 { summary.mismatchingRows += 1 }
                let forceDiff = differences(physicalForce(expected),physicalForce(fields))
                summary.differingForceFields += forceDiff.0
                if forceDiff.0 > 0 { summary.differingForceRows += 1 }
                let prefix = "cmd=\(row.commandIndex) variant=\(variant.rawValue)"
                if let first = diff.2,summary.firstOutput == nil {
                    summary.firstOutput = prefix + " " + first; report("FIRST OUTPUT DIFFERENCE \(summary.firstOutput!)")
                }
                if let first = forceDiff.2,summary.firstPhysicalForce == nil {
                    summary.firstPhysicalForce = prefix + " " + first
                    report("FIRST PHYSICAL FORCE DIFFERENCE \(summary.firstPhysicalForce!)")
                }
                let math = mathDiff(row,TireLocalizationTrace.axles)
                if let math,summary.firstMath == nil { summary.firstMath = prefix + " " + math; report("FIRST ACTUAL MATH DIFFERENCE \(summary.firstMath!)") }
                let stage = stageDiff(row,TireLocalizationTrace.frame,TireLocalizationTrace.axles)
                if let stage,summary.firstStage == nil { summary.firstStage = prefix + " " + stage; report("FIRST ACTUAL STAGE DIFFERENCE \(summary.firstStage!)") }
                if detail.contains(row.commandIndex) {
                    report("SOURCE-SEEDED STEP \(prefix) exactBitDifferences=\(diff.0) originalStrictBreaches=\(diff.1) output=\(diff.2 ?? "exact") physicalForce=\(forceDiff.2 ?? "exact") math=\(math ?? "exact") stage=\(stage ?? "exact")")
                    if row.commandIndex == 134 {
                        for (e,a) in zip(physicalForce(expected),physicalForce(fields)) {
                            report("ACTUAL STEP FORCE \(prefix) \(e.0) source=\(tireBits(e.1)) native=\(tireBits(a.1)) delta=\(a.1-e.1)")
                        }
                        for axle in TireLocalizationTrace.axles { for math in axle.math {
                            report("ACTUAL STEP MATH \(prefix) axle=\(axle.front ? "front":"rear") fn=\(math.fn) args=\(math.args) result=\(math.result)")
                        }}
                    }
                }
                summaries[variant] = summary
            }
        }
        for fn in totalMath.keys.sorted() { report("PURE SOURCE MATH \(fn): total=\(totalMath[fn]!) DarwinDiff=\(pureMathDifferences[fn,default:0]) explicitMacAngleDiff=\(pinnedDifferences[fn,default:0]) first=\(firstPure[fn] ?? "exact")") }
        for variant in TireLocalizationMode.allCases {
            guard let s = summaries[variant] else { throw Failure("missing variant") }
            report("LOCALIZATION \(variant.rawValue): rows=\(s.rows) differingRows=\(s.mismatchingRows) differingFields=\(s.mismatchingFields) differingForceRows=\(s.differingForceRows) differingForceFields=\(s.differingForceFields) originalStrictBreaches=\(s.strictBreaches) firstOutput=\(s.firstOutput ?? "exact") firstPhysicalForce=\(s.firstPhysicalForce ?? "exact") firstMath=\(s.firstMath ?? "exact") firstStage=\(s.firstStage ?? "exact")")
        }
        try require(summaries[.native]?.rows == 960 && summaries[.native]?.strictBreaches == 0,"actual source-seeded native component failed existing strict comparison")
        report("DIAGNOSTIC COMPLETE: 960 source-seeded native observations equal actual unmodified tire component; candidate variant effects are NOT cumulative ride parity. Original strict gate unchanged.")
    }
}
