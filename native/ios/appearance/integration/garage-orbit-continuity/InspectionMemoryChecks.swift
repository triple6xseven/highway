import Foundation

@main struct InspectionMemoryChecks {
    static func main() {
        var checks = 0
        func check(_ condition: @autoclosure () -> Bool) {
            precondition(condition()); checks += 1
        }
        let rows = ZxcBodyBoardCatalog.rows
        precondition(rows.count == 5)
        for start in rows {
            for next in rows {
                // Reopen Body in the same City after Finish; the reference
                // stays with the scene, not either editor or a save file.
                let city = NativeGarageInspectionMemory()
                let body = city
                let stock = NativeBodyKitCode.stock
                let first = stock.fitting(1, at: start.slot)
                check(body.accepted(slot: start.slot, before: stock, after: first) == start.inspectionYaw)
                var draft = first
                let reopened = city
                for _ in 0..<32 {
                    check(reopened.accepted(slot: start.slot, before: draft, after: draft) == nil)
                    let changed = draft.fitting(draft.part(at: start.slot) == 1 ? 2 : 1, at: start.slot)
                    check(reopened.accepted(slot: start.slot, before: draft, after: changed) == nil)
                    // Whole kit, not a row: must not change the last row.
                    check(reopened.accepted(slot: nil, before: changed, after: stock) == nil)
                    draft = changed
                }
                let selected = draft.fitting(draft.part(at: next.slot) == 1 ? 2 : 1, at: next.slot)
                check(reopened.accepted(slot: next.slot, before: draft, after: selected) == (next.slot == start.slot ? nil : next.inspectionYaw))
                // Reenter the previous actual category only if it differs.
                let back = selected.fitting(selected.part(at: start.slot) == 1 ? 2 : 1, at: start.slot)
                check(reopened.accepted(slot: start.slot, before: selected, after: back) == (next.slot == start.slot ? nil : start.inspectionYaw))
                // A newly constructed City has no old camera/session history.
                check(NativeGarageInspectionMemory().accepted(slot: start.slot, before: stock, after: first) == start.inspectionYaw)
            }
        }
        print("ASHLEY_GARAGE_INSPECTION_MEMORY_PASS rows=5 pairs=25 checks=\(checks) realOriginalModel=true physicalDevice=false")
    }
}
