import Foundation

/// One exact source-owned rectangle, not a kind whitelist or active lease.
/// The typed north118 descriptor supplies raw source identity and flags;
/// this type handles pure source slab and point occupancy only. The existing
/// real wall narrowphase/pressure kernel is used for host probes separately.
struct CityNorthRectSource {
    enum Failure:Error {case source,invalid}
    let rule:CityNorth118Capabilities.StaticRule
    let record:CityFullStaticRecord
    init(catalogue:CityNorth118Capabilities,owned:CityNorth118Capabilities.VerifiedOwner,serial:Int)throws {
        let t=owned.source
        guard let q=try catalogue.staticReference(serial,from:t.id),q.owner==t.id,t.staticOwned.contains(serial),
              let b=t.staticRecords.first(where:{$0.serial==serial}),try q.matches(b) else{throw Failure.source}
        switch q.review {
        case .towerFacePrimitive,.ordinaryRectComponent,.flaggedRectPlacementSkip:break
        default:throw Failure.source
        }
        // Flags on these exact sceneProps alter only original prop placement
        // in blocks.insideSolid; they do not erase live solid/floor/wall.
        guard (q.review == .flaggedRectPlacementSkip)==(!q.flags.isEmpty) else{throw Failure.source}
        rule=q;record=b
    }
    func occupancy(x:Double,y:Double,z:Double,margin:Double=0,propPlacement:Bool=false)throws->Bool {
        guard [x,y,z,margin].allSatisfy(\.isFinite),(0...5).contains(margin)else{throw Failure.invalid}
        if propPlacement && rule.review == .flaggedRectPlacementSkip{return false}
        let b=record
        return y>b.y&&y<b.top&&abs(CityTileGrid.wrap(x-b.x))<b.w*0.5+margin&&abs(CityTileGrid.wrap(z-b.z))<b.d*0.5+margin
    }
    func floor(x:Double,z:Double,altitude:Double,prior:Double)throws->Double?{
        guard [x,z,altitude,prior].allSatisfy(\.isFinite)else{throw Failure.invalid}
        let b=record
        guard b.top>prior,b.top<=altitude+0.27,abs(CityTileGrid.wrap(x-b.x))<=b.w*0.5,
              abs(CityTileGrid.wrap(z-b.z))<=b.d*0.5 else{return nil}
        return b.top
    }
}
