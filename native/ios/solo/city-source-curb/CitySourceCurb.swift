import Foundation

/// Pure pinned curb geometry oracle. No route, wheel, tile, material, physics,
/// rendering or lease activation. Caller MUST first authenticate the current
/// source tile/window itself; supplied owner ID is a guard, not a capability.
/// Unpaved and open mouths correctly return 0; this is NOT a qualification
/// of loose/ridge/dirt, floor, wall, ramp or terrain-sampling behavior.
enum CitySourceCurb {
    struct TileRule: Equatable {
        let paved,trail:Bool
        let gateDirection:Int
    }
    private static let verified:Bool = {
        let flags=CitySourceCurbData.flags
        let allowed:Set<UInt8>=[0,1,2,3,4,5,6,7,8,9,10,11]
        return CityTileGrid.sourceRevision==CitySourceCurbData.sourceRevision &&
               CityTileGrid.sourceTree==CitySourceCurbData.sourceTree &&
               CityTileGrid.block==120 && CityTileGrid.half==1080 && CityTileGrid.world==2160 &&
               CityTileGrid.columns==18 && flags.count==324 &&
               flags.allSatisfy{allowed.contains($0)} &&
               CityArchiveDigest.hex(Data(flags))==CitySourceCurbData.flagsSHA256
    }()
    static func qualify()throws{
        guard verified else{throw CityTileError.unsupportedSource}
    }
    static func rule(ownerID:Int)throws->TileRule {
        try qualify()
        guard CitySourceCurbData.flags.indices.contains(ownerID)else{throw CityTileError.invalidIdentity}
        let f=CitySourceCurbData.flags[ownerID]
        return .init(paved:f&1 != 0,trail:f&2 != 0,gateDirection:f&4 != 0 ? 1:(f&8 != 0 ? -1:0))
    }
    private static func check(_ x:Double,_ z:Double,_ admittedOwnerID:Int)throws{
        try qualify()
        guard try CityTileGrid.owner(x,z)==admittedOwnerID else{throw CityTileError.invalidMembership}
    }
    static func curbHeight(x:Double,z:Double,admittedOwnerID:Int)throws->Double{
        try check(x,z,admittedOwnerID)
        // Keep original direct coordinate arithmetic (curbs.js wraps the tile
        // centre, NOT the incoming patch coordinate, before source lookups).
        let block=CityTileGrid.block,u=floor(x/block)*block+block*0.5,v=floor(z/block)*block+block*0.5
        let dx=abs(x-u),dz=abs(z-v),d=max(dx,dz),s=min(dx,dz)
        let edge=CitySourceCurbData.edge,face=CitySourceCurbData.face,lip=CitySourceCurbData.lip,
            back=CitySourceCurbData.back,end=CitySourceCurbData.end,rise=CitySourceCurbData.rise,low=CitySourceCurbData.low
        if d>edge || d<back-1 || s>end{return 0}
        // Well inside an actual curb ring, point and authored centre must
        // belong to the same tile. Verify before selecting its paving policy.
        let centre=try CityTileGrid.owner(CityTileGrid.wrap(u),CityTileGrid.wrap(v))
        guard centre==admittedOwnerID else{throw CityTileError.invalidMembership}
        let r=try rule(ownerID:centre)
        if !r.paved{return 0}
        let sign=v-z>0 ? 1:(v-z<0 ? -1:0)
        if dx<end/4 && (r.trail || (r.gateDirection != 0 && r.gateDirection==sign)){return 0}
        let high=low+(rise-low)*min(1,(end-s)*8/end)
        if d>face{return high*(edge-d)/(edge-face)}
        if d>lip{return high-0.012*(face-d)/(face-lip)}
        if d>back{return high*0.42+(high*0.58-0.012)*(d-back)/(lip-back)}
        return high*0.42*(d-back+1)
    }
    private static func jsRound(_ n:Double)->Double{
        let lo=floor(n)
        return n-lo<0.5 ? lo:lo+1
    }
    /// This is deliberately the source grid-band conservative early-out,
    /// not actual road distance, trail distance or curb-material membership.
    /// Even on unpaved or gate tiles it may conservatively require sampling.
    static func tyresNearCurb(x:Double,z:Double,wheelbase:Double,track:Double,frontWeight:Double,admittedOwnerID:Int)throws->Bool{
        try check(x,z,admittedOwnerID)
        guard wheelbase.isFinite,track.isFinite,frontWeight.isFinite,(0...120).contains(wheelbase),wheelbase>0,
              (0...120).contains(track),track>0,(0...1).contains(frontWeight)
        else{throw CityTileError.invalidGeometry}
        let block=CityTileGrid.block
        let reach=track*0.5+wheelbase*max(frontWeight,1-frontWeight)+1e-8
        let path=min(abs(x-block*jsRound(x/block)),abs(z-block*jsRound(z/block)))
        return path+reach>=block*0.5-CitySourceCurbData.edge && path-reach<=block*0.5-CitySourceCurbData.back+1
    }
}
