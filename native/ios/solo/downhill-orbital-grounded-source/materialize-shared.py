#!/usr/bin/env python3
"""Private Orbital typed departure and rounded outer rail. Existing mechanical arithmetic remains one owner; ordinary API rejects bank unchanged."""
from pathlib import Path
import hashlib,json,sys
parent,out=map(Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode();base={f.name:H(f.read_bytes()) for f in parent.glob('*.swift')};assert len(base)==474 and H(C(base))=='a2b753a1131cadef4526d7d03e968f15f63da0aa6d29a8c9d2dbb91d00432f44';assert base['EmberRailContact.swift']=='6e0adee990f3db5ae17ac991af25a84df47e3d9feda421fcf4b662a1c12bee7e';assert base['GroundedPassSession.swift']=='0bb882824c590d952f6f04ee20f548504bec782d9f536b6d83a9d39e55d70de4'
def R(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
old=(parent/'EmberRailContact.swift').read_text();flag=old.splitlines()[0];assert flag.startswith('#if HIGHWAY_NATIVE_EMBER_ROUTE');shared=flag+' || HIGHWAY_NATIVE_ORBITAL_GROUNDED'
start=old.index('    private func checkGround');end=old.index('\nprivate func railRange',start);coreFuncs=old[start:end];assert coreFuncs.endswith('}\n');coreFuncs=coreFuncs.replace('Self.halfWidth','halfWidth')
core='''// Exactly one original rounded rail impulse owner, with width from a closed typed adapter.
// Orbital's ordinary rail remains a constant-width rail in source collision.js;
// the different banked surface physics does not alter this impulse.
private struct NativeRoundedPassRailCore {
    static var sourceRevision:String {StockRailData.sourceRevision}
    private static var radius:Double {0.36}
    private static var width:Double {0.90}
    private static var length:Double {2.17}
    private static var maxCounter:Int {9_007_199_254_740_991}
    let vehicleID:Int
    let halfWidth:Double
    private let setup:StockRailProfile
    private let allowsPureRollScope:Bool
    var vehicleName:String {setup.name}
    init(vehicleID:Int, mode:StockPassMode, halfWidth:Double)throws {
        guard vehicleID==31,mode.handling == .sport,StockPassMode.supportedRuleset==StockRailData.ruleset,
              halfWidth.isFinite,halfWidth>0,halfWidth<=100 else{throw PassRailError.unsupportedMode}
        guard StockRailData.profiles.indices.contains(vehicleID) else{throw PassRailError.unknownStockVehicle}
        self.vehicleID=vehicleID;self.halfWidth=halfWidth;setup=StockRailData.profiles[vehicleID]
        allowsPureRollScope=vehicleID==31 && mode.handling == .sport
    }

'''+coreFuncs
wrapper=flag+'''
struct NativeUnbankedCorridorRail<Spec:NativeUnbankedCorridorSpec> {
    static var sourceRevision:String {StockRailData.sourceRevision}
    static var halfWidth:Double {Spec.halfWidth}
    private let core:NativeRoundedPassRailCore
    var vehicleID:Int {core.vehicleID}
    var vehicleName:String {core.vehicleName}
    init(vehicleID:Int,mode:StockPassMode,index:Int=Spec.index,layout:Int=Spec.layout,direction:Int=1,courseVersion:Int=Spec.version)throws {
        guard Spec.isPinnedCorridor,Spec.ruleset==StockRailData.ruleset,StockPassMode.supportedRuleset==StockRailData.ruleset,
              [PassHandling.sport,.pro,.noobies].contains(mode.handling),vehicleID==31,mode.handling == .sport,
              index==Spec.index,layout==Spec.layout,direction==1,courseVersion==Spec.version else{throw PassRailError.unsupportedMode}
        core=try .init(vehicleID:vehicleID,mode:mode,halfWidth:Spec.halfWidth)
    }
    func advanceImpactClock(state:inout PassRailState,dt:Double=TickClock.stepSeconds,allowsUprightAirborne:Bool=false,allowsPureRoll:Bool=false)throws {
        try core.advanceImpactClock(state:&state,dt:dt,allowsUprightAirborne:allowsUprightAirborne,allowsPureRoll:allowsPureRoll)
    }
    func resolve(state:inout PassRailState,input:PassRailInput,allowsUprightAirborne:Bool=false,allowsPureRoll:Bool=false)throws->PassRailResolution {
        try core.resolve(state:&state,input:input,allowsUprightAirborne:allowsUprightAirborne,allowsPureRoll:allowsPureRoll)
    }
    func settleImpact(state:inout PassRailState)throws {try core.settleImpact(state:&state)}
}
#endif
#if HIGHWAY_NATIVE_ORBITAL_GROUNDED
/// Banked source is not an unbanked corridor and cannot enter that type gate.
/// The already-shared ordinary rounded rail formula is also the original #14
/// source outer rail, which is not the divided/sloped rail branch.
struct NativeOrbitalRoundedRail {
    static let sourceRevision=StockRailData.sourceRevision
    private let core:NativeRoundedPassRailCore
    var vehicleID:Int {core.vehicleID}
    var vehicleName:String {core.vehicleName}
    init(vehicleID:Int,mode:StockPassMode,route:OrbitalBankedRoute)throws {
        guard route.index==14,route.layout==2,route.direction==1,route.version==4,
              route.banked,!route.divided,OrbitalBankedRoute.sourceRevision==Self.sourceRevision else{throw PassRailError.unsupportedMode}
        core=try .init(vehicleID:vehicleID,mode:mode,halfWidth:OrbitalBankedRoute.halfWidth)
    }
    func advanceImpactClock(state:inout PassRailState,dt:Double=TickClock.stepSeconds)throws{try core.advanceImpactClock(state:&state,dt:dt)}
    func resolve(state:inout PassRailState,input:PassRailInput)throws->PassRailResolution {try core.resolve(state:&state,input:input)}
}
#endif
'''
rest=old[end:];s=shared+'\nimport Foundation\n'+core+'\n'+wrapper+rest;(out/'EmberRailContact.swift').write_text(s)
# The private stock mechanical step gains exactly one typed source-only entrance;
# old public flat entry still rejects arbitrary bank/force and cross-slope.
s=(parent/'GroundedPassSession.swift').read_text()
a=s.index('    '+flag+'\n    mutating func resolveGroundedRail<Spec:NativeUnbankedCorridorSpec>');b=s.index('    #endif',a);oldMethod=s[a:b];body=oldMethod[oldMethod.index('        guard configuration.resolvedRailHistory'):];body=R(body,'handler.vehicleID == vehicleID','railVehicleID == vehicleID');body=R(body,'let result = try handler.resolve(state: &candidate, input: input, allowsUprightAirborne: crest != nil, allowsPureRoll: allowsPracticePureRoll)','let result = try resolve(&candidate,input,crest != nil,allowsPracticePureRoll)')
new='''    '''+flag+'''
    mutating func resolveGroundedRail<Spec:NativeUnbankedCorridorSpec>(_ handler:NativeUnbankedCorridorRail<Spec>,state rail:inout PassRailState,input:PassRailInput)throws->PassRailResolution {
        try resolveTypedRoundedRail(railVehicleID:handler.vehicleID,state:&rail,input:input){ value,input,airborne,pure in
            try handler.resolve(state:&value,input:input,allowsUprightAirborne:airborne,allowsPureRoll:pure)
        }
    }
    #endif
    #if HIGHWAY_NATIVE_ORBITAL_GROUNDED
    mutating func resolveOrbitalGroundedRail(_ handler:NativeOrbitalRoundedRail,state rail:inout PassRailState,input:PassRailInput)throws->PassRailResolution {
        guard crest==nil,!allowsPracticePureRoll else{throw GroundedPassError.unsupportedContact}
        return try resolveTypedRoundedRail(railVehicleID:handler.vehicleID,state:&rail,input:input){ value,input,airborne,pure in
            guard !airborne,!pure else{throw GroundedPassError.unsupportedContact}
            return try handler.resolve(state:&value,input:input)
        }
    }
    #endif
    '''+shared+'''
    private mutating func resolveTypedRoundedRail(railVehicleID:Int,state rail:inout PassRailState,input:PassRailInput,
                 resolve:(inout PassRailState,PassRailInput,Bool,Bool)throws->PassRailResolution)throws->PassRailResolution {
'''+body
s=s[:a]+new+s[b:]
oldStep='''    mutating func step(command c: PassAssistCommand, road: GroundedPassRoad,
                       dt: Double = TickClock.stepSeconds) throws -> GroundedPassReceipt {
        try validateIdentityAndGround(state)'''
newStep='''    mutating func step(command c:PassAssistCommand,road:GroundedPassRoad,dt:Double=TickClock.stepSeconds)throws->GroundedPassReceipt {
        try stepMechanical(command:c,road:road,deck:nil,dt:dt)
    }
    #if HIGHWAY_NATIVE_ORBITAL_GROUNDED
    /// Separate exact typed banked entrance. No arbitrary bank flag, cross slope or supplied magnetic forces are admitted.
    mutating func stepOrbitalGrounded(command c:PassAssistCommand,route:OrbitalBankedRoute,impact:Double,railGap:Double?,dt:Double=TickClock.stepSeconds)throws->(departure:OrbitalDepartureDeck,mechanical:GroundedPassReceipt) {
        guard vehicleID==31,configuration.handling == .sport,configuration.practice,configuration.resolvedRailHistory,
              configuration.assistMode.speedAssist==1,configuration.assistMode.lockAssist==1,configuration.assistMode.counterAssist==1,
              crest==nil,!allowsPracticePureRoll,referenceTrig == .platform else{throw GroundedPassError.unsupportedMode}
        let d=try route.departure(state.motion)
        let road=GroundedPassRoad(curvature:d.road.curvature,slope:d.surface.grade,vertical:d.surface.vertical,
                                 crossSlope:d.crossSlope,impact:impact,railGap:railGap,banked:true)
        return(d,try stepMechanical(command:c,road:road,deck:d.forces,dt:dt))
    }
    #endif
    /// One actual vehicle/contact pipeline, unchanged for ordinary route callers.
    private mutating func stepMechanical(command c:PassAssistCommand,road:GroundedPassRoad,deck:PassDeckForces?,dt:Double)throws->GroundedPassReceipt {
        try validateIdentityAndGround(state)'''
s=R(s,oldStep,newStep);s=R(s,'!road.reverse, !road.banked,','!road.reverse, road.banked == (deck != nil),\n              deck == nil || (!road.airborne && crest == nil && !allowsPracticePureRoll),');s=R(s,'guard dt == TickClock.stepSeconds, road.grip == 1, road.crossSlope == 0,','guard dt == TickClock.stepSeconds, road.grip == 1,\n              deck == nil ? road.crossSlope == 0 : sessionRange(road.crossSlope,-1...1),');s=R(s,'airborne: road.airborne, road: .init(slope: road.slope, vertical: road.vertical))','airborne: road.airborne, road: .init(slope: road.slope, vertical: road.vertical, deck: deck))');(out/'GroundedPassSession.swift').write_text(s)
print('PRIVATE_ORBITAL_SHARED_MATERIALIZE_PASS')
