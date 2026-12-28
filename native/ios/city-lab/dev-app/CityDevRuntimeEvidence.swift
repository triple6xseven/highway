import Foundation

/// Bounded, read-only observations, shared with the black-box XCTest decoder.
/// In the app, all IDs come from live adapter events; this schema contains
/// no stage, camera, clock, input, or renderer authority.
struct CityDevPoseEvidence: Codable, Equatable {
    let x, z, altitude, azimuth, v, steer, boost: Double
}
struct CityDevFrameKey: Codable, Equatable {
    let command, stage, owner, epoch: UUID
    let tick: Int
    let view, material: UUID?
    let presentationRequested: Bool
}
struct CityDevFrameEvidence: Codable, Equatable {
    let ordinal: Int
    let key: CityDevFrameKey
    var completed: Bool?
    var presentedTime: Double?
    var pose: CityDevPoseEvidence?
    var genuinelyShown: Bool { completed == true && (presentedTime.map { $0.isFinite && $0 > 0 } ?? false) }
}

struct CityDevRuntimeEvidence: Codable {
    let process: UUID
    let processID: Int32
    init(process: UUID = UUID(), processID: Int32 = ProcessInfo.processInfo.processIdentifier) { self.process = process; self.processID = processID }
    private(set) var run = 0, submissions = 0, tick = 0
    private(set) var phase = "loading"
    private(set) var owner: UUID?
    private(set) var width = 0, height = 0
    private(set) var first: [CityDevFrameEvidence] = []
    private(set) var firstBoostTick: Int?, firstSteerTick: Int?, latestShownTick: Int?
    private(set) var pose: CityDevPoseEvidence?
    private(set) var issue: String?
    mutating func beginRun() {
        run += 1; clearFrames()
    }
    mutating func clearFrames() {
        submissions = 0; first.removeAll(keepingCapacity: true)
        firstBoostTick = nil; firstSteerTick = nil; latestShownTick = nil
    }
    mutating func submitted(_ key: CityDevFrameKey) {
        if submissions < 3 { first.append(.init(ordinal: submissions, key: key)) }
        submissions += 1
    }
    mutating func terminal(_ key: CityDevFrameKey, success: Bool) {
        guard let i = first.firstIndex(where: { $0.key == key }), first[i].completed == nil else { return }
        first[i].completed = success
    }
    mutating func presented(_ key: CityDevFrameKey, at time: Double) {
        guard time.isFinite, time > 0 else { return }
        // App's matching terminal+presentation event has already been
        // admitted by CityPracticeFrameEvents. Recheck the retained cold prefix.
        if let i = first.firstIndex(where: { $0.key == key }) {
            guard first[i].completed == true, first[i].presentedTime == nil else { return }
            first[i].presentedTime = time
        }
        latestShownTick = key.tick
    }
    mutating func sample(tick: Int, pose: CityDevPoseEvidence, running: Bool) {
        self.tick = tick; self.pose = pose
        // Called after the real synchronous advance returns, when its
        // immutable submission's tick identifies the exact committed pose.
        if let i = first.firstIndex(where: { $0.key.tick == tick && $0.pose == nil }) {
            first[i].pose = pose
        }
        if running {
            if firstBoostTick == nil && pose.boost > 0.000001 { firstBoostTick = tick }
            if firstSteerTick == nil && abs(pose.steer) > 0.000001 { firstSteerTick = tick }
        }
    }
    mutating func status(owner: UUID?, width: Int, height: Int, phase: String, issue: String?) {
        self.owner = owner; self.width = width; self.height = height
        self.phase = phase; self.issue = issue
    }
    var coldPrefixShown: Bool {
        first.count == 3 && first.enumerated().allSatisfy { i, frame in
            frame.ordinal == i && frame.genuinelyShown && frame.pose != nil && frame.key.presentationRequested && frame.key.view != nil && frame.key.material != nil
        }
    }
}
