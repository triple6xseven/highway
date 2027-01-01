import Foundation
@testable import City152

@MainActor extension CheckBoundary {
    static func contactChecks(_ archive:CityTileArchive)throws{
        let contact=try CityContactOwner(archive:archive,capacity:4),lease=contact.begin(),ids=[151,152,169,170]
        let w=try need(contact.admit(ids,lease:lease),"failed actual footprint")
        let x = -114.92900347487631,z=8.84514789085763,user=try contact.floor(x:x,z:z,altitude:5.292413666999181,lease:lease),distance=try w.streetDistance(x:x,z:z)
        try test(user.kind == .terrain && user.y==5.292413666999181 && user.gx == -0.04689957518476806 && user.gz==0.12617259107191625 && distance==5.0709965251236895,"logged iPhone floor/gradient/street distance")
        let reads=archive.seekReads
        for _ in 0..<1024{let q=try contact.floor(x:x,z:z,altitude:user.y,lease:lease);try test(q==user,"unstable floor")}
        do{_=try contact.admit([152,153],lease:lease);throw Failure.check("owner153 admitted")}catch CityTileError.invalidWindow{}
        try test(archive.seekReads==reads && contact.accepts(w) && w.tileIDs==ids,"cross tile refusal changed live window or I/O")
        func unsupportedFloor(_ x:Double,_ z:Double,_ altitude:Double)throws{
            do{_=try contact.floor(x:x,z:z,altitude:altitude,lease:lease);throw Failure.check("unqualified nonterrain support accepted at \(x),\(z)")}catch CityContactError.unsupportedScope{}
        }
        let checkpoint=try CityCheckpointKernel(archive:archive,referenceTrig:.node24LinuxX64)
        try checkpoint.admitRampClearPoint(-0.71,-80)
        do{try checkpoint.admitRampClearPoint(-0.69,-80);throw Failure.check("Sunrise checkpoint envelope admitted")}catch CityCheckpointError.unsupportedScope{}
        try unsupportedFloor(-1.59,-80,0) // Wall prefilter wider than stop prefilter.
        try test(try contact.floor(x:-1.61,z:-80,altitude:0,lease:lease).kind == .terrain,"narrow wall guard overreaches")
        try test(try contact.floor(x:-1.59,z:-52,altitude:0,lease:lease).kind == .terrain,"narrow station guard overreaches")
        let scope=try CityHeliosAdmission.Scope(archive:archive)
        let outside=CityHeliosAdmission.routeStopFootprint(x:-8.8,z:-80,current:[152],scope:scope)
        try test(outside.missing==[153] && outside.owner==152,"Sunrise neighbour must stay closed")
        try unsupportedFloor(-54,-94,0.40) // Basin, outside every post.
        let statics=[379,1257,1258,1259,1260,1261]
        for id in statics{
            let o=try need(archive.staticCollider(id),"absent source static")
            try unsupportedFloor(o.x,o.z,o.top)
            let raw=try contact.stockWallContact(serial:id,x:o.x,z:o.z,altitude:o.y+0.1,azimuth:0,lease:lease)
            try test(raw?.serial==id,"unrepresented narrowphase \(id)")
        }
        let wall=try CityGroundedWallResponseOwner(archive:archive,capacity:4,referenceTrig:.node24LinuxX64),wallLease=wall.begin()
        _=try wall.admit(ids,lease:wallLease)
        let tower=try need(archive.staticCollider(379),"tower")
        let tx=tower.x-tower.w*0.5-0.8,tz=tower.z,ty=try w.baseHeight(x:tx,z:tz)
        let state=CityWallState(body:.init(x:tx,z:tz,altitude:ty,mx:5,mz:0,azimuth:0,s:15,yawRate:0,rollRate:0,pitchRate:0,airV:0,airborne:false,reverse:false,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0),history:.fresh)
        do{_=try wall.candidate(state,previousY:ty,lease:wallLease);throw Failure.check("tower face accepted")}catch CityWallError.unsupportedCollider(379){}
        try test(wall.retire(wallLease),"wall retire")
        let props=[22,23,24,25,2705,2706,2707,2708,2709,2710,2711,2712,2713,2714,2715,2716,2717,5971,5972,5973,6560,6563,6565,6568,6571,9642,9643,9644,11235]
        let street=try CityStreetResponseOwner(archive:archive,capacity:4,referenceTrig:.node24LinuxX64),sl=street.begin()
        _=try street.admit(ids,lease:sl)
        var refused=Set<Int>()
        for id in props {
            let o=try need(archive.streetCollider(id),"absent source street prop")
            try test(archive.scope.extraSeal?.refusesStreetContact(id:id,kind:o.kind)==true && !CityLightPropContactSeal.accepts(id:id,kind:o.kind),"new contact silently entitled")
            let body=CityStreetVehicleBody(support:.init(x:o.x,z:o.z,altitude:o.y,mx:0,mz:-12,v:12,vx:0,azimuth:0,airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false),yawRate:0,airY:0)
            do{_=try street.tick(body,time:2,lease:sl);throw Failure.check("street prop accepted \(id)")}
            catch CityStreetResponseError.unsupportedSite(let first){
                // First in actual source order may precede the target in overlapping footprints.
                try test(props.contains(first),"refusal on unrelated prop \(id)->\(first)");refused.insert(first)
            }
            if id==2713 {
                // Its centre also touches preceding table2712. Move the query 0.8 m toward
                // the far edge of the source board so the board becomes its own first hit.
                var atBoard=body;atBoard.support.z+=0.8
                do{_=try street.tick(atBoard,time:2,lease:sl);throw Failure.check("board2713 accepted")}
                catch CityStreetResponseError.unsupportedSite(2713){refused.insert(2713)}
            }
            try test(try street.snapshot(lease:sl)==CityStreetHistory(),"refusal mutated street ledger")
        }
        try test(refused==Set(props),"not all source-local first-hit guards exercised")
        try test(street.retire(sl) && contact.retire(lease) && !contact.accepts(w),"stale receipt")
        do{_=try contact.floor(x:x,z:z,altitude:user.y,lease:lease);throw Failure.check("stale queried")}catch CityContactError.inactiveOwner{}
        print("NATIVE_152_GUARDS_PASS actualDeviceFloor=\(user.y) staticTopGuards=6 poolGuard=1 rawNarrowphases=6 groundedTowerFaceGuard=379 propCenterRefusals=29 distinctFirstSites=\(refused.sorted()) repeatedQueryReads=0 unsafe153Refused=true staleLeaseRefused=true sunriseWallAndStopBoundariesRefused=true")
    }
}
@MainActor extension CheckBoundary {
    static func inventory(_ root:URL,_ archive:CityTileArchive)throws{
        let palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:root.appendingPathComponent("CityPopulationAssetsV1/PalmCityPlacements.json")),archive:archive)
        let five:Set<Int>=[6560,6563,6565,6568,6571]
        try test(palms.matchesPhysicalArchive(archive) && palms.physicalIDs.count==31 && five.isSubset(of:palms.physicalIDs),"missing original palm binding")
        let placement=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements"))
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings"))
        let facades=try CityHeliosFacadeSupplement.loadAsterion(base:base,priorRoot:root.appendingPathComponent("CityAsterionFacadePrior"),asterionRoot:root.appendingPathComponent("CityAsterionFacades"))
        let n=placement.districts[152].count,hasFacade=facades.ranges.contains{$0.id==152}
        print("NATIVE_152_VISUAL_INVENTORY marks=\(n) hasSourceFacade=\(hasFacade) boundPhysicalPalms=\(palms.physicalIDs.count) newPalmRecords=5 existingDrawableDomainIncludes152=\(CityTileGrid.asterionSceneIDs.contains(152)) noNewScenePacket=true")
    }
}
