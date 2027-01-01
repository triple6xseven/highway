import Foundation

/// Entirely native recomputation of the exact source-authored, seed 668,
/// stock car 31, clear Sunrise jump digital tape, through first touchdown.
/// No live City Stage or controls grant; other input, dynamic contact,
/// world admission, camera and user-facing feature flags stay outside.
@MainActor final class CitySunriseRouteCandidate {
    typealias Archive=CitySunriseSupportArchive
    typealias State=CityAuthoredRampFlightCandidate.Snapshot
    struct Token:Equatable{fileprivate let identity:UUID}
    struct Receipt {
        let next:State,road:CityRampForcePhase.RoadWitness,force:CityRampForcePhase.Candidate
        let nextQuery:CityCenteredRampFlight.Floor,priorQuery:CityCenteredRampFlight.Floor
        let queryX,queryZ,queryAltitude:Double
        let ownerIDs:[Int],heightBytes,sourceBytes:Int,windowChanged:Bool,wheelCleared:Bool
    }
    let token=Token(identity:UUID())
    private let archive:Archive,force:CityAuthoredRampForceTransaction
    private var window:Archive.Window?,active=true
    private(set) var maxResidentOwners=0,windowChanges=0
    private(set) var wheelReady=false,wheelQuiet=0.0
    var snapshot:State{force.snapshot}
    var memory:CityRampForcePhase.Memory{force.memory}
    var ownerIDs:[Int]{window?.ownerIDs ?? []}
    static let sourceCommand=PassAssistCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)
    init(archive:Archive)throws{
        self.archive=archive
        let w=try archive.prepare(x:archive.spawn.x,z:archive.spawn.z)
        force=try .init(spawn:archive.authoredSpawn(window:w))
        window=w;maxResidentOwners=w.ownerIDs.count
    }
    func retire(_ requested:Token)->Bool{
        guard active,requested==token,force.retire(force.token)else{return false}
        active=false;window=nil;return true
    }
    private func clearRampWalls(previous:State,next:State)throws {
        let p=next.pose,alt=next.vertical.altitude
        for r in CitySourceRampData.ramps where r.name != "Lift"{
            if previous.ground.rampID==r.id || next.ground.rampID==r.id{continue}
            let across=abs(p.x-r.x),width=r.width*0.5
            if across>width+3.6{continue}
            let dir=Double(r.direction),s=dir*(p.z-r.z)
            if s < -3.6-0.07 || s>r.length+3.6{continue}
            if s>=r.length && across<=width && p.mz*dir<0 && abs(p.mx)<=abs(p.mz){continue}
            let h=(alt+0.035-r.base)/r.height
            if h>=1{continue}
            let t=h>0 ? (sqrt(0.14*0.14+4*0.86*h)-0.14)/(2*0.86):0
            let lower=r.length*(1-max(0,min(1,t)))
            // A real source shell could now be passed to walls(). This clean
            // centered lane has no qualified solver for its impulse/contact.
            if lower > -0.07{throw Archive.Failure.unsupportedRampWall}
        }
    }
    /// A single synchronous prepare→commit. The caller cannot supply floor,
    /// terrain/road, native post-force numbers, world pose or cached owner ID.
    /// All mutations of the committed history/window happen after validation.
    func step(command:PassAssistCommand,token requested:Token)throws->Receipt {
        let before=force.snapshot
        guard active,requested==token,before.tick<996,command==Self.sourceCommand,let oldWindow=window else{throw Archive.Failure.sequence}
        let p=before.pose,newWindow=try archive.prepare(x:p.x,z:p.z,previous:oldWindow)
        let road=try archive.road(before,window:newWindow),prior=before.ground
        var query:(CityCenteredRampFlight.Motion,Double,CityCenteredRampFlight.Floor)?
        let prepared=try force.prepare(tick:before.tick+1,time:before.time+CityCenteredRampFlight.step,command:command,
                                       external:road,next:prior,token:force.token,resolveNext:{m,a in
            let f=try self.archive.floor(x:m.x,z:m.z,altitude:a,window:newWindow).flightFloor()
            query=(m,a,f);return f
        })
        guard let (motion,altitude,next)=query,next==prepared.next.ground else{throw Archive.Failure.stale}
        // Static and ramp-wall no-contact envelope, never a fake impulse.
        guard try archive.clearStaticEnvelope(snapshot:prepared.next,window:newWindow)else{throw Archive.Failure.unsupportedStaticWall}
        try clearRampWalls(previous:before,next:prepared.next)
        // The real source WheelContact.update two no-sampling paths for this
        // clean tape. Its zero-valued 4 Float32 patches are never written.
        let q=prepared.next,profile=PassSuspensionData.profiles[31]
        let clears=q.vertical.airborne || q.ground.structureSerial != nil || q.ground.rampID != nil
        if !clears {
            let id=try CityTileGrid.owner(q.pose.x,q.pose.z)
            guard newWindow.ownerIDs.contains(id),try !CitySourceCurb.tyresNearCurb(x:q.pose.x,z:q.pose.z,wheelbase:profile.wheelbase,track:profile.track,frontWeight:profile.frontWeight,admittedOwnerID:id) else{throw Archive.Failure.curb}
        }
        // This is a fixed source witness route, not a permission to skip
        // live traffic/street/recovery/mission checks. Leaving the original
        // centered corridor is explicitly forbidden here. Source original
        // oracle separately verifies no dynamic contact for the exact tape.
        guard abs(q.pose.x-archive.spawn.x)<0.001,q.pose.z >= archive.spawn.z,q.pose.z<140 else{throw Archive.Failure.sequence}
        let swapped=newWindow.ownerIDs != oldWindow.ownerIDs
        let updated=try force.commit(prepared,token:force.token)
        // No fallible work after physical force commit. Candidate owner set
        // and wheel bookkeeping change at the same isolated transaction.
        window=newWindow;if swapped{windowChanges+=1};maxResidentOwners=max(maxResidentOwners,newWindow.ownerIDs.count)
        if clears{wheelReady=false;wheelQuiet=0}else{wheelReady=true}
        return .init(next:updated,road:road,force:prepared.forces,nextQuery:next,priorQuery:prior,
                     queryX:motion.x,queryZ:motion.z,queryAltitude:altitude,ownerIDs:newWindow.ownerIDs,
                     heightBytes:newWindow.heightBytes,sourceBytes:newWindow.sourceBytes,windowChanged:swapped,wheelCleared:clears)
    }
}
