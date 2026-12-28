import Foundation

enum RoomTransportFlavor { case party, hotspot }
enum RoomPressure: String, Codable, Equatable {
    case allowed, closed, invalidMetrics, printPressure, movementPressure, controlPressure

    static func evaluate(_ traffic: RoomTraffic, flavor: RoomTransportFlavor, open: Bool,
                         queue: Int, bytes: Int) -> RoomPressure {
        guard open else { return .closed }
        guard queue >= 0, bytes >= 0 else { return .invalidMetrics }
        switch flavor {
        case .party:
            // party.js writable: classify/discard before encoding.
            if traffic == .printSlice && (queue > 0 || bytes > 1536) { return .printPressure }
            if traffic == .motion && (queue > 2 || bytes > 4096) { return .movementPressure }
            return queue > 16 || bytes > 65536 ? .controlPressure : .allowed
        case .hotspot:
            // Peer.send (Hotspot QR) has bytes but no encryption queue count.
            if bytes > 65536 { return .controlPressure }
            return traffic == .motion && bytes > 4096 ? .movementPressure : .allowed
        }
    }
}

// Pure local lease, never serialised onto the network. The owner is fixed
// for one mailbox, a disconnected or reused seat gets a new generation.
struct RoomLease: Equatable, Hashable {
    fileprivate let owner: UUID
    let generation: UInt64
    func isNewer(than other: RoomLease) -> Bool { owner == other.owner && generation > other.generation }
}
struct RoomWriteTicket: Equatable, Hashable {
    let lease: RoomLease
    let index: UInt64
}
struct RoomQueuedWrite {
    let ticket: RoomWriteTicket
    let raw: String
}
enum RoomOffer: Equatable {
    case admitted(RoomWriteTicket) // local FIFO only, not a network ack
    case pressure(RoomPressure)
    case stale, invalid, exhausted
}
enum RoomWriteOutcome { case written, failed }
enum RoomCompletion: Equatable { case localWrite, closed, stale, outOfOrder }

// Inactive bounded FIFO model for a single party/relay channel. One serial
// owner supplies a snapshot of the socket's buffered bytes; our count is
// the number of admitted-but-not-completed raw writes (including in-flight).
// No private retransmission, stale-pose replacement, or priority reordering.
final class RoomOutboundQueue {
    private let owner = UUID()
    private var generation: UInt64 = 0
    private var nextWrite: UInt64 = 0
    private(set) var lease: RoomLease?
    private var pending: [RoomQueuedWrite] = []
    private var writing: RoomWriteTicket?

    var count: Int { pending.count }
    var retainedBytes: Int { pending.reduce(0) { $0 + $1.raw.utf8.count } }

    func attach() -> RoomLease? {
        guard lease == nil, generation < UInt64.max else { return nil }
        generation += 1
        let admitted = RoomLease(owner: owner, generation: generation)
        lease = admitted
        nextWrite = 0
        return admitted
    }

    @discardableResult
    func disconnect(_ token: RoomLease) -> Bool {
        guard token == lease else { return false }
        lease = nil
        pending.removeAll(keepingCapacity: false)
        writing = nil
        return true
    }

    // Reject congested hints before building the raw JSON. A built packet
    // must independently classify to the same traffic class. Preserve the
    // original bytes and ensure a reentrant builder cannot append to a new lease.
    func offer(_ token: RoomLease, traffic: RoomTraffic, socketBytes: Int,
               makeRaw: () -> String?) -> RoomOffer {
        guard token == lease else { return .stale }
        func pressure() -> RoomPressure {
            RoomPressure.evaluate(traffic, flavor: .party, open: token == lease, queue: count, bytes: socketBytes)
        }
        let first = pressure()
        guard first == .allowed else { return .pressure(first) }
        guard let raw = makeRaw() else { return .invalid }
        guard token == lease else { return .stale }
        let after = pressure()
        guard after == .allowed else { return .pressure(after) }
        guard let packet = try? RoomPacket(raw), packet.traffic == traffic else { return .invalid }
        guard nextWrite < UInt64.max else { disconnect(token); return .exhausted }
        nextWrite += 1
        let ticket = RoomWriteTicket(lease: token, index: nextWrite)
        pending.append(RoomQueuedWrite(ticket: ticket, raw: raw))
        // Exact JS pre-write ceiling permits 17 queued packets at most.
        // Each is at most 8192 UTF-16 units (≤24576 UTF-8 bytes).
        return .admitted(ticket)
    }

    func beginWrite(_ token: RoomLease) -> RoomQueuedWrite? {
        guard token == lease, writing == nil, let head = pending.first else { return nil }
        writing = head.ticket
        return head
    }

    func complete(_ ticket: RoomWriteTicket, outcome: RoomWriteOutcome) -> RoomCompletion {
        guard ticket.lease == lease else { return .stale }
        guard ticket == writing, ticket == pending.first?.ticket else { return .outOfOrder }
        switch outcome {
        case .written:
            pending.removeFirst()
            writing = nil
            return .localWrite
        case .failed:
            // As in Bridge.Channel's ordered encryption queue: a failed
            // write cannot be repaired by replaying the old payload/nonce.
            disconnect(ticket.lease)
            return .closed
        }
    }
}
