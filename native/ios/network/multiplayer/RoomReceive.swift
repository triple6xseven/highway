import Foundation

enum RoomMatchMode: Equatable {
    case road(roam: Bool, arcade: Bool)
    case city(version: String)
    case tandem(version: String, versus: Bool, practice: Bool)
}
struct RoomMatchBinding: Equatable { let id: UInt32; let mode: RoomMatchMode }
struct RoomSeatBinding {
    let host: Bool
    // Exactly one previously admitted sender. A real room owner supplies
    // this seat; a payload may not choose which inbox or lease it updates.
    let remoteSeat: Int
    let match: RoomMatchBinding?
    init?(host: Bool, remoteSeat: Int, match: RoomMatchBinding?) {
        guard (host ? (1...3).contains(remoteSeat) : (0...3).contains(remoteSeat)) else { return nil }
        self.host = host; self.remoteSeat = remoteSeat; self.match = match
    }
}

enum RoomIgnore: String, Equatable {
    case staleLease, malformed, unsupported, wrongMatch, wrongMode, wrongVersion,
         wrongSeat, staleSequence, finished, invalidInput, windowFull, unissuedPong
}
enum MotionHeader: Equatable {
    case road(RoadMotionHeader)
    case city(CityMotionHeader)
}
// A motion header can pass ordering without its actual pose being safe. The
// native world/pose validator is NOT implemented here. Only a later independent
// validator receipt may commit this candidate, rechecking its lease/order.
struct RoomMotionCandidate: Equatable {
    fileprivate let lease: RoomLease
    let header: MotionHeader
    let raw: String // exact packet that the future validator must inspect
}
enum RoomReceiveResult: Equatable {
    case ignored(RoomIgnore)
    case ping(Double)
    case pong(t: Double, clock: Double, rtt: Double)
    case away(AwayWord)
    case tandem(TandemWords)
    case needsPoseValidation(RoomMotionCandidate)
}

// Inactive model of one admitted peer/seat. Only room-level scalar probes,
// away revisions, ordered packed-input reception and motion ORDER are owned.
// Full session permissions, peer timeout, traffic, world geometry, scoring,
// passenger and contact application remain in the existing game.
final class RoomInboundOrder {
    private var latestLease: RoomLease?
    private weak var queueOwner: RoomOutboundQueue?
    private(set) var lease: RoomLease?
    private var binding: RoomSeatBinding?
    private var finished = false
    private var probes: [Double] = [] // source RoomProbes windowSize = 11
    private var lastPong: Double?

    private(set) var awaySequence: Int64 = 0
    private(set) var away = false
    private(set) var sent: Int64 = 0
    private(set) var confirmed: Int64 = 0
    private(set) var received: Int64 = 0
    private(set) var consumed: Int64 = 0
    private(set) var pendingInputs: [UInt32] = []
    private(set) var peerFinal: Int64?

    private(set) var lastCitySequence: Int64 = 0
    private(set) var lastRoadTime: Double = 0
    private(set) var lastRoadWarp: Int64 = 0
    private var roadDone = false

    func attach(_ token: RoomLease, binding seat: RoomSeatBinding, queue: RoomOutboundQueue) -> Bool {
        guard lease == nil, queue.lease == token else { return false }
        if let latest = latestLease, !token.isNewer(than: latest) { return false }
        latestLease = token
        queueOwner = queue
        lease = token
        binding = seat
        finished = false
        probes.removeAll(); lastPong = nil
        awaySequence = 0; away = false
        sent = 0; confirmed = 0; received = 0; consumed = 0
        pendingInputs.removeAll(); peerFinal = nil
        lastCitySequence = 0; lastRoadTime = 0; lastRoadWarp = 0; roadDone = false
        return true
    }

    private func owns(_ token: RoomLease) -> Bool {
        // A queue/transport failure immediately invalidates inbound receipt
        // checks, even before the separate inbox cleanup callback runs.
        token == lease && queueOwner?.lease == token
    }

    @discardableResult
    func disconnect(_ token: RoomLease) -> Bool {
        guard token == lease else { return false }
        lease = nil; binding = nil; queueOwner = nil
        probes.removeAll(keepingCapacity: false); lastPong = nil
        pendingInputs.removeAll(keepingCapacity: false)
        finished = true
        awaySequence = 0; away = false
        sent = 0; received = 0; confirmed = 0; consumed = 0; peerFinal = nil
        lastCitySequence = 0; lastRoadTime = 0; lastRoadWarp = 0; roadDone = false
        // No post-disconnect pending inputs/sequence can affect a new owner.
        return true
    }

    func finishMatch(_ token: RoomLease) {
        if owns(token) { finished = true }
    }

    // Equivalent to issuing the timestamp used by the existing RoomProbes.
    // Association and RTT only; no latency smoothing or host-clock changes.
    @discardableResult
    func issueProbe(_ token: RoomLease, time: Double) -> Bool {
        guard owns(token), time.isFinite else { return false }
        if probes.count == 11 { probes.removeFirst() }
        probes.append(time)
        return true
    }

    func foreground(_ token: RoomLease) {
        if owns(token) { probes.removeAll(); lastPong = nil }
    }

    // Call only after source-side input batch was locally admitted; never
    // infer this watermark from an inbound ack or a network delivery claim.
    @discardableResult
    func noteSentInputs(_ token: RoomLease, count: Int) -> Bool {
        guard owns(token), !finished, let match = binding?.match,
              case .tandem = match.mode, (0...60).contains(count),
              sent-confirmed+Int64(count) <= 360,
              sent <= 9_007_199_254_740_991-Int64(count) else { return false }
        sent += Int64(count)
        return true
    }

    // The future verified tick owner explicitly consumes a prefix. A
    // received batch is not evidence that any physics or score ran.
    @discardableResult
    func consumeInputs(_ token: RoomLease, count: Int) -> Bool {
        guard owns(token), !finished, count >= 0, count <= pendingInputs.count else { return false }
        pendingInputs.removeFirst(count)
        consumed += Int64(count)
        return true
    }

    func read(_ token: RoomLease, packet: RoomPacket, now: Double) -> RoomReceiveResult {
        guard owns(token), let seat = binding else { return .ignored(.staleLease) }
        let message: RoomMessage
        do { message = try packet.typed() }
        catch RoomWireError.unsupportedType { return .ignored(.unsupported) }
        catch { return .ignored(.malformed) }
        // Ping/pong belongs to a connection, not a particular game round.
        switch message {
        case .ping(let t): return .ping(t)
        case .pong(let t, let clock):
            let ms = now - t
            guard now.isFinite, ms >= 0, ms <= 30_000, probes.contains(t),
                  t > (lastPong ?? -.infinity) else { return .ignored(.unissuedPong) }
            lastPong = t
            return .pong(t: t, clock: clock, rtt: ms)
        default: break
        }
        guard !finished else { return .ignored(.finished) }
        guard let match = seat.match else { return .ignored(.wrongMatch) }
        switch message {
        case .away(let word):
            guard word.id == match.id else { return .ignored(.wrongMatch) }
            guard word.via.matches(host: seat.host, transportSeat: seat.remoteSeat) else { return .ignored(.wrongSeat) }
            guard word.seq > awaySequence else { return .ignored(.staleSequence) }
            awaySequence = word.seq; away = word.away
            return .away(word)
        case .tandem(let words):
            guard words.id == match.id else { return .ignored(.wrongMatch) }
            guard case .tandem(let version, let versus, let practice) = match.mode else { return .ignored(.wrongMode) }
            guard words.version == version else { return .ignored(.wrongVersion) }
            guard words.from == received, words.ack >= confirmed, words.ack <= sent,
                  !words.inputs.isEmpty || words.ack != confirmed else { return .ignored(.staleSequence) }
            guard words.inputs.allSatisfy({ TandemWords.valid($0, versusPractice: versus && practice) })
            else { return .ignored(.invalidInput) }
            guard pendingInputs.count + words.inputs.count <= 360,
                  received <= 9_007_199_254_740_991-Int64(words.inputs.count) else { return .ignored(.windowFull) }
            confirmed = words.ack
            pendingInputs.append(contentsOf: words.inputs)
            received += Int64(words.inputs.count)
            if words.end && !words.inputs.isEmpty && !practice { peerFinal = received }
            return .tandem(words)
        case .roadHeader(let header):
            return motionCandidate(token, header: .road(header), raw: packet.raw, seat: seat, match: match)
        case .cityHeader(let header):
            return motionCandidate(token, header: .city(header), raw: packet.raw, seat: seat, match: match)
        case .ping, .pong: return .ignored(.unsupported)
        }
    }

    private func motionCandidate(_ token: RoomLease, header: MotionHeader, raw: String, seat: RoomSeatBinding,
                                 match: RoomMatchBinding) -> RoomReceiveResult {
        if let reason = motionRejection(header, seat: seat, match: match) { return .ignored(reason) }
        return .needsPoseValidation(RoomMotionCandidate(lease: token, header: header, raw: raw))
    }

    private func motionRejection(_ header: MotionHeader, seat: RoomSeatBinding, match: RoomMatchBinding) -> RoomIgnore? {
        switch header {
        case .road(let word):
            guard word.id == match.id else { return .wrongMatch }
            guard case .road(let roam, _) = match.mode else { return .wrongMode }
            // Road accepts equal timestamps (including new-warp poses at
            // that time) but rejects a lower time or older warp in free roam.
            if roadDone || word.time < lastRoadTime || roam && word.warp < lastRoadWarp { return .staleSequence }
        case .city(let word):
            guard word.id == match.id else { return .wrongMatch }
            guard case .city(let version) = match.mode else { return .wrongMode }
            guard word.version == version else { return .wrongVersion }
            guard word.via.matches(host: seat.host, transportSeat: seat.remoteSeat) else { return .wrongSeat }
            // City sequence is strictly increasing, but it does not impose
            // monotone warp at this header stage. Branch geometry is separate.
            if word.seq <= lastCitySequence { return .staleSequence }
        }
        return nil
    }

    // OFFLINE order receipt only. This does not run (or waive) pose validation.
    // A real integration must call after the full authoritative pose/world
    // validator approves the exact packet. Late validation cannot update
    // another lease or overwrite a newer accepted motion header.
    @discardableResult
    func confirmExternallyValidatedMotion(_ candidate: RoomMotionCandidate) -> Bool {
        guard owns(candidate.lease), !finished, let seat = binding, let match = seat.match,
              motionRejection(candidate.header, seat: seat, match: match) == nil else { return false }
        switch candidate.header {
        case .road(let word):
            guard case .road(let roam, let arcade) = match.mode else { return false }
            lastRoadTime = min(arcade ? 1e15 : 1e9, max(0, word.time))
            if roam { lastRoadWarp = word.warp }
            if !roam && word.done { roadDone = true }
        case .city(let word): lastCitySequence = word.seq
        }
        return true
    }
}
