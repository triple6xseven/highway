import Foundation

/// Pure support-channel planner for source-qualified ramp selection. Cannot
/// create/commit a live floor, wheel owner, pose, input, launch or recovery.
/// Existing City's one live owner/lease/window+patch revisions and active
/// physics scope must authenticate BOTH positions, selected history and final
/// floor before calling; an owner ID or this immutable witness is no grant.
enum CityRampSupportPreparation {
    enum Failure:Error,Equatable {case unsupportedScope,invalidBody,invalidFloor,invalidMembership,rampMismatch,invalidMemory,invalidSpeed}
    struct Body:Equatable {
        let x,z,altitude,mx,mz:Double
        let airborne,ridge,adrenaline:Bool
        let loose,kerbLift:Double
        func validate()throws{
            guard [x,z,altitude,mx,mz,loose,kerbLift].allSatisfy(\.isFinite),
                  abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,
                  (-100...500).contains(altitude),abs(mx)<=200,abs(mz)<=200 else{throw Failure.invalidBody}
            // No new support rule is permission for ridge, adrenaline, dirt
            // or unsupported vehicle mode; retain outer scope guards too.
            guard !ridge,!adrenaline,loose==0 else{throw Failure.unsupportedScope}
            guard kerbLift==0 else{throw Failure.invalidBody}
        }
    }
    struct FinalFloor:Equatable {
        let y,gx,gz:Double
        let hasStructure:Bool
        let rampID:Int?
    }
    struct RampPhaseWitness {
        let ownerID:Int
        let selectionX,selectionZ:Double
        fileprivate let sourceSnapshot:CitySourceRampFloor.Snapshot
        fileprivate let floorRampIDs:[Int]
        /// This has no public initializer. Numeric source witness only.
        fileprivate init(ownerID:Int,selectionX:Double,selectionZ:Double,snapshot:CitySourceRampFloor.Snapshot,ids:[Int]){
            self.ownerID=ownerID;self.selectionX=selectionX;self.selectionZ=selectionZ
            sourceSnapshot=snapshot;floorRampIDs=ids
        }
    }
    /// Re-evaluate the exact source phase at its original selected pose,
    /// compare the complete witness rather than accepting a forged ramp ID.
    static func verifyPhase(x:Double,z:Double,altitude:Double,prior:CitySourceRampFloor.Prior,
                            admittedOwnerID:Int,floorRampIDs:[Int],expected:CitySourceRampFloor.Snapshot)throws->RampPhaseWitness{
        let actual=try CitySourceRampFloor.apply(x:x,z:z,altitude:altitude,prior:prior,
                                                 admittedOwnerID:admittedOwnerID,floorRampIDs:floorRampIDs)
        guard actual.rampID==expected.rampID else{throw Failure.rampMismatch}
        guard actual.y.bitPattern==expected.y.bitPattern,actual.gx.bitPattern==expected.gx.bitPattern,
              actual.gz.bitPattern==expected.gz.bitPattern,actual.structureSerial==expected.structureSerial
        else{throw Failure.invalidFloor}
        return .init(ownerID:admittedOwnerID,selectionX:x,selectionZ:z,snapshot:actual,ids:floorRampIDs)
    }
    /// Optional real-window adapter. It proves numeric tile availability;
    /// the existing live owner must still authenticate this immutable
    /// window's lease/revision before using it. Never substitutes a global
    /// ramp catalogue when the physical tile is absent.
    static func verifyPhase(x:Double,z:Double,altitude:Double,prior:CitySourceRampFloor.Prior,
                            window:CityTileWindow,expected:CitySourceRampFloor.Snapshot)throws->RampPhaseWitness{
        let id=try CityTileGrid.owner(x,z),tile=try window.tile(id)
        return try verifyPhase(x:x,z:z,altitude:altitude,prior:prior,
                               admittedOwnerID:id,floorRampIDs:tile.floorRamps,expected:expected)
    }
    /// The caller's actual previously selected floor may be retained after
    /// a same-owner wall projection. Never reselect at corrected pose; require
    /// old owner's current verified ordered ramp list and matching floor ID.
    private static func check(_ body:Body,_ floor:FinalFloor,_ witness:RampPhaseWitness,
                              admittedOwnerID:Int,floorRampIDs:[Int],settled:Bool)throws {
        try body.validate()
        guard admittedOwnerID==witness.ownerID,try CityTileGrid.owner(body.x,body.z)==admittedOwnerID,
              floorRampIDs==witness.floorRampIDs,
              floorRampIDs==(try CitySourceRampFloor.expectedRampIDs(ownerID:admittedOwnerID))
        else{throw Failure.invalidMembership}
        guard floor.rampID==witness.sourceSnapshot.rampID else{throw Failure.rampMismatch}
        // Later pool/Dawn/Parking finalizers may replace y/structure/gradient
        // but the source never deletes the previously selected ramp field.
        // Existing owner must independently authenticate actual finalization.
        guard [floor.y,floor.gx,floor.gz].allSatisfy(\.isFinite),(-100...500).contains(floor.y),
              abs(floor.gx)<=100,abs(floor.gz)<=100,
              witness.sourceSnapshot.structureSerial==nil || floor.hasStructure,
              !settled || body.airborne || body.altitude==floor.y else{throw Failure.invalidFloor}
        // No post-ramp finalizer changes numeric floor fields without
        // installing a structure. Prove an unfinalized terrain/ramp value
        // is exactly this earlier source witness.
        if !floor.hasStructure {
            let p=witness.sourceSnapshot
            guard floor.y.bitPattern==p.y.bitPattern,floor.gx.bitPattern==p.gx.bitPattern,
                  floor.gz.bitPattern==p.gz.bitPattern else{throw Failure.invalidFloor}
        }
    }
    enum LoadPlan:Equatable {
        /// Original source early return: normalAccel=0 and launch=0.
        case clear
        /// Source positive curvature channel only, launch=0.
        case ramp(normalAccel:Double)
        /// Caller uses EXISTING terrain path, including real forward/back
        /// source queries and existing launch gates. No new permission.
        case existingTerrain
    }
    enum Surface:Equatable {case constructed,existingStreetTerrain}
    struct LoadPreparation:Equatable {
        let plan:LoadPlan
        let surface:Surface
    }
    /// travelSpeed is calculated by the existing qualified V8-style
    /// travelSpeed(mx,mz) helper once in CityVehicleSupport.load, not guessed
    /// from speedometer, body heading, absolute longitudinal speed or libc
    /// hypot. No second motion model.
    static func groundLoad(_ body:Body,floor:FinalFloor,witness:RampPhaseWitness,travelSpeed:Double,
                           admittedOwnerID:Int,floorRampIDs:[Int])throws->LoadPreparation {
        try check(body,floor,witness,admittedOwnerID:admittedOwnerID,floorRampIDs:floorRampIDs,settled:false)
        // Candidate verifies the separately supplied speed is from this
        // actual body and the same bounded source norm (existing
        // CityVehicleSupportReference.travelSpeed, V8 FastMathHypot, BSD
        // project licence native/ios/core/physics/math/V8-LICENSE.txt).
        // In integration the
        // existing reference helper may be made shared rather than duplicated.
        let a=abs(body.mx),b=abs(body.mz),m=max(a,b)
        let expectedSpeed:Double
        if m==0 { expectedSpeed=0 }
        else { let u=a/m,v=b/m;expectedSpeed=sqrt(u*u+v*v)*m }
        guard travelSpeed.isFinite,travelSpeed.bitPattern==expectedSpeed.bitPattern
        else{throw Failure.invalidSpeed}
        let surface:Surface=(floor.hasStructure || floor.rampID != nil) ? .constructed:.existingStreetTerrain
        if body.airborne || travelSpeed<4 || (floor.hasStructure && floor.rampID==nil){
            return .init(plan:.clear,surface:surface)
        }
        if let id=floor.rampID {
            guard CitySourceRampData.ramps.indices.contains(id) else{throw Failure.rampMismatch}
            let r=CitySourceRampData.ramps[id],q=body.mz/r.length
            let normal=r.height*1.72*(q*q)
            guard normal.isFinite,normal>=0 else{throw Failure.invalidBody}
            return .init(plan:.ramp(normalAccel:normal),surface:surface)
        }
        return .init(plan:.existingTerrain,surface:surface)
    }
    struct PatchMemory:Equatable {
        let words:[UInt32]
        let ready:Bool
        let quiet:Double
    }
    enum WheelPlan:Equatable {
        /// Original clear() only: retain all four previous Float32 words,
        /// reset ready and quiet. No body edits, no curb samples or impulse.
        case clearKeepingWords(PatchMemory)
        /// Delegate unchanged original four-patch path with same history,
        /// real leased terrain/curb sampling, effects validation and commit.
        case existingTerrain
    }
    static func wheelPreparation(_ body:Body,floor:FinalFloor,witness:RampPhaseWitness,memory:PatchMemory,
                                 admittedOwnerID:Int,floorRampIDs:[Int])throws->WheelPlan {
        try check(body,floor,witness,admittedOwnerID:admittedOwnerID,floorRampIDs:floorRampIDs,settled:true)
        guard memory.words.count==4,memory.words.allSatisfy({Float(bitPattern:$0).isFinite}),
              memory.quiet.isFinite,(0...1_000_000_001).contains(memory.quiet)else{throw Failure.invalidMemory}
        if body.airborne || floor.hasStructure || floor.rampID != nil{
            return .clearKeepingWords(.init(words:memory.words,ready:false,quiet:0))
        }
        return .existingTerrain
    }
}
