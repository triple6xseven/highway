import Foundation

/// Local cosmetic slots, in the original wire-code order. No chassis or
/// drivetrain setting is implied by an appearance bit.
enum NativeBodySlot: Int, CaseIterable {
    case front = 0, skirts, arches, rear, wing

    fileprivate var field: Int { [3, 12, 48, 192, 0xf00][rawValue] }
    fileprivate var signatureBit: Int { 0x1000 << rawValue }
    fileprivate var workshopBit: Int { [0x40000, 0, 0, 0x80000, 0][rawValue] }
    var signaturePart: Int { self == .wing ? 5 : 4 }
    var maximumPart: Int { workshopBit != 0 ? 5 : signaturePart }
}

enum NativeBodyAppearanceError: Error, Equatable { case invalidCode, invalidVehicle }

/// The exact current JS body-kit integer, including legacy wings and
/// disjoint signature/workshop flags. Typed decode refuses malformed input;
/// migration callers may explicitly request the original stock fallback.
struct NativeBodyKitCode: Equatable, Hashable, Codable {
    let rawValue: Int
    private init(canonicalRawValue: Int) { rawValue = canonicalRawValue }
    static let stock = Self(canonicalRawValue: 0)

    init(validating raw: Int) throws {
        guard Self.isCanonical(raw) else { throw NativeBodyAppearanceError.invalidCode }
        rawValue = raw
    }

    static func isCanonical(_ raw: Int) -> Bool {
        guard raw >= 0, raw < 0x100000, (raw & 0x20000) == 0 else { return false }
        let legacy = raw & 0xfff
        guard legacy <= 255 || (0x900...0xcff).contains(legacy) else { return false }
        if raw > 0xfff {
            for slot in NativeBodySlot.allCases {
                let signature = raw & slot.signatureBit
                let workshop = raw & slot.workshopBit
                if (signature != 0 && workshop != 0) ||
                    ((signature != 0 || workshop != 0) && (raw & slot.field) != 0) { return false }
            }
        }
        return true
    }

    static func normalized(_ raw: Int) -> Self {
        isCanonical(raw) ? Self(canonicalRawValue: raw) : .stock
    }

    func part(at slot: NativeBodySlot) -> Int {
        if (rawValue & slot.workshopBit) != 0 { return 5 }
        if (rawValue & slot.signatureBit) != 0 { return slot.signaturePart }
        return slot == .wing ? (rawValue >> 8) & 7 : (rawValue >> (slot.rawValue * 2)) & 3
    }

    func fitting(_ part: Int, at slot: NativeBodySlot) -> Self {
        // This is the original no-op contract for an out-of-range choice.
        guard (0...slot.maximumPart).contains(part) else { return self }
        let rest = rawValue & ~(slot.field | slot.signatureBit | slot.workshopBit)
        let next: Int
        if slot.workshopBit != 0 && part == 5 { next = rest | slot.workshopBit }
        else if part == slot.signaturePart { next = rest | slot.signatureBit }
        else if slot == .wing { next = rest | (part != 0 ? 0x800 | (part << 8) : 0) }
        else { next = rest | (part << (slot.rawValue * 2)) }
        // Every admissible transition is canonical; guard the invariant at
        // the boundary instead of exposing an unchecked raw initializer.
        return Self.normalized(next)
    }

    func signatureKit() -> Self {
        NativeBodySlot.allCases.reduce(self) { kit, slot in kit.fitting(slot.signaturePart, at: slot) }
    }

    // Explicit raw-input adapters for legacy/import callers, not renderer API.
    static func partAt(raw: Int, slot: Int) -> Int {
        guard let slot = NativeBodySlot(rawValue: slot) else { return 0 }
        return normalized(raw).part(at: slot)
    }
    static func fitPart(raw: Int, slot: Int, part: Int) -> Self {
        let kit = normalized(raw)
        guard let slot = NativeBodySlot(rawValue: slot) else { return kit }
        return kit.fitting(part, at: slot)
    }

    init(from decoder: Decoder) throws {
        let value = try decoder.singleValueContainer().decode(Int.self)
        try self.init(validating: value)
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        try c.encode(rawValue)
    }
}

/// Per-car cosmetic state. A spare is local garage undo state only; it is
/// NOT the equipped kit exposed to rendering, physics, ghosts or networks.
struct NativeBodyKitState: Equatable {
    private(set) var equipped: NativeBodyKitCode
    private(set) var spare: NativeBodyKitCode

    init(equipped: NativeBodyKitCode = .stock, spare: NativeBodyKitCode = .stock) {
        self.equipped = equipped; self.spare = spare
    }

    @discardableResult
    mutating func toggleStock() -> Bool {
        guard equipped != .stock || spare != .stock else { return false }
        let previous = equipped
        equipped = previous != .stock ? .stock : spare
        spare = previous
        return true
    }

    @discardableResult
    mutating func equip(_ next: NativeBodyKitCode) -> Bool {
        // Selecting an already equipped Stock part must not consume undo.
        guard next != equipped else { return false }
        spare = .stock
        equipped = next
        return true
    }

    var isStock: Bool { equipped == .stock && spare == .stock }
}

/// Sparse, value-owned local selection for the 33 source-authored car IDs.
/// No implicit disk access, no mutation of the original web preference
/// document, and no authority to alter the mechanical tuning registry.
struct NativeBodyGarage: Equatable {
    static let vehicleCount = 33
    private var states: [Int: NativeBodyKitState] = [:]

    init() {}
    init(states: [Int: NativeBodyKitState]) throws {
        guard states.keys.allSatisfy(Self.validVehicle) else { throw NativeBodyAppearanceError.invalidVehicle }
        self.states = states.filter { !$0.value.isStock }
    }
    static func validVehicle(_ id: Int) -> Bool { (0..<vehicleCount).contains(id) }
    func state(for id: Int) throws -> NativeBodyKitState {
        guard Self.validVehicle(id) else { throw NativeBodyAppearanceError.invalidVehicle }
        return states[id] ?? .init()
    }
    /// A single equipped value for downstream consumers; no spare leaks here.
    func equippedKit(for id: Int) throws -> NativeBodyKitCode { try state(for: id).equipped }
    /// Explicit local-save adapter view only. It is not a network payload.
    var localStates: [Int: NativeBodyKitState] { states }

    @discardableResult
    mutating func toggleStock(for id: Int) throws -> Bool {
        var next = try state(for: id)
        guard next.toggleStock() else { return false }
        write(next, for: id)
        return true
    }
    @discardableResult
    mutating func equip(_ kit: NativeBodyKitCode, for id: Int) throws -> Bool {
        var next = try state(for: id)
        guard next.equip(kit) else { return false }
        write(next, for: id)
        return true
    }
    @discardableResult
    mutating func fit(_ part: Int, at slot: NativeBodySlot, for id: Int) throws -> Bool {
        let current = try equippedKit(for: id)
        return try equip(current.fitting(part, at: slot), for: id)
    }
    private mutating func write(_ state: NativeBodyKitState, for id: Int) {
        if state.isStock { states.removeValue(forKey: id) }
        else { states[id] = state }
    }
}
