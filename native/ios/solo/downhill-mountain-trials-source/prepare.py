#!/usr/bin/env python3
"""Exact Build66 native graph -> private local original Mountain Trials candidate.
No old source, product assets, route geometry or web files overwritten.
"""
from pathlib import Path
import hashlib,json,sys
here=Path(__file__).resolve().parent;base,out=map(Path,sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest()
f={p.name:p.read_bytes() for p in base.iterdir()};original=dict(f)
def digest(d):return H((json.dumps({n:H(v) for n,v in d.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
assert len(f)==451 and digest(f)=='93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d' and not out.exists()
def edit(n,a,b):
 p=n+'.swift';s=f[p].decode();assert s.count(a)==1,(n,a[:160],s.count(a));f[p]=s.replace(a,b,1).encode()
for stem in ('Canyon','Saffron','Foxfire','Pearl','Violet'):
 n='Grounded'+stem+'Ride'
 edit(n,'    private let allowsPracticeBacking: Bool','    private let isPractice:Bool\n    private let allowsPracticeBacking: Bool')
 edit(n,'        guard !allowsPracticePureRoll || allowsPracticeFlight else { throw GroundedRideError.unsupportedMode }','''        guard !allowsPracticePureRoll || allowsPracticeFlight else { throw GroundedRideError.unsupportedMode }
        var admittedEvent=configuration.practice && event=="practice"
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if !configuration.practice && (event=="attack" || event=="slide") && vehicleID==31 && configuration.handling == .sport && !allowsPracticeBacking && !allowsPracticeFlight && !allowsPracticePureRoll && configuration.assistMode.speedAssist==1 && configuration.assistMode.lockAssist==1 && configuration.assistMode.counterAssist==1 {admittedEvent=true}
        #endif''')
 edit(n,'              configuration.practice, configuration.resolvedRailHistory,\n              event == "practice", forecast == "clear", !online,','              admittedEvent, configuration.resolvedRailHistory,\n              forecast == "clear", !online,')
 edit(n,'        self.allowsPracticeBacking = allowsPracticeBacking','        self.isPractice=configuration.practice\n        self.allowsPracticeBacking = allowsPracticeBacking')
 edit(n,'let backing = before.v < 0.25','let backing = isPractice && before.v < 0.25')
n='NativeDownhillPracticeRoute'
edit(n,'    func point(at s:Double,lateral:Double)throws->CanyonRoadPoint','''    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    var trialHalfWidth:Double {switch self{
        case .canyon:return CanyonPassRoute.halfWidth
        #if HIGHWAY_NATIVE_SAFFRON_ROUTE
        case .saffron:return SaffronPassRoute.halfWidth
        #endif
        #if HIGHWAY_NATIVE_FOXFIRE_ROUTE
        case .foxfire:return FoxfirePassRoute.halfWidth
        #endif
        #if HIGHWAY_NATIVE_PEARL_ROUTE
        case .pearl:return PearlPassRoute.halfWidth
        #endif
        #if HIGHWAY_NATIVE_VIOLET_ROUTE
        case .violet:return VioletPassRoute.halfWidth
        #endif
    }}
    #endif
    func point(at s:Double,lateral:Double)throws->CanyonRoadPoint''')
edit(n,'allowsPracticeBacking:Bool,allowsPracticeFlight:Bool,allowsPracticePureRoll:Bool,referenceTrig:PassReferenceTrig)throws{','allowsPracticeBacking:Bool,allowsPracticeFlight:Bool,allowsPracticePureRoll:Bool,referenceTrig:PassReferenceTrig,objective:NativeSoloObjective = .practice)throws{')
for stem in ('Canyon','Saffron','Foxfire','Pearl','Violet'):
 edit(n,f'Grounded{stem}Ride(vehicleID:vehicleID,configuration:configuration,allowsPracticeBacking:',f'Grounded{stem}Ride(vehicleID:vehicleID,configuration:configuration,event:objective.rawValue,allowsPracticeBacking:')
# Preserve default legacy API; new challenge is explicitly gated.
n='GroundedZxcSportLab';edit(n,'static func configuration() throws -> GroundedPassConfiguration','static func configuration(objective:NativeSoloObjective = .practice) throws -> GroundedPassConfiguration');edit(n,'practice: true, resolvedRailHistory: true)','practice: objective == .practice, resolvedRailHistory: true)')
# Host/display adapter keeps one actual physics owner; terminal immediately at
# the committed finish inside the allocated tick batch, not after rendering.
n='GroundedRideFrameAdapter'
edit(n,'    case invalidPose\n}', '''    case invalidPose
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    case trialFinished,trialInvalid
    #endif
}''')
edit(n,'    private let configuration: GroundedPassConfiguration','''    private let configuration: GroundedPassConfiguration
    private let objective:NativeSoloObjective
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    private(set) var trial:NativeDownhillTrialRun?
    #endif''')
edit(n,'referenceTrig: PassReferenceTrig = .platform,practiceRoute:NativeDownhillPracticeRoute = .canyon) throws {','referenceTrig: PassReferenceTrig = .platform,practiceRoute:NativeDownhillPracticeRoute = .canyon,objective:NativeSoloObjective = .practice) throws {\n        guard configuration.practice == (objective == .practice) else{throw GroundedFrameError.unsupportedGapPolicy}')
edit(n,'referenceTrig: referenceTrig)\n        let pose = try GroundedRidePose','referenceTrig: referenceTrig,objective:objective)\n        let pose = try GroundedRidePose')
edit(n,'self.configuration = configuration; self.route = route','''self.configuration = configuration; self.route = route;self.objective=objective
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if objective != .practice {trial=try .init(route:practiceRoute,objective:objective,initial:ride.snapshot)}
        #endif''')
edit(n,'referenceTrig: referenceTrig)\n        let nextPose','referenceTrig: referenceTrig,objective:objective)\n        let nextPose')
edit(n,'ride = next; pose = nextPose; terminal = nil; interruption = nil','''ride = next; pose = nextPose; terminal = nil; interruption = nil
        #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
        if objective != .practice{trial=try .init(route:route.selection,objective:objective,initial:next.snapshot)}
        #endif''')
edit(n,'            let receipt = candidate.step(command)','''            var consumed=command
            #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
            if let trial {
                do{consumed=try trial.consumed(command,started:ride.snapshot.history.started)}
                catch{stop(.trialInvalid);return result(.terminal,scheduled:due,attempted:attempted,committed:committed,command:raw)}
            }
            #endif
            let receipt = candidate.step(consumed)''')
edit(n,'                    ride = candidate; pose = nextPose; committed += 1\n                    onCommitted?(ride.snapshot,pose)','''                    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
                    if trial != nil {
                        do{try trial!.observe(candidate.snapshot,receipt:receipt,command:consumed,halfWidth:route.trialHalfWidth)}
                        catch{stop(.trialInvalid);return result(.terminal,scheduled:due,attempted:attempted,committed:committed,command:raw)}
                    }
                    #endif
                    ride = candidate; pose = nextPose; committed += 1
                    onCommitted?(ride.snapshot,pose)
                    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
                    if trial?.result != nil {stop(.trialFinished);return result(.terminal,scheduled:due,attempted:attempted,committed:committed,command:raw)}
                    #endif''')
n='ZxcSportTouchBinding'
edit(n,'referenceTrig: PassReferenceTrig = .platform,practiceRoute:NativeDownhillPracticeRoute = .canyon) throws {','referenceTrig: PassReferenceTrig = .platform,practiceRoute:NativeDownhillPracticeRoute = .canyon,objective:NativeSoloObjective = .practice) throws {')
edit(n,'GroundedZxcSportLab.configuration()','GroundedZxcSportLab.configuration(objective:objective)')
edit(n,'referenceTrig:referenceTrig,practiceRoute:practiceRoute)','referenceTrig:referenceTrig,practiceRoute:practiceRoute,objective:objective)')
edit(n,'    var snapshot: GroundedRideFrameState { owner.snapshot }','''    var snapshot: GroundedRideFrameState { owner.snapshot }
    #if HIGHWAY_NATIVE_MOUNTAIN_TRIALS
    var trial:NativeDownhillTrialRun?{owner.trial}
    #endif''')
f['NativeDownhillTrialRun.swift']=(here/'NativeDownhillTrialRun.swift').read_bytes()
# Additional UI transforms are applied in a separate reviewed overlay file.
ui=here/'menu-stage.py'
if ui.exists():exec(compile(ui.read_text(),str(ui),'exec'))
changed=sorted(n for n,v in f.items() if original.get(n)!=v);out.mkdir();[(out/n).write_bytes(v) for n,v in f.items()]
print(json.dumps({'base':digest(original),'candidate':digest(f),'leaves':len(f),'changed':changed},sort_keys=True))
