// Original worksheet labels/limits; regenerate with tests/generate-workshop-catalog.mjs --write.
enum GarageTuningCatalog {
    struct Preset {
        let key: TuningPreset
        let title, help: String
    }
    struct Compound {
        let key: TuningCompound
        let title, help: String
    }
    struct Part {
        let key: TuningPartStage
        let title, help: String
    }
    struct PartRow {
        let key: TuningPartSlot
        let title, help: String
        let choices: [Part]
    }
    static let presets: [Preset] = [
        .init(key: .street, title: "Street", help: "Factory balance for everyday driving."),
        .init(key: .drift, title: "Drift", help: "More steering travel and differential lock for longer slides."),
        .init(key: .grip, title: "Grip", help: "Firmer suspension and a freer differential for precise cornering."),
        .init(key: .highway, title: "Highway", help: "Taller gearing and gentler steering for fast, open roads."),
        .init(key: .zxcRaw, title: "ZXC Raw", help: "Original ZXC handling: the tail breaks loose under power and needs an early catch. Uses its original stock equipment; your workshop parts and adjustments are kept for other presets."),
        .init(key: .custom, title: "Custom", help: "Your own fine adjustments. Installed parts stay on the car when you change a quick setup.")
    ]
    static let compoundTitle = "Tyre compound"
    static let compoundHelp = "Choose how the tyres divide grip between acceleration and cornering."
    static let compounds: [Compound] = [
        .init(key: .street, title: "Factory", help: "Retain the original tyres specified for this car."),
        .init(key: .sport, title: "Sport road", help: "A modest increase in braking, traction and cornering grip."),
        .init(key: .grip, title: "Track grip", help: "Highest cornering grip; stronger lateral bite makes the tail harder to loosen."),
        .init(key: .drift, title: "Drift", help: "Front bite and a lower rear cornering peak make rotation easier at the expense of stability."),
        .init(key: .drag, title: "Drag radial", help: "Strongest straight-line traction, but less side grip on both axles.")
    ]
    static let parts: [PartRow] = [
        .init(key: .engine, title: "Engine", help: "More torque across the power band; too much throttle can spin the driven tyres.", choices: [
            .init(key: .factory, title: "Factory", help: "Retain this car’s original equipment."),
            .init(key: .one, title: "ECU tune", help: "Increase engine output by 5%."),
            .init(key: .two, title: "Sport engine", help: "Increase engine output by 11%."),
            .init(key: .three, title: "Race engine", help: "Increase engine output by 18%.")
        ]),
        .init(key: .gearbox, title: "Transmission", help: "Reduce the torque interruption during upshifts and keep more power at the wheels.", choices: [
            .init(key: .factory, title: "Factory", help: "Retain this car’s original equipment."),
            .init(key: .one, title: "Street clutch", help: "Slightly quicker gear changes."),
            .init(key: .two, title: "Sport gearbox", help: "Shorter shifts and lower driveline losses."),
            .init(key: .three, title: "Race gearbox", help: "Quickest shifts; does not change the ratios you dial in.")
        ]),
        .init(key: .brakes, title: "Brake kit", help: "More braking torque per unit of pedal travel. Full stops still depend on tyre grip.", choices: [
            .init(key: .factory, title: "Factory", help: "Retain this car’s original equipment."),
            .init(key: .one, title: "Road pads", help: "8% more hydraulic braking authority."),
            .init(key: .two, title: "Sport calipers", help: "17% more hydraulic braking authority."),
            .init(key: .three, title: "Race brakes", help: "28% more braking authority; use a lighter pedal to trail-brake.")
        ]),
        .init(key: .suspension, title: "Suspension", help: "Stiffer, lower setups reduce roll and pitch; softer springs absorb rough surfaces better.", choices: [
            .init(key: .factory, title: "Factory", help: "Retain this car’s original equipment."),
            .init(key: .one, title: "Road springs", help: "Small increase in spring frequency and damping."),
            .init(key: .two, title: "Sport coilovers", help: "Firmer support and a lower centre of gravity."),
            .init(key: .three, title: "Race coilovers", help: "Firmest damping and the lowest centre of gravity.")
        ]),
        .init(key: .weight, title: "Weight reduction", help: "Remove mass and yaw inertia so the car accelerates and changes direction more readily.", choices: [
            .init(key: .factory, title: "Factory", help: "Retain this car’s original equipment."),
            .init(key: .one, title: "Light trim", help: "3% less mass and yaw inertia."),
            .init(key: .two, title: "Sport lightening", help: "7% less mass and yaw inertia."),
            .init(key: .three, title: "Race lightening", help: "11% less mass and yaw inertia.")
        ])
    ]
    static let scalars: [GarageTuningScalarSpec] = [
        .init(key: .offset(.balance), group: .tires, title: "Grip balance", help: "Shifts available grip between the front and rear tyres, both for cornering and straight-line force. It does not move the car’s weight.", limit: 8),
        .init(key: .dial(.frontResponse), group: .tires, title: "Front tyre response", help: "Higher lateral stiffness builds front cornering force at a smaller slip angle; peak compound grip is unchanged.", limit: 15),
        .init(key: .dial(.rearResponse), group: .tires, title: "Rear tyre response", help: "Higher lateral stiffness builds rear cornering force at a smaller slip angle; it does not add straight-line traction.", limit: 15),
        .init(key: .offset(.finalDrive), group: .powertrain, title: "Final drive", help: "Changes the gearing for every forward gear.", limit: 12),
        .init(key: .offset(.diff), group: .powertrain, title: "Differential lock", help: "Changes how strongly the driven wheels turn together.", limit: 25),
        .init(key: .dial(.gear1), group: .powertrain, title: "Gear 1 ratio", help: "Positive shortens this gear for more wheel torque; negative extends its speed range.", limit: 5),
        .init(key: .dial(.gear2), group: .powertrain, title: "Gear 2 ratio", help: "Positive shortens this gear for more wheel torque; negative extends its speed range.", limit: 5),
        .init(key: .dial(.gear3), group: .powertrain, title: "Gear 3 ratio", help: "Positive shortens this gear for more wheel torque; negative extends its speed range.", limit: 5),
        .init(key: .dial(.gear4), group: .powertrain, title: "Gear 4 ratio", help: "Positive shortens this gear for more wheel torque; negative extends its speed range.", limit: 5),
        .init(key: .dial(.gear5), group: .powertrain, title: "Gear 5 ratio", help: "Positive shortens this gear for more wheel torque; negative extends its speed range.", limit: 5),
        .init(key: .dial(.gear6), group: .powertrain, title: "Gear 6 ratio", help: "Positive shortens this gear for more wheel torque; negative extends its speed range.", limit: 5),
        .init(key: .offset(.brakeBias), group: .brakes, title: "Front brake bias", help: "Splits braking force between the front and rear wheels.", limit: 8),
        .init(key: .dial(.brakePressure), group: .brakes, title: "Brake pressure", help: "Change service-brake effort for a given pedal input. The handbrake stays independent.", limit: 20),
        .init(key: .offset(.stiffness), group: .chassis, title: "Spring frequency", help: "Changes how quickly the springs react to load.", limit: 18),
        .init(key: .offset(.damping), group: .chassis, title: "Damping ratio", help: "Controls how strongly the suspension resists movement.", limit: 14),
        .init(key: .offset(.lock), group: .chassis, title: "Steering lock", help: "Sets the maximum angle of the steered wheels.", limit: 8),
        .init(key: .dial(.rackSpeed), group: .chassis, title: "Steering rack rate", help: "Adjust how quickly the wheels reach the requested steering angle, not their maximum lock.", limit: 20)
    ]
}
