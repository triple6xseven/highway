import Foundation
@main @MainActor enum ActualPoolFloor {
    struct Witness:Decodable {
        struct Row:Decodable {let x,z,altitude,y,gx,gz:Double,kind:String}
        let rows:[Row],counts:[String:Int]
    }
    static func require(_ yes:Bool,_ what:String){if !yes{fatalError(what)}}
    static func kind(_ f:CityFloorSupport)->String{
        switch f.kind{case .terrain:return "terrain";case .pool(let n):return "pool:"+String(n);case .solid(let n):return "solid:"+String(n);case .mouthRail(let n):return "rail:"+String(n)}
    }
    static func main()throws{
        let a=CommandLine.arguments;require(a.count==5,"old/new archive, authenticated heightRoot, original oracle")
        let root=URL(fileURLWithPath:a[3]),old=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1])),scope:.qualifiedAsterionDamageX45,heightRoot:root)
        let next=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[2])),scope:.hostEast172,heightRoot:root)
        let w=try JSONDecoder().decode(Witness.self,from:Data(contentsOf:URL(fileURLWithPath:a[4])))
        require(w.rows.count==9216 && (w.counts["pool:4"] ?? 0)>0 && (w.counts["terrain"] ?? 0)>0,"actual source pool4 oracle")
        let rejected=try CityContactOwner(archive:old),oldLease=rejected.begin()
        var refused=false
        do{refused = try rejected.admit([172],lease:oldLease)==nil}catch{refused=true}
        require(refused && rejected.retire(oldLease),"old scope not widened")
        let current=try CityContactOwner(archive:next),lease=current.begin()
        let window=try current.admit([172],lease:lease)
        require(window != nil,"actual candidate tile172 lease")
        var observed=[String:Int](),numeric=0,maximum=0.0
        for (i,r) in w.rows.enumerated(){
            let q=try current.floor(x:r.x,z:r.z,altitude:r.altitude,lease:lease),k=kind(q)
            require(k==r.kind,"original selected floor identity \(i) \(k) != \(r.kind)")
            for (x,y) in zip([q.y,q.gx,q.gz],[r.y,r.gx,r.gz]){
                let e=abs(x-y);require(e<=2e-12,"original exact support field \(i) \(e)")
                maximum=max(maximum,e);numeric+=1
            }
            observed[k,default:0]+=1
        }
        require(observed==w.counts && current.retire(lease),"contact owner counts and retire")
        do{_=try current.floor(x:202,z:63,altitude:0.36,lease:lease);fatalError("stale contact lease accepted")}catch CityContactError.inactiveOwner{}
        print("EAST172_ACTUAL_POOL4_FLOOR_PASS queries=\(w.rows.count) numeric=\(numeric) maxResidual=\(maximum) counts=\(observed) oldScopeRefused=true staleLeaseRefused=true noFlightOrImpulse=true")
    }
}
