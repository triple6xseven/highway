// Generated from src/body-kit.js and the garage's original inspection angles.
// Regenerate using ui/tests/generate-zxc-board.mjs --write; do not reorder by title.
enum ZxcBodyBoardCatalog {
    static let vehicleID = 31
    struct Choice {
        let id: Int
        let title: String
    }
    struct Row {
        let slot: NativeBodySlot
        let title: String
        let inspectionYaw: Double
        let choices: [Choice]
    }
    static let rows: [Row] = [
        .init(slot: .front, title: "Front", inspectionYaw: 2.26, choices: [
            .init(id: 0, title: "Stock"),
            .init(id: 1, title: "Chin"),
            .init(id: 2, title: "Blade"),
            .init(id: 3, title: "Attack"),
            .init(id: 5, title: "Tideknife"),
            .init(id: 4, title: "Touring Brake Ducts")
        ]),
        .init(slot: .skirts, title: "Skirts", inspectionYaw: 1.105, choices: [
            .init(id: 0, title: "Stock"),
            .init(id: 1, title: "Satin"),
            .init(id: 2, title: "Arrow"),
            .init(id: 3, title: "Sprint"),
            .init(id: 4, title: "Side-exit scuff rail")
        ]),
        .init(slot: .arches, title: "Arches", inspectionYaw: 1.38, choices: [
            .init(id: 0, title: "Stock"),
            .init(id: 1, title: "Carbon"),
            .init(id: 2, title: "Flare"),
            .init(id: 3, title: "Rally"),
            .init(id: 4, title: "Touring Box Flares")
        ]),
        .init(slot: .rear, title: "Rear", inspectionYaw: 0.22, choices: [
            .init(id: 0, title: "Stock"),
            .init(id: 1, title: "Sport"),
            .init(id: 2, title: "Venom"),
            .init(id: 3, title: "Jet"),
            .init(id: 5, title: "Pelagic"),
            .init(id: 4, title: "Touring undertray")
        ]),
        .init(slot: .wing, title: "Wing", inspectionYaw: 0.62, choices: [
            .init(id: 0, title: "Stock"),
            .init(id: 1, title: "None"),
            .init(id: 2, title: "Lip"),
            .init(id: 3, title: "GT"),
            .init(id: 4, title: "Twin"),
            .init(id: 5, title: "Tourenbogen")
        ])
    ]
}
