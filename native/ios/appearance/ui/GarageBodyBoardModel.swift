/// Changing a cosmetic preset never selects a mechanical handling preset.
/// Street, Touring and Rush fit the four original panels and keep whatever
/// wing is installed (including a signature/None); Signature fits all five.
enum GarageBodyBoardPreset: String, CaseIterable {
    case street = "Street", touring = "Touring", rush = "Rush", signature = "Signature"
    func kit(from draft: NativeBodyKitCode) -> NativeBodyKitCode {
        let part: Int
        switch self {
        case .street: part = 1
        case .touring: part = 2
        case .rush: part = 3
        case .signature: return NativeBodyKitCode.stock.signatureKit()
        }
        return [NativeBodySlot.front, .skirts, .arches, .rear].reduce(draft) { $0.fitting(part, at: $1) }
    }
}

/// A hint from an accepted edit, not an orbit owner. A failed operation,
/// redraw, Stock/whole-kit, Apply, Cancel or another swap on the same row
/// never moves the camera. One instance per open garage session.
struct GarageBodyInspection {
    private var lastSlot: NativeBodySlot?
    mutating func accepted(slot: NativeBodySlot?, before: NativeBodyKitCode,
                           after: NativeBodyKitCode) -> Double? {
        guard before != after, let slot, slot != lastSlot,
              let row = ZxcBodyBoardCatalog.rows.first(where: { $0.slot == slot })
        else { return nil }
        lastSlot = slot
        return row.inspectionYaw
    }
}
