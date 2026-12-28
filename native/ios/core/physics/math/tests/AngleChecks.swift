import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif

/// Standalone native bit gate for the unlinked, pinned V8 angle proposal.
/// This is deliberately separate from cumulative solver parity. A platform
/// transcendental may be more accurate mathematically and still differ from
/// this exact JS implementation. No numerical tolerance is used here.
@main
enum AngleChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        let code: Int32
        init(_ text: String, code: Int32 = 2) { description = text; self.code = code }
    }
    struct Header: Decodable {
        let node, v8, sourceRevision: String
        let rows, commandCount, sourceCalls: Int
        let sites: [String: Int]
    }
    struct Counts {
        var rows = 0, candidateMismatches = 0, platformMismatches = 0, ratioMismatches = 0
    }
    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }
    static func exact(_ value: Double, _ expected: Substring) -> Bool {
        if expected == "nan" { return value.isNaN }
        guard let bits = UInt64(expected, radix: 16) else { return false }
        return value.bitPattern == bits
    }
    // Explicit FileHandle writes survive a failing gate on a CI pipe. In
    // particular, Swift's top-level fatal error discarded the buffered
    // print diagnostics in the first failed native run.
    static func report(_ line: String) {
        FileHandle.standardError.write(Data((line + "\n").utf8))
    }
    static func hex(_ x: Double) -> String {
        let s = String(x.bitPattern, radix: 16)
        return String(repeating: "0", count: max(0, 16 - s.count)) + s
    }
    static func classification(_ x: Double) -> String {
        let sign = x.sign == .minus ? "-" : "+"
        if x.isNaN { return "nan" }
        if x.isInfinite { return sign + "inf" }
        if x == 0 { return sign + "zero" }
        if x.isSubnormal { return sign + "subnormal" }
        return sign + "normal"
    }
    static func gap(_ actual: Double, _ expected: Substring) -> String {
        guard let bits = UInt64(expected, radix: 16) else { return "NaN-class" }
        let target = Double(bitPattern: bits)
        guard actual.isFinite, target.isFinite, actual.sign == target.sign else { return "class/sign" }
        let a = actual.bitPattern
        return String(a >= bits ? a - bits : bits - a)
    }
    static func main() {
        do { try run() }
        catch let failure as Failure {
            report("ANGLE GATE FAILED: \(failure.description)")
            exit(failure.code)
        } catch {
            report("ANGLE GATE ERROR: \(error)")
            exit(2)
        }
    }
    static func run() throws {
        try require(CommandLine.arguments.count == 2, "usage: angle-checks angles.tsv")
        let url = URL(fileURLWithPath: CommandLine.arguments[1])
        let bytes = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? -1
        try require(bytes > 0 && bytes <= 40_000_000, "angle vector byte bound")
        let text = try String(contentsOf: url, encoding: .utf8)
        let lines = text.split(separator: "\n")
        let prefix = "# pinned-v8-angles-v1 "
        guard let first = lines.first, first.hasPrefix(prefix) else { throw Failure("invalid angle vector header") }
        let header = try JSONDecoder().decode(Header.self, from: Data(first.dropFirst(prefix.count).utf8))
        try require(header.node == "24.24.0" && header.v8 == "13.6.233.17-node.66" &&
                    header.sourceRevision == "2bb35b1ea71b80acae63d5effbf8e616adc08274" &&
                    header.rows == 338_234 && header.rows == lines.count - 1 &&
                    header.commandCount == 7_005 && header.sourceCalls == 35_176 && header.sites.count == 13,
                    "angle vector identity/coverage")
        var counters: [String: Counts] = [:], sites: [String: Int] = [:]
        var total = Counts(), witness = false, details: [String] = []
        var firstByGroup: [String: String] = [:], mismatchClasses: [String: Int] = [:]
        var mismatchOperations: [String: Int] = [:]
        for (i,line) in lines.dropFirst().enumerated() {
            let fields = line.split(separator: "\t", omittingEmptySubsequences: false)
            guard fields.count == 5, let aBits = UInt64(fields[2], radix: 16),
                  let bBits = UInt64(fields[3], radix: 16), fields[2].count == 16 && fields[3].count == 16,
                  fields[4] == "nan" || (fields[4].count == 16 && UInt64(fields[4], radix: 16) != nil)
            else { throw Failure("invalid vector \(i)") }
            let op = fields[0], group = String(fields[1]), expected = fields[4]
            let a = Double(bitPattern: aBits), b = Double(bitPattern: bBits)
            let actual: Double, platform: Double, ratio: Double
            if op == "A" {
                try require(bBits == 0, "invalid unary sentinel")
                actual = PinnedV8Angles.atan(a); platform = atan(a); ratio = platform
            } else if op == "B" {
                actual = PinnedV8Angles.atan2(a, b); platform = atan2(a, b); ratio = atan(a / b)
            } else { throw Failure("invalid op \(op)") }
            if group.hasPrefix("source/") { sites[String(group.dropFirst(7)), default: 0] += 1 }
            if group == "command133" && op == "B" {
                try require(aBits == 0x3f6500be016eb68c && bBits == 0x401a45dab1d65c8e &&
                            expected == "3f3994cca08d1e21", "exact command133 witness identity")
                witness = true
                report("command133 actual=\(hex(actual)) platform=\(hex(platform)) ratio=\(hex(ratio)) expected=\(expected)")
            }
            let bad = exact(actual, expected) ? 0 : 1
            let systemBad = exact(platform, expected) ? 0 : 1
            let ratioBad = exact(ratio, expected) ? 0 : 1
            var c = counters[group, default: Counts()]
            c.rows += 1; c.candidateMismatches += bad; c.platformMismatches += systemBad; c.ratioMismatches += ratioBad
            counters[group] = c
            total.rows += 1; total.candidateMismatches += bad; total.platformMismatches += systemBad; total.ratioMismatches += ratioBad
            if bad > 0 {
                let expectedClass = expected == "nan" ? "nan" : classification(Double(bitPattern: UInt64(expected, radix: 16)!))
                let cls = "\(op):\(classification(a))/\(classification(b))->\(expectedClass)/\(classification(actual))"
                mismatchClasses[cls, default: 0] += 1
                mismatchOperations[String(op), default: 0] += 1
                // For an admitted ordinary atan2 branch, these expose the
                // independently rounded division and unary kernel result.
                // They are diagnostics, not alternate accepted answers.
                let unaryArg = op == "A" ? a : abs(a / b)
                let unary = PinnedV8Angles.atan(unaryArg)
                let detail = "row=\(i + 1) op=\(op) group=\(group) a=\(fields[2]) b=\(fields[3]) expected=\(expected) actual=\(hex(actual)) platform=\(hex(platform)) atanRatio=\(hex(ratio)) unaryArg=\(hex(unaryArg)) pinnedUnary=\(hex(unary)) class=\(cls) bitGap=\(gap(actual,expected))"
                if details.count < 16 { details.append(detail) }
                if firstByGroup[group] == nil { firstByGroup[group] = detail; report("FIRST MISMATCH \(detail)") }
            }
        }
        try require(witness && sites == header.sites && sites.values.reduce(0,+) == header.sourceCalls && total.rows == header.rows,
                    "missing exact source sites/witness")
        for key in counters.keys.sorted() {
            let c = counters[key, default: Counts()]
            report("\(key): rows=\(c.rows), candidate=\(c.candidateMismatches), platform=\(c.platformMismatches), atan-ratio=\(c.ratioMismatches)")
        }
        for key in mismatchOperations.keys.sorted() { report("MISMATCH OP \(key): \(mismatchOperations[key]!)") }
        for key in mismatchClasses.keys.sorted() { report("MISMATCH CLASS \(key): \(mismatchClasses[key]!)") }
        for detail in details { report("MISMATCH \(detail)") }
        report("TOTAL rows=\(total.rows) candidate=\(total.candidateMismatches) platform=\(total.platformMismatches) atan-ratio=\(total.ratioMismatches)")
        // Nonzero is still failure. Code 3 distinguishes a completed exact
        // bit mismatch from malformed/absent data and tool errors; only a
        // completed mismatch merits the diagnostic second compiler mode.
        guard total.candidateMismatches == 0 else {
            throw Failure("native pinned angle bit mismatches: \(total.candidateMismatches)", code: 3)
        }
        report("PASS \(total.rows) exact V8 angles; platform differences \(total.platformMismatches), atan-ratio differences \(total.ratioMismatches)")
    }
}
