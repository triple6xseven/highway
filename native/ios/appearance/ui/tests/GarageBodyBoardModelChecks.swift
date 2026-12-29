import Foundation

@main enum GarageBodyBoardModelChecks {
    struct Oracle: Decodable {
        struct Sample: Decodable { let from: Int; let targets: [Int] }
        let samples: [Sample]
    }

    static func main() throws {
        let oracle = try JSONDecoder().decode(Oracle.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
        precondition(oracle.samples.count == 24)
        for sample in oracle.samples {
            let from = try NativeBodyKitCode(validating: sample.from)
            let targets = GarageBodyBoardPreset.allCases.map { $0.kit(from: from).rawValue }
            precondition(targets == sample.targets)
        }
        let rows = ZxcBodyBoardCatalog.rows
        precondition(rows.map(\.slot) == NativeBodySlot.allCases)
        var choices = 0
        for r in rows {
            precondition(Set(r.choices.map(\.id)) == Set(0...r.slot.maximumPart))
            for c in r.choices {
                let restored = NativeBodyKitCode.stock.fitting(c.id, at: r.slot)
                precondition(restored.part(at: r.slot) == c.id)
                choices += 1
            }
        }
        precondition(choices == 28)
        precondition(rows[0].choices.map(\.id) == [0,1,2,3,5,4] && rows[3].choices.map(\.id) == [0,1,2,3,5,4])
        var inspection = GarageBodyInspection()
        var kit = NativeBodyKitCode.stock, swaps = 0
        for row in rows {
            // Merely opening or selecting the already active option does not
            // steal orbit. First accepted edit focuses, second preserves it.
            precondition(inspection.accepted(slot: row.slot, before: kit, after: kit) == nil)
            for part in [1,2] {
                let newKit = kit.fitting(part, at: row.slot)
                let yaw = inspection.accepted(slot: row.slot, before: kit, after: newKit)
                precondition(yaw == (part == 1 ? row.inspectionYaw : nil))
                kit = newKit; swaps += 1
            }
            precondition(inspection.accepted(slot: nil, before: kit, after: .stock) == nil)
        }
        let next = kit.fitting(1, at: .front)
        precondition(inspection.accepted(slot: .front, before: kit, after: next) == rows[0].inspectionYaw)
        print("ZXC_BODY_BOARD_MODEL_PASS stableChoices=\(choices) sourcePresets=\(oracle.samples.count*4) sameRowCameraChecks=\(swaps) wholeKitCamera=0")
    }
}
