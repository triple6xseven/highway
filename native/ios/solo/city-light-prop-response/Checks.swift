import Foundation
enum LightFail:Error{case mismatch(String)}
@main struct Checks {
    struct Hit:Decodable{let id,seq:Int;let sound:String;let at,vx,vz:Double;let vxNegZero,vzNegZero:Bool}
    struct History:Decodable{let active,queue:[Hit];let total,revision:Int;let audio:Hit?;let until:Double}
    struct Step:Decodable{let t:Double;let input,output:CityStreetVehicleBody;let expected:History;let newIDs:[Int]}
    struct Row:Decodable{let id,variant:Int;let steps:[Step]}
    struct Witness:Decodable{let sourceRevision,sourceTree:String;let blocked:[Int];let rows:[Row]}
    static func need(_ ok:Bool,_ what:String)throws{if !ok{throw LightFail.mismatch(what)}}
    static func words(_ v:CityStreetVehicleBody)->[Double]{let q=v.support;return [q.x,q.z,q.altitude,q.mx,q.mz,q.v,q.vx,q.azimuth,q.loose,q.kerbLift,q.heaveRate,q.deflection,q.strut,q.strutRate,q.pitchRate,q.rollRate,q.roadKick,q.roadSide,v.yawRate,v.airY]}
    static func hit(_ a:CityStreetHit,_ b:Hit)throws{
        try need(a.id==b.id&&a.seq==b.seq&&a.sound==b.sound&&a.at==b.at&&a.vx==b.vx&&a.vz==b.vz,"exact source hit")
        try need((a.vx==0&&a.vx.sign == .minus)==b.vxNegZero && (a.vz==0&&a.vz.sign == .minus)==b.vzNegZero,"signed zero")
    }
    static func history(_ a:CityStreetHistory,_ b:History)throws{
        try need(a.total==b.total&&a.revision==b.revision&&a.until==b.until&&a.active.count==b.active.count&&a.queue.count==b.queue.count,"source queue/history")
        for (x,y) in zip(a.active,b.active){try hit(x,y)}
        for (x,y) in zip(a.queue,b.queue){try hit(x,y)}
        switch(a.audio,b.audio){case(let x?,let y?):try hit(x,y);case(nil,nil):break;default:throw LightFail.mismatch("audio")}
    }
    @MainActor static func main()throws{
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let h=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true),p=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true)
        let r=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]));try need(CityArchiveDigest.hex(r)=="6ec805e607b0fdc7afb5711dbf771629028e320f77e84f7104052159e5ecc91b","exact source oracle")
        let w=try JSONDecoder().decode(Witness.self,from:r)
        try need(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.blocked.count==45&&w.rows.count==180,"original source identity")
        let old=CityExpandedWorldDomain.extended41,new=CityExpandedWorldDomain.extended48
        try need(CityExpandedWorldDomain.product==old && new.available,"selection remains 41")
        let prior=try CityHeliosPhysicalResourcesX44.load(root:p,domain:old,heightRoot:h),fresh=try CityHeliosPhysicalResourcesX44.load(root:p,domain:new,heightRoot:h)
        let a=try CityTileArchive(data:prior.terrain,scope:old.scope,heightRoot:h),b=try CityTileArchive(data:fresh.terrain,scope:new.scope,heightRoot:h)
        let priorIDs:Set<Int>=[1906,1907,1910,1911,3864,3865]
        try need(CityLightPropContactSeal.cones.count==31 && CityLightPropContactSeal.crates.count==12 && CityLightPropContactSeal.urns.count==2,"sealed exact kind counts")
        try need(Set(w.blocked)==CityLightPropContactSeal.cones.union(CityLightPropContactSeal.crates).union(CityLightPropContactSeal.urns),"exact all45")
        for i in w.blocked {let o=try requireRecord(b,i);try need(CityExpandedScopeSeal.wave48.refusesStreetContact(id:o.id,kind:o.kind)&&CityLightPropContactSeal.accepts(id:o.id,kind:o.kind)&&o.sibling==nil,"exact guard and source identity");try need(!CityLightPropContactSeal.accepts(id:i,kind:"palm"),"wrong kind refused")}
        try need(!CityLightPropContactSeal.accepts(id:-1,kind:"cone") && !CityLightPropContactSeal.accepts(id:9999,kind:"crates"),"unqualified IDs refused")
        var ticks=0,oldTicks=0,compare=0,maxErr=0.0,events=0,multiple=0,stale=0,hitIDs=Set<Int>(),signedZero=0
        for row in w.rows{
            let scopes=priorIDs.contains(row.id) ? [a,b]:[b]
            for archive in scopes{
                let owner=try CityStreetResponseOwner(archive:archive,referenceTrig:.node24LinuxX64)
                let lease=owner.begin(),q=row.steps[0].input.support,id=try CityTileGrid.owner(q.x,q.z)
                _=try owner.admit([id],lease:lease)
                for step in row.steps{
                    let proposal=try owner.prepare(step.input,time:step.t,lease:lease)
                    let result=try owner.commit(proposal,lease:lease)
                    for (lhs,rhs) in zip(words(result.body),words(step.output)){let e=abs(lhs-rhs);maxErr=max(maxErr,e);try need(e.isFinite&&e<=1e-12,"source body field \(row.id) \(row.variant) \(step.t) actual \(lhs) expected \(rhs)");compare+=1}
                    let f=result.body.support,k=step.output.support
                    try need(f.roadPulse==k.roadPulse&&f.roadSound==k.roadSound&&f.airborne==k.airborne,"source body flags")
                    try history(result.history,step.expected)
                    try need(result.effects.map(\.id)==step.newIDs,"ordered new source events")
                    if archive.scope == new.scope{hitIDs.formUnion(step.newIDs);if step.newIDs.count>1{multiple+=1};events+=step.newIDs.count;ticks+=1}
                    else{oldTicks+=1}
                    signedZero+=step.expected.active.filter{$0.vxNegZero||$0.vzNegZero}.count
                    if step.t==1{
                        do{_=try owner.commit(proposal,lease:lease);throw LightFail.mismatch("duplicate commit accepted")}catch CityStreetResponseError.stalePreparation{stale+=1}
                        try need(try owner.snapshot(lease:lease)==result.history,"stale receipt is atomic")
                    }
                }
                try need(owner.retire(lease),"retire")
            }
        }
        try need(ticks==1260&&oldTicks==168&&hitIDs==Set(w.blocked)&&multiple==8&&stale==204&&signedZero>0,"all actual source cases")
        print("ASHLEY_CITY_LIGHT_PROP_SOURCE_PASS exactIDs=\(hitIDs.count) wave48Steps=\(ticks) old41Steps=\(oldTicks) sourceEvents=\(events) multi=\(multiple) bodyValues=\(compare) maxResidual=\(maxErr) staleRejected=\(stale) negativeZero=\(signedZero) realNativeKernel=true productFlag=false physicalDevice=false")
    }
    static func requireRecord(_ archive:CityTileArchive,_ i:Int)throws->CityStreetCollider{
        guard let o=archive.streetCollider(i) else{throw LightFail.mismatch("missing collider")};return o
    }
}
