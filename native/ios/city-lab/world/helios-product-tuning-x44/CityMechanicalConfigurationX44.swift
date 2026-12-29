import Foundation

/// Value-only future-drive request. Integrator supplies the exact *loaded*
/// Ashley vehicle/revision/selection. It never trusts a caller-supplied
/// setup, creates a saved record, or mints an installation observation.
enum CityMechanicalErrorX44:Error,Equatable {case source,record,vehicle,rawBranch,custom,workshop,physicalInvariants,projection,ownerNotDrained,unqualifiedOwner}
struct CityMechanicalRequestX44:Equatable {
    let sourceRevision,ruleset:String,vehicleID:Int,revision:UInt64,selection:TuningSelection,calculated:TuningSetup
    init(vehicleID:Int,revision:UInt64,selection:TuningSelection,sourceRevision:String,ruleset:String)throws{
        guard sourceRevision==NativeTuning.sourceRevision,ruleset==NativeTuning.currentRuleset else{throw CityMechanicalErrorX44.source}
        try selection.validateVehicle(vehicleID)
        if revision==0{guard selection == (try TuningSelection()) else{throw CityMechanicalErrorX44.record}}
        self.vehicleID=vehicleID;self.revision=revision;self.selection=selection;self.sourceRevision=sourceRevision;self.ruleset=ruleset
        calculated=try NativeTuning.setup(vehicleID:vehicleID,tuning:selection,ruleset:ruleset)
    }
}

/// The exact consumed registry subsets, represented by raw Double words.
/// The test owner compares actual installed kernel fields to these words,
/// not a descriptor copied into an alleged product-installed status.
struct CityMechanicalProjectionX44:Equatable {
    let rack,drive,tyres,springs,motion:[UInt64]
    let inertia:UInt64
    static func rackWords(_ p:PassAssistProfile)->[UInt64]{[p.lock,p.steeringRate,p.wheelbase,p.frontWeight,p.rackTrail,p.driftPack ? 1:0,p.splitDrift ? 1:0].map(\.bitPattern)}
    static func driveWords(_ p:StockPassProfile)->[UInt64]{(p.curve.flatMap{[$0.0,$0.1]}+p.gears+[p.finalDrive,p.radius,p.redline,p.idle,p.driveFront,p.shiftTime,p.turbo,p.torque,p.efficiency,p.engineBrake]).map(\.bitPattern)}
    static func tyreWords(_ p:StockPassTireProfile)->[UInt64]{[p.mass,p.frontWeight,p.driveFront,p.brakeBias,p.balance,p.diff,p.grip,p.radius,p.wheelbase,p.rearDriveGrip,p.launchBite,p.splitDrift ? 1:0,p.driftPack ? 1:0].map(\.bitPattern)}
    static func springWords(_ p:PassSuspensionProfile)->[UInt64]{[p.mass,p.wheelbase,p.track,p.cgHeight,p.frontWeight,p.stiffness,p.damping].map(\.bitPattern)}
    static func motionWords(_ p:PassMotionProfile)->[UInt64]{[p.mass,p.drag].map(\.bitPattern)}
    var count:Int{rack.count+drive.count+tyres.count+springs.count+motion.count+1}
}

/// Qualification-only *named* ZXC garage presets. Exact existing stock
/// branch, handling Sport, clear local only. All other setup fields and
/// optional presence are exactly stock, proving unchanged physical contact
/// geometry/mass/inertia/branch flags. This does not claim RAW/custom/parts.
struct CityMechanicalQualifiedX44 {
    let request:CityMechanicalRequestX44
    let rack:PassAssistProfile,drive:StockPassProfile,tyres:StockPassTireProfile,springs:PassSuspensionProfile,motion:PassMotionProfile,inertia:Double
    let projection:CityMechanicalProjectionX44
    private init(request:CityMechanicalRequestX44,setup s:TuningSetup)throws{
        self.request=request
        guard let trail=s.rackTrail,let split=s.splitDrift,let pack=s.driftPack,let rear=s.rearDriveGrip else{throw CityMechanicalErrorX44.projection}
        rack = .init(name:s.name,lock:s.lock,steeringRate:s.steeringRate,wheelbase:s.wheelbase,frontWeight:s.frontWeight,rackTrail:trail,driftPack:pack,splitDrift:split)
        drive = .init(name:s.name,curve:s.curve.map{($0.rpm,$0.fraction)},gears:s.gears,finalDrive:s.finalDrive,radius:s.radius,redline:s.redline,idle:s.idle,driveFront:s.driveFront,
                      shiftTime:s.shiftTime,turbo:s.turbo,torque:s.torque,efficiency:s.efficiency,engineBrake:s.engineBrake)
        tyres = .init(name:s.name,mass:s.mass,frontWeight:s.frontWeight,driveFront:s.driveFront,brakeBias:s.brakeBias,balance:s.balance,diff:s.diff,grip:s.grip,radius:s.radius,wheelbase:s.wheelbase,
                      rearDriveGrip:rear,launchBite:s.launchBite ?? 0,splitDrift:split,driftPack:pack)
        springs = .init(name:s.name,mass:s.mass,wheelbase:s.wheelbase,track:s.track,cgHeight:s.cgHeight,frontWeight:s.frontWeight,stiffness:s.stiffness,damping:s.damping)
        motion = .init(name:s.name,mass:s.mass,drag:s.drag);inertia=s.inertia
        projection = .init(rack:CityMechanicalProjectionX44.rackWords(rack),drive:CityMechanicalProjectionX44.driveWords(drive),tyres:CityMechanicalProjectionX44.tyreWords(tyres),
                           springs:CityMechanicalProjectionX44.springWords(springs),motion:CityMechanicalProjectionX44.motionWords(motion),inertia:inertia.bitPattern)
    }
    static func prepare(_ r:CityMechanicalRequestX44)throws->Self{
        guard r.vehicleID==31 else{throw CityMechanicalErrorX44.vehicle}
        guard r.selection.preset != .zxcRaw else{throw CityMechanicalErrorX44.rawBranch}
        guard r.selection.preset != .custom else{throw CityMechanicalErrorX44.custom}
        guard r.selection.parts==nil,r.selection.advanced==nil else{throw CityMechanicalErrorX44.workshop}
        let base=try NativeTuning.setup(vehicleID:31),s=r.calculated
        // Only these seven source-authored offsets may differ from the
        // exact stock profile. Equality also compares every optional flag.
        var normalized=s
        normalized.balance=base.balance;normalized.brakeBias=base.brakeBias;normalized.diff=base.diff;normalized.lock=base.lock
        normalized.finalDrive=base.finalDrive;normalized.stiffness=base.stiffness;normalized.damping=base.damping
        guard normalized==base,s.name=="ZXC mobile",s.splitDrift==true,s.driftPack==false,s.driveFront==0,s.turbo==0,
              s.wheelbase==CityVehicleSupportReference.wheelbase,s.track==CityVehicleSupportReference.track,s.frontWeight==CityVehicleSupportReference.frontWeight,
              r.ruleset==CityVehicleSupportReference.ruleset else{throw CityMechanicalErrorX44.physicalInvariants}
        let qualified=try Self(request:r,setup:s),stock=try Self(request:r,setup:base)
        // Independent actual stock component registries, not merely two
        // projections of the same calculator result. Require all words.
        let expected=CityMechanicalProjectionX44(rack:CityMechanicalProjectionX44.rackWords(PassAssistData.profiles[31]),
             drive:CityMechanicalProjectionX44.driveWords(StockPassData.profiles[31]),tyres:CityMechanicalProjectionX44.tyreWords(StockPassTireData.profiles[31]),
             springs:CityMechanicalProjectionX44.springWords(PassSuspensionData.profiles[31]),motion:CityMechanicalProjectionX44.motionWords(PassMotionData.profiles[31]),
             inertia:PassSessionData.profiles[31].inertia.bitPattern)
        guard stock.projection==expected,[PassAssistData.ruleset,StockPassData.ruleset,StockPassTireData.ruleset,PassSuspensionData.ruleset,PassMotionData.ruleset,PassSessionData.ruleset].allSatisfy({$0==r.ruleset})else{throw CityMechanicalErrorX44.projection}
        return qualified
    }
}

/// Diagnostic value from an ACTUAL freshly constructed test City session.
/// Only its generated private owner can create this after lease admission
/// and read actual held fields. This is intentionally NOT the Ashley
/// NativeGarageInstalledSetupObservation or a product installation permit.
struct CityMechanicalKernelEvidenceX44:Equatable {
    let owner:ObjectIdentifier,lease:CityTileLease,request:CityMechanicalRequestX44,actual:CityMechanicalProjectionX44
}
