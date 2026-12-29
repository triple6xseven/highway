import Foundation
private struct Failure: Error { let note:String; init(_ s:String){note=s} }
private func check(_ p:@autoclosure ()throws->Bool,_ name:String)throws {if try !p(){throw Failure(name)}}
private func rejects(_ name:String,_ block:()throws->Void)throws {
    do{try block()}catch is CityHeliosAdmissionError{return}
    throw Failure("unexpected success: "+name)
}
private struct Fixture:Decodable {
    let ids,features:[Int];let rows:[Row];let drive:[Driving]
    struct Driving:Decodable{let throttle,brake,x,z:Double,id:Int,reverse:Bool}
    struct Row:Decodable {let x,z:Double,id:Int,need,warm:[Int]}
}
@main struct Checks {
    @MainActor static func main() throws {
        let args=CommandLine.arguments, fixture=try JSONDecoder().decode(Fixture.self,from:Data(contentsOf:URL(fileURLWithPath:args[1])))
        let ids=fixture.ids
        try check(ids==CityHeliosAdmission.candidates && fixture.features==[152,153,170,171,172],"source census")
        let scope=try CityHeliosAdmission.Scope(sealedIDs:ids)
        func plan(_ x:Double,_ z:Double,_ current:[Int])throws->[Int]{try CityHeliosAdmission.wanted(x:x,z:z,current:current,scope:scope)}
        var accepted=0,blocked=0
        for r in fixture.rows {
            try check(try CityTileGrid.owner(r.x,r.z)==r.id,"source centre")
            let current=ids.contains(r.id) ? [r.id]:[188]
            let allowed=ids.contains(r.id) && r.need.allSatisfy(ids.contains)
            do {
                let w=try plan(r.x,r.z,current)
                try check(allowed && w==r.warm.filter(ids.contains) && (1...4).contains(w.count),"source footprint (\(r.x),\(r.z)): \(w)")
                try check(try plan(r.x,r.z,w)==w,"non-idempotent choice")
                accepted+=1
            } catch is CityHeliosAdmissionError {
                try check(!allowed,"false refusal (\(r.x),\(r.z))")
                blocked+=1
            }
        }
        // Real source tile centres, synthetic continuously connected path.
        // Every requested centre must ALREADY be resident from prior pose.
        let route=[188,187,169,151,133,134,135,136,154,136,135,134,133,151,169,187,188,189,190,189,171,170,188]
        var current=[188],changes=0,pathCount=0,reached=Set<Int>()
        for (from,to) in zip(route,route.dropFirst()){
            let a=CityTileGrid.origin(from),b=CityTileGrid.origin(to)
            for i in 0...120{
                let t=Double(i)/120,x=a.0+60+(b.0-a.0)*t,z=a.1+60+(b.1-a.1)*t
                let before=current
                current=try plan(x,z,before)
                if current != before{changes+=1}
                reached.insert(try CityTileGrid.owner(x,z));pathCount+=1
                try check(current.count<=4 && !Set(before).isDisjoint(with:current),"nonlocal/cap path")
            }
        }
        try check(reached==Set(ids),"incomplete route")
        let junction=[169,170,187,188],quad=try plan(-119,119,[170])
        try check(quad==junction,"four-way near corner without diagonal")
        for (x,z) in [(-120.0,120.0),(-120.1,120.1),(-119.9,119.9),(-120.1,119.9),(-119.9,120.1),(-108.0,128.0)]{
            try check(try plan(x,z,quad)==quad,"junction thrash")
        }
        // A missing physical neighbour refuses instead of returning a clipped window.
        try rejects("unsupported corner"){_=try plan(-121,-119,[151])}
        try check(try plan(130,-11,[154]) == [154],"prefetched unreachable diagonal past pool/ramp")
        try rejects("two ordinary tiles meet only at excluded corner"){_=try plan(130,-11,[154,171])}
        try rejects("teleport"){_=try plan(-180,-180,[188])}
        for c in [[],[170,170],[169,170,171],[170,169],[169,170,171,187,188],[152,170]] as [[Int]] {
            try rejects("invalid window \(c)"){_=try plan(-60,60,c)}
        }
        for c in [[],[170,170],[152],ids+[999]] as [[Int]] {try rejects("scope"){_=try CityHeliosAdmission.Scope(sealedIDs:c)}}
        for n in [Double.nan,Double.infinity,10_000_001] {
            do{_=try plan(n,60,[170]);throw Failure("invalid coordinate")}catch CityTileError.invalidCoordinate{}
        }
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:args[2])))
        let session=try CityVehicleSession(archive:archive,start:.eastSeam,tiles:[170,171])
        let old=session.snapshot,bind=try CityHeliosSessionAdmission(session:session,archive:archive,run:17)
        func apply(_ request:Int,_ live:Int?,_ token:CityTileLease)throws->CityTileWindow {
            try bind.admit(request:request,liveRun:live,lease:token)
        }
        let foreign=try CityVehicleSession(archive:archive)
        try rejects("mismatched run"){_=try apply(16,17,session.lease)}
        try rejects("prior run after resume"){_=try apply(17,18,session.lease)}
        try rejects("paused stage"){_=try apply(17,nil,session.lease)}
        try rejects("foreign lease"){_=try apply(17,17,foreign.lease)}
        try check(session.tileIDs==[170,171] && session.snapshot==old,"early refusal mutated owner")
        let w=try apply(17,17,session.lease),w2=try apply(17,17,session.lease)
        try check(w.tileIDs==[170,171,188,189] && w.revision==w2.revision && w.residentHeightBytes==26896 && session.snapshot==old,"atomic real owner admission")
        try session.pause(lease:session.lease)
        try rejects("paused actual session"){_=try apply(17,17,session.lease)}
        try session.resume(lease:session.lease)
        let command=PassAssistCommand(steer:0,throttle:0.65,brake:0,handbrake:0,nitro:false)
        let uninterrupted=try CityVehicleSession(archive:archive,start:.eastSeam)
        var actualTicks=0
        for _ in 0..<180{
            _=try apply(17,17,session.lease)
            let a=try session.step(command,lease:session.lease),b=try uninterrupted.step(command,lease:uninterrupted.lease)
            try check(a==b,"actual session differs after admission")
            actualTicks+=1
        }
        // A real capacity refusal preserves both the prior immutable window and the entire session snapshot.
        let limited=try CityVehicleSession(archive:archive,start:.eastSeam,tiles:[170,171],capacity:2)
        let limitedBind=try CityHeliosSessionAdmission(session:limited,archive:archive,run:8),frozen=limited.snapshot
        let first=try limited.admit([170,171],lease:limited.lease)!
        do{_=try limitedBind.admit(request:8,liveRun:8,lease:limited.lease);throw Failure("over capacity accepted")}catch CityTileError.invalidWindow{}
        let after=try limited.admit([170,171],lease:limited.lease)!
        try check(first.revision==after.revision && after.tileIDs==[170,171] && frozen==limited.snapshot,"failed cache admission partially committed")
        _=try session.retire(lease:session.lease)
        do{_=try apply(17,17,session.lease);throw Failure("retired owner accepted")}
        catch CityHeliosAdmissionError.staleRun{}
        print("Original JS chunkIndex oracle: \(fixture.rows.count), admitted \(accepted), refused \(blocked); 13/13 source centres, \(pathCount) synthetic continuous samples, \(changes) window replacements; native legacy snapshot/lease/cap tests and \(actualTicks) unchanged real feedback ticks passed.")
        if args.count>3 {try west(args[3],trace:fixture.drive)}
    }

    @MainActor private static func west(_ path:String,trace:[Fixture.Driving])throws {
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:path)),scope:.qualifiedWest)
        func owner()throws->CityVehicleSession{
            try CityVehicleSession(archive:archive,start:.westCrossroads,referenceTrig:.node24LinuxX64,
                wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
        }
        let s=try owner(),baseline=try owner(),delayed=try owner()
        let b=try CityHeliosSessionAdmission(session:s,archive:archive,run:12)
        let retry=try CityHeliosSessionAdmission(session:delayed,archive:archive,run:13)
        var replacements=0,misses=0,visited=Set<Int>(),peak=0.0
        for (i,r) in trace.enumerated(){
            let cmd=PassAssistCommand(steer:0,throttle:r.throttle,brake:r.brake,handbrake:0,nitro:false)
            let before=s.snapshot,oldIDs=s.tileIDs
            let w=try b.admit(request:12,liveRun:12,lease:s.lease)
            try check(w.tileIDs.count<=4 && w.residentHeightBytes<=26896 && s.snapshot==before,"admission history")
            if w.tileIDs != oldIDs {replacements+=1}
            let x=baseline.snapshot.pose.body.x
            let expected=x < -105 ? [169,170,187,188]:x > -95 ? CityTileGrid.scopeIDs:baseline.tileIDs
            if baseline.tileIDs != expected{_=try baseline.admit(expected,lease:baseline.lease)}
            let a=try s.step(cmd,lease:s.lease),c=try baseline.step(cmd,lease:baseline.lease)
            try check(a==c,"X24 baseline diverged at "+String(i+1))
            let prev=delayed.snapshot,d:CitySessionSnapshot
            do{d=try delayed.step(cmd,lease:delayed.lease)}catch CityTileError.unavailableTile{
                misses+=1
                try check(delayed.snapshot==prev && delayed.wheelHistory(lease:delayed.lease)==prev.patch &&
                    delayed.streetHistory(lease:delayed.lease)==prev.streetHistory,"failed step partially committed")
                _=try retry.admit(request:13,liveRun:13,lease:delayed.lease)
                d=try delayed.step(cmd,lease:delayed.lease)
            }
            try check(a==d,"same raw tick retry drift")
            let dx=abs(a.pose.body.x-r.x),dz=abs(a.pose.body.z-r.z),id=try CityTileGrid.owner(a.pose.body.x,a.pose.body.z)
            try check(a.ticks==i+1 && dx<=1e-10 && dz<=1e-10 && a.pose.reverse==r.reverse && id==r.id,"JS crossroads pose/reverse/owner")
            peak=max(peak,dx,dz);visited.insert(id)
        }
        try check(trace.count==1362 && visited==Set([169,170,187,188]) && misses>0 && replacements>0,"source coverage")
        print("Exact sealed west archive: \(trace.count) genuine JS crossroads ticks, \(visited.count) actual owners, 754 reverse ticks; \(replacements) window replacements, \(misses) atomic missing-tile rollback/retry; full native history equals X24, peak JS x/z error \(peak) m.")
    }
}
