import Foundation

enum NativePassSlide: Int, Codable, Equatable {
    case ready, spin, contact, air, progress, speed, angle, grip, hold, clean
}

/// Actual fixed simulation samples, NOT render frames, network poses or
/// a ghost playback. The owner maps its route progress into metres from the
/// intended start (City ascent: climb−128; descent: 2528−climb).
struct NativeSoloPassTick: Codable {
    let time: Double
    let station: Double
    let vehicleID: Int
    let handling: NativeSoloHandling
    let weather: NativeSoloWeather
    let weatherRevision: Int
    let hits: Int
    let slip, railGap, impact, reverseSpeed, speed: Double
    let reverse, airborne: Bool
    struct Dynamics: Codable {
        let recovering: Bool
        let yawRate, longitudinal, rearLoad, rearSlip: Double
    }
    let dynamics: Dynamics?

    var bounded: Bool {
        guard time.isFinite, (0...1e7).contains(time), station.isFinite, (-100...2500).contains(station),
              NativeSoloRecordCatalog.cars.indices.contains(vehicleID), hits >= 0, weatherRevision >= 0,
              [slip,railGap,impact,reverseSpeed,speed].allSatisfy(\.isFinite) else { return false }
        if let dynamics {
            return [dynamics.yawRate,dynamics.longitudinal,dynamics.rearLoad,dynamics.rearSlip].allSatisfy(\.isFinite)
        }
        return true
    }
}

/// A reducer outcome for the *local* current run. Never a server signature,
/// a proof of honest inputs, or an installation receipt. Only the reducer in
/// this file can construct one. Caller still owns real physics qualification.
struct NativeSoloPassReceipt: Equatable {
    let board: NativePassBoardKey
    let vehicleID: Int
    let handling: NativeSoloHandling
    let weather: NativeSoloWeather
    let time, drift: Int
    let valid: Bool
    fileprivate init(board: NativePassBoardKey, vehicleID: Int, handling: NativeSoloHandling,
                     weather: NativeSoloWeather, time: Int, drift: Int, valid: Bool) {
        self.board = board; self.vehicleID = vehicleID; self.handling = handling; self.weather = weather
        self.time = time; self.drift = drift; self.valid = valid
    }
    func finish(nickname: String) throws -> NativePassFinish {
        guard valid, !board.previous, NativeSoloRecordCatalog.cars.indices.contains(vehicleID) else { throw NativeSoloRecordError.invalid }
        let row = NativePassFinish(name: NativeSoloIdentity.passName(nickname), time: time, drift: drift,
                                   car: NativeSoloRecordCatalog.cars[vehicleID], handling: handling)
        try row.validate(board.division)
        return row
    }
}

/// One approach → finish. A second timed lap/turn at the far line requires
/// a fresh judge owned by that live route session. Never carry the previous
/// finish into a new route or convert a replay to a run. Scope loss, time
/// discontinuity or unsupported practice invalidates rather than guesses.
struct NativeSoloPassJudge {
    static let step = 1.0 / 120
    let board: NativePassBoardKey
    private let eligibleOwner: Bool
    private(set) var closed = false, waiting = true, armed: Bool
    private(set) var elapsed = 0, score = 0
    private(set) var slide = NativePassSlide.ready
    private(set) var multiplier = 1.0
    private(set) var valid = false
    private(set) var high = 0.0
    private var previous, lastTime, slip: Double
    private var hits: Int
    private var who: Int
    private var preset: NativeSoloHandling
    private var weather: NativeSoloWeather
    private var revision: Int
    private var started = 0.0, points = 0.0
    private var side = 0.0, hold = 0.0, lastSide = 0.0, until = 0.0
    private var clean = 0.0, linkAt = 0.0
    private(set) var links = 0

    init(board: NativePassBoardKey, at sample: NativeSoloPassTick, eligibleOwner: Bool, armedByRealStart: Bool) throws {
        guard !board.previous, sample.bounded else { throw NativeSoloRecordError.invalid }
        self.board = board; self.eligibleOwner = eligibleOwner
        armed = armedByRealStart && sample.station <= (board.mode == .city ? 0 : 0.2)
        previous = sample.station; high = max(0,sample.station); lastTime = sample.time
        slip = sample.slip; hits = sample.hits; who = sample.vehicleID
        preset = sample.handling; weather = sample.weather; revision = sample.weatherRevision
    }
    private mutating func resetSlide() {
        side = 0; hold = 0; lastSide = 0; links = 0; until = 0; clean = 0; multiplier = 1
    }
    private mutating func reset(_ s: NativeSoloPassTick, _ station: Double) {
        previous = station; high = max(0,station); score = 0; points = 0; elapsed = 0
        hits = s.hits; slip = s.slip; who = s.vehicleID; preset = s.handling
        weather = s.weather; revision = s.weatherRevision; slide = .ready; resetSlide()
    }
    mutating func invalidate() { valid = false; armed = false; closed = true }
    /// Physical reset may move across lanes, never forward along the route.
    /// Owner must report the actually performed single reset at same station.
    mutating func recover(at sample: NativeSoloPassTick) throws {
        guard !closed, sample.bounded, abs(sample.station-previous) < 0.025,
              abs(sample.time-lastTime) < 0.000001,
              sample.vehicleID == who, sample.handling == preset,
              sample.weather == weather, sample.weatherRevision == revision
        else { invalidate(); throw NativeSoloRecordError.stale }
        slip = sample.slip; hits = sample.hits; resetSlide()
    }
    private func rounded(_ n: Double) -> Int { Int(floor(n + 0.5)) }

    @discardableResult mutating func step(_ s: NativeSoloPassTick) throws -> NativeSoloPassReceipt? {
        guard !closed, s.bounded, abs(s.time-lastTime-Self.step) <= 0.000001 else {
            invalidate(); throw NativeSoloRecordError.stale
        }
        lastTime = s.time
        let station = s.station, length = Double(NativeSoloRecordCatalog.courseLength)
        if board.mode == .city && station <= 0 {
            if !waiting || !armed { reset(s,station); valid = false }
            armed = true; waiting = true; previous = station; return nil
        }
        if station < 0 { valid = false; armed = false; return nil }
        if waiting {
            if board.mode == .city && station >= length { return nil }
            if station <= 0.001 || station <= previous+0.000001 { previous = station; return nil }
            valid = eligibleOwner && s.handling.passDivision == board.division && armed && station < 2 && previous <= 0.21
            started = s.time-Self.step*min(1,station/(station-previous))
            reset(s,valid ? 0 : station)
            waiting = false
        }
        let ds = station-previous
        previous = station
        if abs(ds)>2.1 || s.vehicleID != who || s.handling != preset || weather != s.weather ||
            revision != s.weatherRevision { valid = false }
        let distance = max(0,min(length,station)-high)
        high += distance
        elapsed = max(0,rounded((s.time-started)*1000))
        if elapsed > 1_800_000 { valid = false }
        let angle = abs(s.slip), nextSide = s.slip == 0 ? 0 : (s.slip < 0 ? -1.0 : 1.0), d = s.dynamics
        let stable = abs(s.slip-slip) < 0.08
        slip = s.slip
        let hit = hits != s.hits
        hits = s.hits
        let contact = hit || s.railGap <= 0.01 || s.impact > 0.02
        let reversing = s.reverse || s.reverseSpeed > 0 || ds < -0.02
        let unsettled = !stable || d == nil || d!.recovering || abs(d!.yawRate)>3.6
        let bad = contact || s.airborne || reversing || angle > 1.12 || unsettled
        let advancing = distance > 0.062 && ds <= 2.1
        let speed = s.speed > 10 && (d?.longitudinal ?? 0) > 6
        let grip = (d?.rearLoad ?? 0) > 0 && -nextSide*(d?.rearSlip ?? 0) > 0.067
        let wide = angle >= 1.04, sliding = angle > 0.145 && angle < 1.04
        if until != 0 && (bad || s.time > until) { resetSlide() }
        if !bad && advancing && speed && grip && sliding {
            slide = .hold
            if side != nextSide { side = nextSide; hold = 0 }
            hold += Self.step; until = s.time+1.24
            if hold >= 0.13 {
                slide = .clean
                if lastSide != 0 && lastSide != nextSide && high-linkAt >= 9 {
                    links = min(6,links+1); points += Double(52+18*links)
                }
                if lastSide != nextSide { linkAt = high }
                lastSide = nextSide
                let quality = min(angle,0.7)*max(0.15,1-max(0,angle-0.7)*2.65)
                clean += distance
                multiplier = 1+0.31*Double(links)+0.15*min(6,floor(clean/50))
                let wall = s.railGap > 0.01 && s.railGap < 0.83
                points += distance*(2+16*quality)*multiplier*(0.82+min(0.6,s.speed/82))*(wall ? 1.2 : 1)
                score = min(999_999,Int(floor(points)))
            }
        } else {
            hold = 0
            slide = contact ? .contact : s.airborne ? .air : wide ? .spin :
                    reversing ? .progress : s.speed <= 10 ? .speed : !advancing ? .progress :
                    angle <= 0.145 ? .angle : .grip
        }
        if station < length { return nil }
        elapsed = rounded(1000*(s.time-started-Self.step*max(0,min(1,(station-length)/max(ds,0.00001)))))
        valid = valid && (14_500...1_800_000).contains(elapsed)
        closed = true; armed = false; waiting = true
        return .init(board:board,vehicleID:who,handling:preset,weather:weather,time:elapsed,drift:score,valid:valid)
    }
}
