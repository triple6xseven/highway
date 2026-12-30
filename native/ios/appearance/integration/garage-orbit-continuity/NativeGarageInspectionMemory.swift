/// Transient camera-category history, owned by ONE real City controller.
/// A panel may close and another may open while the scene is paused. Share the
/// same original inspection decision, never persist it with visual/physics saves.
final class NativeGarageInspectionMemory {
    private var inspection = GarageBodyInspection()

    func accepted(slot: NativeBodySlot?, before: NativeBodyKitCode,
                  after: NativeBodyKitCode) -> Double? {
        inspection.accepted(slot: slot, before: before, after: after)
    }
}
