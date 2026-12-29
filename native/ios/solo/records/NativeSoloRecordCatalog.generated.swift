// Generated from original source; regenerate with tests/generate-catalog.mjs --write.
enum NativeSoloRecordCatalog {
    static let source = "b1e271684919a5d8d928f78193dbdc6d9dae046b"
    static let courseLength = 2400
    static let tapeCourseVersion = 4
    static let physicsVersion = 3
    static let scoringVersion = 2
    static let profilesVersion = 1
    static let conditionsVersion = 1
    static let cityVersion = 4
    static let cityScoring = 1
    static let cars = ["Veloce", "Kaido", "Riot", "Orbit", "Vesper", "Aurelia", "Ione", "Solstice", "Mistral", "Nocturne", "Xiphos", "Sable", "Koi", "Caldera", "Alcyon", "Cassette", "Seraph", "Vela", "Kestrel", "Carmine", "Parallax", "Mist", "Tsubaki", "Dune", "Nacre", "Prism", "Requiem", "Sundial", "Skyfin", "Nightclaw", "Emberjack", "ZXC mobile", "RAMANCHIK"]
    static let routes: [NativePassRoute] = [
        .init(index: 0, id: "canyon", name: "Midnight Touge", pose: 1, replay: 1, layout: 1, previousLayout: nil, shared: true),
        .init(index: 1, id: "ridge1", name: "Saffron Ridge", pose: 2, replay: 2, layout: 1, previousLayout: nil, shared: true),
        .init(index: 2, id: "ridge2", name: "Foxfire Steps", pose: 3, replay: 3, layout: 1, previousLayout: nil, shared: true),
        .init(index: 3, id: "ridge3", name: "Pearl Viaduct", pose: 4, replay: 4, layout: 1, previousLayout: nil, shared: true),
        .init(index: 4, id: "ridge4", name: "Violet Fang", pose: 5, replay: 5, layout: 1, previousLayout: nil, shared: true),
        .init(index: 5, id: "ridge5", name: "Cloud Orchard", pose: 6, replay: 6, layout: 1, previousLayout: nil, shared: true),
        .init(index: 6, id: "ridge6", name: "Ember Circuit", pose: 7, replay: 7, layout: 1, previousLayout: nil, shared: true),
        .init(index: 7, id: "ridge7", name: "Last Aurora", pose: 8, replay: 8, layout: 1, previousLayout: nil, shared: true),
        .init(index: 8, id: "ridge8", name: "Saltglass Causeway", pose: 9, replay: 12, layout: 2, previousLayout: 1, shared: false),
        .init(index: 9, id: "ridge9", name: "Kestrel Shelf", pose: 10, replay: 13, layout: 2, previousLayout: 1, shared: false),
        .init(index: 10, id: "ridge10", name: "Vesper Relay", pose: 11, replay: 14, layout: 2, previousLayout: 1, shared: false),
        .init(index: 11, id: "ridge11", name: "Sunline FM", pose: 12, replay: 15, layout: 2, previousLayout: nil, shared: false),
        .init(index: 12, id: "ridge12", name: "Lantern Rest", pose: 13, replay: 16, layout: 2, previousLayout: nil, shared: false),
        .init(index: 13, id: "ridge13", name: "Black Sun", pose: 14, replay: 17, layout: 2, previousLayout: nil, shared: false),
        .init(index: 14, id: "ridge14", name: "Orbital Descent", pose: 16, replay: 19, layout: 2, previousLayout: 1, shared: false),
        .init(index: 15, id: "ridge15", name: "Eclipse Cathedral", pose: 17, replay: 20, layout: 3, previousLayout: 2, shared: false),
        .init(index: 16, id: "ridge16", name: "Bassline Highway", pose: 15, replay: 18, layout: 2, previousLayout: nil, shared: false)
    ]
    static func route(_ index: Int) -> NativePassRoute? { routes.indices.contains(index) ? routes[index] : nil }
    static let cityStops: Set<String> = ["promenade", "marble", "orchids", "lanterns", "violet", "solar-court", "relay-yard", "rush", "pulse", "sunrise", "orbital", "choir", "orrery", "rift", "vault", "glass", "roofs", "slalom", "drift", "seeds", "long", "lyra", "keep", "seals", "beam", "solstice", "giant", "astral", "deck", "dawn", "cinder", "orchid", "siren", "canyon", "ridge1", "ridge2", "ridge3", "ridge4", "ridge5", "ridge6", "ridge7", "ridge8", "ridge9", "ridge10", "ridge11", "ridge12", "ridge13", "ridge14", "ridge16", "fen", "opal", "kiln", "pearl", "ridge15"]
    static let cityEventKinds: [String: NativeCityRecordKind] = [
        "pulse": .pulse,
        "sunrise": .jump,
        "orbital": .radar,
        "slalom": .slalom,
        "drift": .drift,
        "long": .jump,
        "beam": .radar,
        "solstice": .radar,
        "giant": .radar,
        "astral": .radar,
        "dawn": .radar
    ]
}
