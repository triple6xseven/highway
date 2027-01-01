import Foundation
@main struct ShapeChecks {
    enum Failure:Error{case negative(String)}
    @MainActor static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let physical=root.appendingPathComponent("CityHeliosPhysicalAssetsX44",isDirectory:true)
        let a=try CityTileArchive(data:Data(contentsOf:physical.appendingPathComponent(CityExpandedScopeSeal.combined41.leaf)),scope:.qualifiedAsterionCombinedX47,heightRoot:root.appendingPathComponent("CityFullHeightStoreV1",isDirectory:true))
        let owner=try CityStreetResponseOwner(archive:a,referenceTrig:.node24LinuxX64)
        for id in [1906,1907,1910,1911,3864,3865] {
            let q=a.streetCollider(id)!,lease=owner.begin(),tile=try CityTileGrid.owner(q.x,q.z)
            guard try owner.admit([tile],lease:lease) != nil else{throw Failure.negative("admit")}
            let spin=tile==205 ? Double.pi/2:0.0
            let support=CitySupportVehicleBody(x:q.x,z:q.z,altitude:q.y,mx:0,mz:-10,v:10,vx:0,azimuth:spin,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false)
            let moving=CityStreetVehicleBody(support:support,yawRate:0,airY:0),before=try owner.snapshot(lease:lease)
            var stopped=moving;stopped.support.v=0;stopped.support.mz=0
            let clear=try owner.prepare(stopped,time:1,lease:lease);guard clear.receipt.effects.isEmpty else{throw Failure.negative("stationary contact")}
            do{_=try owner.prepare(moving,time:1,lease:lease);throw Failure.negative("actual unsupported prop accepted \(id)")}
            catch CityStreetResponseError.unsupportedSite(let actual){guard actual==id else{throw Failure.negative("wrong prop \(id): \(actual)")}}
            guard try owner.snapshot(lease:lease)==before else{throw Failure.negative("failed candidate mutated history")}
            // Same owner lease can commit the previously valid no-motion candidate after failed proposal.
            _=try owner.commit(clear,lease:lease);guard owner.retire(lease)else{throw Failure.negative("retire")}
        }
        let contact=try CityContactOwner(archive:a),cl=contact.begin();_=try contact.admit([172],lease:cl)
        let floor=try contact.floor(x:202,z:63,altitude:0.36,lease:cl)
        guard floor.kind == .pool(4),try contact.stockWallContact(serial:1262,x:202,z:63,altitude:floor.y,azimuth:0,lease:cl) != nil else{throw Failure.negative("source pool/post query")}
        let wall=try CityGroundedWallResponseOwner(archive:a),wl=wall.begin();_=try wall.admit([172],lease:wl)
        let body=CityWallBody(x:202,z:63,altitude:floor.y,mx:0,mz:0,azimuth:0,s:0,yawRate:0,rollRate:0,pitchRate:0,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0)
        do{_=try wall.candidate(.init(body:body,history:.fresh),previousY:floor.y,lease:wl);throw Failure.negative("unqualified pool4 wall accepted")}
        catch CityWallError.inconsistentGround{}
        guard wall.retire(wl),contact.retire(cl) else{throw Failure.negative("wall retire")}
        print("ASHLEY_CITY_SCOPE41_ACTUAL_SHAPE_NEGATIVE_PASS crateCone=6 exactContact=true failedPreparationAtomic=true pool4WallRefused=true actualPoolPostOverlap=true unitProbeNotGameplay=true")
    }
}
