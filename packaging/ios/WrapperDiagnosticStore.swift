// Foundation-only bounded diagnostics model. No free-text payloads, URL,
// peer, user, save, installation or device identifiers are accepted.
import Foundation
import CoreFoundation

struct HighwayDiagnosticRevision: Codable, Equatable {
    let game: String
    let wrapper: String

    static func valid(_ value: String) -> Bool {
        value.utf8.count == 40 && value.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) }
    }

    var valid: Bool { Self.valid(game) && Self.valid(wrapper) }
}

enum HighwayDiagnosticEventKind: String, Codable {
    case launch, active, inactive, foreground, background, memoryWarning, thermal
    case navigationPolicy, navigationStart, navigationFinish, navigationFailed, provisionalFailed, webProcessTerminated
    case nativeTimerGap, webEvalWaiting, webEvalSlow, webEvalFailed, webSample, exportOpened
}

enum HighwayDiagnosticErrorCategory: String, Codable {
    case network, webKit, cancelled, other
}

enum HighwayDiagnosticWebStatus: String, Codable {
    case ready, hidden, starting, reportError, wrongOrigin
}

enum HighwayDiagnosticPhase: String, Codable {
    case menu, drive, split, garage, pause, settings, events, room, academy, touge, results, passResult, lessonResult, other
}

// Values are scaled integers (ms × 100 and FPS × 100), never untrusted
// strings. Unknown/nonfinite/out-of-range values are omitted, not clamped.
struct HighwayDiagnosticWebSample: Codable, Equatable {
    var status: HighwayDiagnosticWebStatus
    var phase: HighwayDiagnosticPhase?
    var lost: Bool?
    var timings: Int?
    var fps100: Int?
    var callbacks100: Int?
    var frameP50: Int?
    var frameP95: Int?
    var frameP99: Int?
    var frameMax: Int?
    var simP95: Int?
    var submitP95: Int?
    var gpuP95: Int?
    var draws: Int?
    var triangles: Int?
    var width: Int?
    var height: Int?
    var loadLevel: Int?
    var targetFPS: Int?
    var reportCost: Int?

    static func integer(_ value: Any?, _ maximum: Int) -> Int? {
        guard let n = value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else { return nil }
        let d = n.doubleValue
        guard d.isFinite, d >= 0, d <= Double(maximum), d.rounded(.towardZero) == d else { return nil }
        return Int(d)
    }

    static func boolean(_ value: Any?) -> Bool? {
        guard let n = value as? NSNumber, CFGetTypeID(n) == CFBooleanGetTypeID() else { return nil }
        return n.boolValue
    }

    init?(_ value: Any?) {
        guard let d = value as? [String: Any], d.count <= 20,
              let raw = d["status"] as? String, let s = HighwayDiagnosticWebStatus(rawValue: raw) else { return nil }
        status = s
        guard s == .ready else { return }
        phase = (d["phase"] as? String).flatMap(HighwayDiagnosticPhase.init(rawValue:)) ?? .other
        lost = Self.boolean(d["lost"])
        timings = Self.integer(d["timings"], 180)
        // Keep only driving statistics: the game's report can retain its
        // previous ride's distribution when the menu/pause is displayed.
        if phase == .drive || phase == .split, let timings = timings, timings > 0 {
            fps100 = Self.integer(d["fps100"], 100_000)
            callbacks100 = Self.integer(d["callbacks100"], 100_000)
            frameP50 = Self.integer(d["frameP50"], 6_000_000)
            frameP95 = Self.integer(d["frameP95"], 6_000_000)
            frameP99 = Self.integer(d["frameP99"], 6_000_000)
            frameMax = Self.integer(d["frameMax"], 6_000_000)
            simP95 = Self.integer(d["simP95"], 6_000_000)
            submitP95 = Self.integer(d["submitP95"], 6_000_000)
            gpuP95 = Self.integer(d["gpuP95"], 6_000_000)
        } else { timings = nil }
        draws = Self.integer(d["draws"], 1_000_000)
        triangles = Self.integer(d["triangles"], 100_000_000)
        width = Self.integer(d["width"], 16_384)
        height = Self.integer(d["height"], 16_384)
        loadLevel = Self.integer(d["loadLevel"], 100)
        targetFPS = Self.integer(d["targetFPS"], 1000)
        reportCost = Self.integer(d["reportCost"], 6_000_000)
    }

    var valid: Bool {
        let drive = phase == .drive || phase == .split
        let timingValues = [fps100, callbacks100, frameP50, frameP95, frameP99, frameMax, simP95, submitP95, gpuP95]
        if status != .ready {
            return phase == nil && lost == nil && timings == nil && timingValues.allSatisfy { $0 == nil } &&
                [draws, triangles, width, height, loadLevel, targetFPS, reportCost].allSatisfy { $0 == nil }
        }
        if phase == nil { return false }
        if !drive || timings == nil {
            if timings != nil || timingValues.contains(where: { $0 != nil }) { return false }
        } else if let timings = timings, !(1...180).contains(timings) { return false }
        func within(_ value: Int?, _ maximum: Int) -> Bool {
            value.map { (0...maximum).contains($0) } ?? true
        }
        return within(fps100,100_000) && within(callbacks100,100_000) &&
            [frameP50,frameP95,frameP99,frameMax,simP95,submitP95,gpuP95,reportCost].allSatisfy { within($0,6_000_000) } &&
            within(draws,1_000_000) && within(triangles,100_000_000) && within(width,16_384) && within(height,16_384) &&
            within(loadLevel,100) && within(targetFPS,1000)
    }
}

struct HighwayDiagnosticEvent: Codable {
    let ms: Int
    let kind: HighwayDiagnosticEventKind
    var value: Int? = nil
    var error: HighwayDiagnosticErrorCategory? = nil
    var web: HighwayDiagnosticWebSample? = nil

    var valid: Bool {
        guard (0...2_147_483_647).contains(ms) else { return false }
        switch kind {
        case .webSample: return value == nil && error == nil && web?.valid == true
        case .thermal: return error == nil && web == nil && value.map { (0...4).contains($0) } == true
        case .navigationFailed, .provisionalFailed, .webEvalFailed:
            guard let error = error, web == nil else { return false }
            if error == .other { return value == nil }
            return value.map { (-10_000...10_000).contains($0) } == true
        case .nativeTimerGap, .webEvalWaiting, .webEvalSlow:
            return web == nil && error == nil && value.map { (0...2_147_483_647).contains($0) } == true
        default: return value == nil && error == nil && web == nil
        }
    }
}

struct HighwayDiagnosticSession: Codable {
    static let eventLimit = 256
    let revision: HighwayDiagnosticRevision
    var events: [HighwayDiagnosticEvent] = []
    var dropped = 0

    mutating func append(_ event: HighwayDiagnosticEvent) {
        // Runtime events are constructed only by the controller. Preserve the
        // latest bounded history; a cumulative count makes truncation explicit.
        if events.count == Self.eventLimit {
            events.removeFirst()
            if dropped < Int.max { dropped += 1 }
        }
        events.append(event)
    }

    var valid: Bool {
        revision.valid && events.count <= Self.eventLimit && dropped >= 0 && events.allSatisfy(\.valid) &&
        zip(events, events.dropFirst()).allSatisfy { $0.ms <= $1.ms }
    }
}

struct HighwayDiagnosticJournal: Codable {
    static let byteLimit = 256 * 1024
    let schema: Int
    var current: HighwayDiagnosticSession
    var previous: HighwayDiagnosticSession?

    init(revision: HighwayDiagnosticRevision, previous: Data?) {
        schema = 1
        current = HighwayDiagnosticSession(revision: revision)
        if let previous = previous, previous.count <= Self.byteLimit,
           let journal = try? JSONDecoder().decode(Self.self, from: previous), journal.valid {
            // Exactly one prior process survives an app restart/crash. A new
            // run never conflates sample timing with an old process.
            self.previous = journal.current
        }
    }

    var valid: Bool { schema == 1 && current.valid && (previous?.valid ?? true) }

    func encoded() -> Data? {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]
        guard let bytes = try? encoder.encode(self), bytes.count <= Self.byteLimit else { return nil }
        return bytes
    }
}

// A single main-actor-owned admission lane for all wrapper WebKit probes.
// Tokens distinguish a retired content process from a successor, even if an
// old asynchronous completion arrives after WebKit has already recovered.
struct HighwayDiagnosticEvaluationLane {
    enum Owner { case production, smoke }
    struct Token: Equatable {
        fileprivate let serial: UInt64
        let owner: Owner
    }
    private var next: UInt64 = 0
    private(set) var current: Token?

    mutating func admit(_ owner: Owner) -> Token? {
        guard current == nil else { return nil }
        next &+= 1
        let token = Token(serial: next, owner: owner)
        current = token
        return token
    }

    mutating func finish(_ token: Token) -> Bool {
        guard current == token else { return false }
        current = nil
        return true
    }

    mutating func terminatedProcess() { current = nil }
}

// Native URL evidence is categorical. Never serialize a URL, path, host,
// credentials, query, or WebKit's localized error. about:blank is not an
// external document, but only the pre-navigation/recovery blank may wait.
enum HighwayWrapperOrigin: String {
    case missing, blank, local, foreign

    static func classify(_ url: URL?) -> Self {
        guard let url = url else { return .missing }
        if url.absoluteString == "about:blank" { return .blank }
        if url.scheme == "capacitor", url.host == "localhost", url.port == nil,
           url.user == nil, url.password == nil { return .local }
        return .foreign
    }
}

struct HighwayWrapperNavigationWitness {
    enum Phase: String { case waiting, provisional, localFinished, nonlocalFinished, failed, terminated }
    enum Admission: String { case pending, evaluate, wrongOrigin = "wrong-origin", navigationFailed = "navigation-failed" }
    private(set) var phase: Phase = .waiting
    private(set) var target: HighwayWrapperOrigin = .missing
    private var hasLocalFinish = false
    private var recovering = false
    private(set) var localPolicies = 0
    private(set) var foreignPolicies = 0
    private(set) var starts = 0
    private(set) var localFinishes = 0
    private(set) var blankFinishes = 0
    private(set) var failures = 0
    private(set) var terminations = 0
    private(set) var errorCategory: HighwayDiagnosticErrorCategory?
    private(set) var errorCode: Int?

    mutating func observe(_ event: HighwayDiagnosticEventKind, origin: HighwayWrapperOrigin,
                          error: (HighwayDiagnosticErrorCategory, Int?)? = nil) {
        func inc(_ n: Int) -> Int { min(65535,n+1) }
        switch event {
        case .navigationPolicy:
            target = origin
            if origin == .local { localPolicies = inc(localPolicies) }
            if origin == .foreign { foreignPolicies = inc(foreignPolicies) }
        case .navigationStart:
            starts = inc(starts)
            phase = .provisional
            errorCategory = nil; errorCode = nil
        case .navigationFinish:
            if origin == .local {
                localFinishes = inc(localFinishes)
                phase = .localFinished; hasLocalFinish = true; recovering = false
            } else if origin == .foreign || (hasLocalFinish && !recovering) {
                phase = .nonlocalFinished
            } else {
                // A fresh WKWebView or a recovered content process can finish
                // its initial blank before the real local request is issued.
                blankFinishes = inc(blankFinishes)
                phase = .waiting
            }
        case .navigationFailed, .provisionalFailed:
            phase = .failed; failures = inc(failures)
            errorCategory = error?.0 ?? .other; errorCode = error?.1
        case .webProcessTerminated:
            phase = .terminated; terminations = inc(terminations)
            recovering = true; target = .missing
        default: break
        }
    }

    func admission(for origin: HighwayWrapperOrigin) -> Admission {
        if origin == .foreign || phase == .nonlocalFinished { return .wrongOrigin }
        if phase == .failed { return .navigationFailed }
        if phase == .localFinished { return origin == .local ? .evaluate : .wrongOrigin }
        return .pending
    }

    func receipt(origin: HighwayWrapperOrigin, loading: Bool) -> [String: Any] {
        var result: [String: Any] = ["phase":phase.rawValue,"origin":origin.rawValue,"target":target.rawValue,
            "admission":admission(for:origin).rawValue,"loading":loading,"localPolicies":localPolicies,
            "foreignPolicies":foreignPolicies,"starts":starts,"localFinishes":localFinishes,
            "blankFinishes":blankFinishes,"failures":failures,"terminations":terminations]
        if let category = errorCategory { result["errorCategory"] = category.rawValue }
        if let code = errorCode { result["errorCode"] = code }
        return result
    }
}
