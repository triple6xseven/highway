import Foundation

/// Local original StreetState shelter ledger, separate from ordinary
/// 128-hit street queue. Value-only: a rejected collision cannot mutate
/// the committed history. No network, save, renderer or second clock.
struct CityShelterLedger:Equatable {
    struct Event:Equatable {
        let id:Int,at,x,z,vx,vz:Double
        let sound:String,seq:Int
    }
    struct Change:Equatable {
        let id:Int,at:Double,event:Event?,seq:Int
    }
    private(set) var events:[Event?]=Array(repeating:nil,count:7)
    private(set) var changes:[Change]=[]
    private(set) var revision=0
    var brokenIDs:[Int]{events.indices.filter{events[$0] != nil}}
    func hides(_ solid:CityStaticCollider)->Bool {
        guard solid.tapeBeachShelter==true,let id=solid.shelterId,events.indices.contains(id) else{return false}
        return events[id] != nil
    }
    /// Exact authored static member; only the admitted Asterion shade3
    /// can be supplied by the new sealed archive. The source callback
    /// receives pre-impact velocity and actual positive normal speed.
    mutating func fracture(_ solid:CityStaticCollider,time:Double,normalSpeed:Double,vx:Double,vz:Double)throws->Event? {
        guard solid.tapeBeachShelter==true,solid.shelterId==3,(1172...1180).contains(solid.serial),
            time.isFinite,time>=0,normalSpeed.isFinite,vx.isFinite,vz.isFinite else{throw CityFacadeDynamicError.history}
        let maximum=max(abs(vx),abs(vz))
        let total=maximum==0 ? 0:sqrt((vx/maximum)*(vx/maximum)+(vz/maximum)*(vz/maximum))*maximum
        guard events[3]==nil,normalSpeed>=14.5,total>=14.5 else{return nil}
        guard revision<Int.max else{throw CityFacadeDynamicError.history}
        let e=Event(id:3,at:time,x:solid.x,z:solid.z,vx:vx,vz:vz,sound:"stone",seq:revision+1)
        try remember(id:3,time:time,event:e);return e
    }
    /// Source invokes on the existing StreetState half-second maintenance
    /// gate. Solo-local only; no remote restoration proof is implied.
    mutating func restore(time:Double,x:Double,z:Double)throws {
        guard time.isFinite,time>=0,x.isFinite,z.isFinite else{throw CityFacadeDynamicError.history}
        for shade in CityFacadeDynamic.Shade.source {
            if let event=events[shade.id],time-event.at>=48,
                !(abs(CityTileGrid.wrap(x-shade.x))<14 && abs(CityTileGrid.wrap(z-shade.z))<16){
                try remember(id:shade.id,time:time,event:nil)
            }
        }
    }
    private mutating func remember(id:Int,time:Double,event:Event?)throws {
        guard events.indices.contains(id),revision<Int.max,
              changes.last.map({time >= $0.at}) ?? true else{throw CityFacadeDynamicError.history}
        revision+=1;events[id]=event
        changes.append(.init(id:id,at:time,event:event,seq:revision))
        let same=changes.indices.filter{changes[$0].id==id}
        if same.count>8{changes.remove(at:same[0])}
    }
}
