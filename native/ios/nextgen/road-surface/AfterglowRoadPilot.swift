/// First authorable ribbon (not a replacement for the existing ZXC/Canyon or City atlas).
/// Registry literals, not array positions or runtime hashes. No shared gameplay resource is mutated.
enum AfterglowRoadPilot {
    static let roadID: UInt32 = 0x4841_0001
    static let dockPothole: UInt32 = 0x1101
    static let repavedEdge: UInt32 = 0x1102

    static func make(wearEnabled: Bool = true) throws -> AfterglowRoadSurface {
        let knots: [AfterglowRoadSurface.Knot] = [
            .init(0, 0, grade: 0.015, bank: -0.015),
            .init(96, 4.8, grade: 0.060, bank: 0.020),
            .init(168, 8.0, bank: 0.045),
            .init(224, 6.5, grade: -0.052, bank: -0.012),
            .init(272, 5.3, bank: -0.020, outgoing: .engineeredRamp),
            .init(296, 6.1, grade: 0.045, bank: -0.020),
            .init(344, 7.0, bank: 0.000)
        ]
        let defects: [AfterglowRoadSurface.Defect] = [
            .init(id:dockPothole, style:.pothole, s:128, l:1.75, radiusS:0.72, radiusL:0.56, amplitude:-0.034),
            .init(id:repavedEdge, style:.repair, s:172, l:-0.8, radiusS:0.40, radiusL:2.6, amplitude:0.007)
        ]
        return try .init(roadID:roadID, halfWidth:5.25, crown:0.024, knots:knots, defects:wearEnabled ? defects : [])
    }
}
