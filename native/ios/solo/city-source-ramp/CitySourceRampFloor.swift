import Foundation

/// Original drive.js floor-ramp phase, isolated. Caller still owns the
/// current lease, admitted floorRamps, altitude, actual prior solid/mouth
/// witness, terrain gradient and later pool/Dawn/Parking finalizers.
/// This is a source-number oracle, NOT a new drivable district, ramp wall,
/// landing/flight or alternate contact solver.
enum CitySourceRampFloor {
    struct Ramp:Equatable {
        let id:Int,name:String
        let x,z,width,length,height,base:Double
        let direction:Int
    }
    struct Prior:Equatable {
        let y,gx,gz:Double
        /// Original positive/zero serial of earlier solid, including roof or
        /// mouth rail; independent of a later ramp selection. Nil = terrain.
        let structureSerial:Int?
    }
    struct Hit:Equatable {
        let rampID:Int
        let y,gz:Double
    }
    struct Snapshot:Equatable {
        let y,gx,gz:Double
        let structureSerial,rampID:Int?
    }
    private static let verified:Bool = {
        let a=CitySourceRampData.ramps,m=CitySourceRampData.memberships
        guard CityTileGrid.sourceRevision==CitySourceRampData.sourceRevision,
              CityTileGrid.sourceTree==CitySourceRampData.sourceTree,
              CityTileGrid.block==120,CityTileGrid.world==2160,CityTileGrid.half==1080,
              CityTileGrid.columns==18,a.count==7,m.count==12,
              m.keys.allSatisfy({(0..<324).contains($0)}) else{return false}
        var bytes=Data()
        bytes.reserveCapacity(a.count*56+324+a.count*2)
        func word(_ v:Double){var n=v.bitPattern.littleEndian;withUnsafeBytes(of:&n){bytes.append(contentsOf:$0)}}
        func integer(_ v:Int){var n=Int32(v).littleEndian;withUnsafeBytes(of:&n){bytes.append(contentsOf:$0)}}
        for (i,r) in a.enumerated(){
            guard r.id==i, [r.x,r.z,r.width,r.length,r.height,r.base].allSatisfy(\.isFinite),
                  abs(r.x)<=1080,abs(r.z)<=1080,(0...2160).contains(r.width),r.width>0,
                  (0...2160).contains(r.length),r.length>0,r.height>0,
                  (r.direction==1 || r.direction == -1) else{return false}
            integer(r.id);integer(r.direction)
            for d in [r.x,r.z,r.width,r.length,r.height,r.base]{word(d)}
        }
        for owner in 0..<324 {
            let ids=m[owner] ?? []
            guard ids.count<=a.count,Set(ids).count==ids.count,
                  ids.allSatisfy({a.indices.contains($0)}),
                  ids.sorted()==ids, m[owner]==nil || !ids.isEmpty else{return false}
            bytes.append(UInt8(ids.count));for id in ids{bytes.append(UInt8(id))}
        }
        return CityArchiveDigest.hex(bytes)==CitySourceRampData.sealSHA256
    }()
    static func qualify()throws{
        guard verified else{throw CityTileError.unsupportedSource}
    }
    /// Exact ordered list. No authorization to admit this numeric owner.
    static func expectedRampIDs(ownerID:Int)throws->[Int]{
        try qualify()
        guard (0..<324).contains(ownerID)else{throw CityTileError.invalidIdentity}
        return CitySourceRampData.memberships[ownerID] ?? []
    }
    /// Choose ramp after actual terrain and slab scan. This entry point
    /// allows retaining the original lazy gradient behavior: only sample
    /// terrain gradient when no ramp AND no structure wins.
    static func select(x:Double,z:Double,altitude:Double,priorY:Double,
                       admittedOwnerID:Int,floorRampIDs:[Int])throws->Hit?{
        try qualify()
        guard altitude.isFinite,(-100...500).contains(altitude),
              priorY.isFinite,(-100...500).contains(priorY)
        else{throw CityTileError.invalidGeometry}
        guard try CityTileGrid.owner(x,z)==admittedOwnerID else{throw CityTileError.invalidMembership}
        guard floorRampIDs == (try expectedRampIDs(ownerID:admittedOwnerID))else{throw CityTileError.invalidMembership}
        let a=CitySourceRampData.ramps
        var selected:Hit?,y=priorY
        for id in floorRampIDs {
            let r=a[id],l=Double(r.direction)*CityTileGrid.wrap(z-r.z)
            if l<0 || l>r.length || abs(CityTileGrid.wrap(x-r.x))>r.width*0.5{continue}
            // Curved painted deck: the source's remaining fraction from lip,
            // not station along the road centre or a straight-line interpolation.
            let t=min(1,max(0,1-l/r.length)),height=r.base+r.height*t*(0.14+0.86*t)
            if height>=y-0.02 && height<=altitude+0.68 {
                let grade = -Double(r.direction)*r.height*(0.14+1.72*t)/r.length
                selected = .init(rampID:id,y:height,gz:grade)
                y=height // exact source last-eligible ordering, not max-height reduction
            }
        }
        return selected
    }
    /// Compose an already evaluated authentic prior source gradient. This
    /// does not alter structureSerial, even when the ramp becomes slightly
    /// lower than that prior y within the original 0.02m tolerance.
    static func apply(x:Double,z:Double,altitude:Double,prior:Prior,
                      admittedOwnerID:Int,floorRampIDs:[Int])throws->Snapshot {
        guard prior.gx.isFinite,prior.gz.isFinite,abs(prior.gx)<=100,abs(prior.gz)<=100,
              prior.structureSerial.map({(0..<1369).contains($0) && prior.gx==0 && prior.gz==0}) ?? true
        else{throw CityTileError.invalidGeometry}
        let selected=try select(x:x,z:z,altitude:altitude,priorY:prior.y,
                                admittedOwnerID:admittedOwnerID,floorRampIDs:floorRampIDs)
        if let r=selected{return .init(y:r.y,gx:0,gz:r.gz,structureSerial:prior.structureSerial,rampID:r.rampID)}
        // Caller computed original gradient before this phase iff terrain;
        // selected solid uses 0/0. Keep exact prior binary data, including -0.
        return .init(y:prior.y,gx:prior.gx,gz:prior.gz,structureSerial:prior.structureSerial,rampID:nil)
    }
}
