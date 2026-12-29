import Foundation

/// Separate timed challenge namespace. The source's practice PB is NOT the
/// stock Sport Time Attack input recording or the Drift Challenge total.
struct NativeSoloTougeScope: Equatable, Codable {
    let index: Int, layout: Int
    let direction: NativePassDirection
    init(index:Int,direction:NativePassDirection) throws {
        guard let r=NativeSoloRecordCatalog.route(index) else { throw NativeSoloRecordError.route }
        self.index=index;self.direction=direction;layout=r.layout
    }
    func validate() throws {
        guard let r=NativeSoloRecordCatalog.route(index), layout==r.layout else { throw NativeSoloRecordError.route }
    }
    var keyStem:String {
        "touge_v\(NativeSoloRecordCatalog.tapeCourseVersion)_pass\(index)_layout\(layout)_\(direction.rawValue)"
    }
}

struct NativeSoloAttackTape {
    static let maxTicks=43_200
    static let maxJSONBytes=maxTicks*7
    struct Profile: Codable, Equatable { let variant:Int, paint:Int, rim:Int, stripe:Bool }
    private struct Wire: Decodable {
        let format:Int, course:Int, index:Int?, layout:Int?, direction:NativePassDirection,
            ticks:Int, hits:Int, profile:Profile, check:UInt32
        let ruleset:String, inputs:String
    }
    let scope:NativeSoloTougeScope
    let ruleset:String
    let ticks:Int, hits:Int
    let profile:Profile
    let originalJSON:Data
    private let inputs:Data
    static let knownRulesets:Set<String> = {
        var prefix="3.1.1.1.2.1.2", ids:Set<String>=[prefix]
        for s in ["air2","zxc2","tune2","drive3","end2","support2","sport2","contact2","body2","crest2","pivot2","taxi2","rejoin2","catch3"] {
            prefix += "-"+s;ids.insert(prefix)
        }
        return ids
    }()
    static func decode(_ data:Data, scope:NativeSoloTougeScope) throws -> Self {
        try scope.validate()
        guard !data.isEmpty, data.count<=maxJSONBytes else { throw NativeSoloRecordError.invalid }
        let w=try JSONDecoder().decode(Wire.self,from:data)
        let legacy=scope.layout==1 && NativeSoloRecordCatalog.route(scope.index)?.shared==true
        guard w.format==1,w.course==NativeSoloRecordCatalog.tapeCourseVersion,
              legacy ? w.index==nil && w.layout==nil : w.index==scope.index && w.layout==scope.layout,
              knownRulesets.contains(w.ruleset), w.direction==scope.direction,
              (2400...maxTicks).contains(w.ticks), (0...(w.ticks/60)).contains(w.hits),
              NativeSoloRecordCatalog.cars.indices.contains(w.profile.variant),
              (0...6).contains(w.profile.paint),(0...3).contains(w.profile.rim),
              w.inputs.utf8.count==4*((w.ticks*5+2)/3),
              let bytes=Data(base64Encoded:w.inputs),bytes.count==5*w.ticks,
              bytes.base64EncodedString()==w.inputs
        else { throw NativeSoloRecordError.invalid }
        let hash=bytes.reduce(UInt32(2166136261)){ ($0^UInt32($1)) &* 16777619 }
        guard hash==w.check else { throw NativeSoloRecordError.invalid }
        for i in stride(from:0,to:bytes.count,by:5) where bytes[i]>254 || bytes[i+4]>1 {
            throw NativeSoloRecordError.invalid
        }
        return .init(scope:scope,ruleset:w.ruleset,ticks:w.ticks,hits:w.hits,profile:w.profile,originalJSON:data,inputs:bytes)
    }
    struct Command: Equatable {
        let steer, throttle, brake, handbrake: Double
        let nitro: Bool
    }
    fileprivate func command(_ tick:Int)->Command {
        let i=tick*5
        return .init(steer:Double(Int(inputs[i])-127)/127,throttle:Double(inputs[i+1])/255,
                     brake:Double(inputs[i+2])/255,handbrake:Double(inputs[i+3])/255,nitro:inputs[i+4]==1)
    }
}

/// Candidate envelope is only damage/format checking. A validated input
/// recording must be actually re-driven under the exact qualified stock
/// Sport physics and route ruleset before it produces a best-time receipt.
/// No fallback to a guessed result, no browser/received-network score.
struct NativeSoloAttackReplayAudit {
    struct Step {
        let tick:Int
        let command:NativeSoloAttackTape.Command
        fileprivate let owner:UUID
    }
    struct Observation {
        let station:Double
        let hits:Int
        let rejoin:Bool
        let lockout:Bool
    }
    struct Qualified {
        let tape:NativeSoloAttackTape
        let penalizedTicks:Int
        fileprivate init(tape:NativeSoloAttackTape,penalizedTicks:Int) { self.tape=tape;self.penalizedTicks=penalizedTicks }
    }
    private let owner=UUID()
    private let tape:NativeSoloAttackTape
    private var next=0, lastHits=0
    private var halted=false
    /// Actual owner must seal the fresh replay configuration before entry.
    /// This does not assert which rulesets are implemented on native iOS.
    init(tape:NativeSoloAttackTape,actualScope:NativeSoloTougeScope,actualRuleset:String,actualVehicleID:Int,
         actualHandling:NativeSoloHandling,qualifiedStockSportFixedAssists:Bool) throws {
        guard actualScope==tape.scope,actualRuleset==tape.ruleset,actualVehicleID==tape.profile.variant,
              actualHandling == .sport,qualifiedStockSportFixedAssists else { throw NativeSoloRecordError.unsupported }
        self.tape=tape
    }
    func nextStep()->Step? {
        guard !halted,next<tape.ticks else { return nil }
        return .init(tick:next,command:tape.command(next),owner:owner)
    }
    /// The replay runner supplies observations AFTER consuming this exact
    /// command on its 120 Hz physical core, not a render animation. The
    /// immutable ticket prevents duplicate/foreign replies and early finish.
    mutating func observe(_ step:Step, actualConsumed:NativeSoloAttackTape.Command,
                          _ value:Observation) throws -> Qualified? {
        guard !halted,step.owner==owner,step.tick==next,next<tape.ticks,
              actualConsumed==tape.command(next),value.station.isFinite,
              value.hits>=lastHits,value.hits<=tape.hits,!value.lockout,!value.rejoin,
              !(value.station>=2400 && next<tape.ticks-2) else { halted=true;throw NativeSoloRecordError.invalid }
        lastHits=value.hits;next+=1
        if next<tape.ticks { return nil }
        halted=true
        guard value.hits==tape.hits,(2399.988...2401.6).contains(value.station) else { throw NativeSoloRecordError.invalid }
        return .init(tape:tape,penalizedTicks:tape.ticks+240*tape.hits)
    }
    mutating func cancel() { halted=true }
}

struct NativeSoloSlideReceipt {
    let scope:NativeSoloTougeScope
    let score:Int
    /// Original Drift Challenge owner's *finished* result, not PassRun
    /// drift PB score or an arbitrary free-drive pose tape.
    init(scope:NativeSoloTougeScope,actualScore:Int,actualTicks:Int,finished:Bool,
         invalid:Bool,qualifiedStockSportFixedAssists:Bool) throws {
        try scope.validate()
        guard finished,!invalid,qualifiedStockSportFixedAssists,
              (1...NativeSoloAttackTape.maxTicks).contains(actualTicks),
              (1...100_000_000).contains(actualScore) else { throw NativeSoloRecordError.invalid }
        self.scope=scope;score=actualScore
    }
}
