import Foundation

/// Standalone native bit gate for the unlinked, pinned V8 angle proposal.
/// This is deliberately separate from cumulative solver parity. A platform
/// transcendental may be more accurate mathematically and still differ from
/// this exact JS implementation. No numerical tolerance is used here.
@main
enum AngleChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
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
    static func main() throws {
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
                print("command133 actual=\(String(actual.bitPattern, radix:16)) platform=\(String(platform.bitPattern, radix:16)) expected=\(expected)")
            }
            let bad = exact(actual, expected) ? 0 : 1
            let systemBad = exact(platform, expected) ? 0 : 1
            let ratioBad = exact(ratio, expected) ? 0 : 1
            var c = counters[group, default: Counts()]
            c.rows += 1; c.candidateMismatches += bad; c.platformMismatches += systemBad; c.ratioMismatches += ratioBad
            counters[group] = c
            total.rows += 1; total.candidateMismatches += bad; total.platformMismatches += systemBad; total.ratioMismatches += ratioBad
            if bad > 0 && details.count < 8 {
                details.append("\(op) \(group) a=\(fields[2]) b=\(fields[3]) expected=\(expected) actual=\(String(actual.bitPattern, radix: 16))")
            }
        }
        try require(witness && sites == header.sites && sites.values.reduce(0,+) == header.sourceCalls && total.rows == header.rows,
                    "missing exact source sites/witness")
        for key in counters.keys.sorted() {
            let c = counters[key, default: Counts()]
            print("\(key): rows=\(c.rows), candidate=\(c.candidateMismatches), platform=\(c.platformMismatches), atan-ratio=\(c.ratioMismatches)")
        }
        for detail in details { print("MISMATCH \(detail)") }
        try require(total.candidateMismatches == 0, "native pinned angle bit mismatches: \(total.candidateMismatches)")
        print("PASS \(total.rows) exact V8 angles; platform differences \(total.platformMismatches), atan-ratio differences \(total.ratioMismatches)")
    }
}
