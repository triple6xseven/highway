import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Hit:Decodable{let id,seq:Int,at:Double,sound:String,vx,vz:Double;let negativeZeroX,negativeZeroZ:Bool}
private struct History:Decodable{let active,queue:[Hit],total,revision:Int,audio:Hit?,until,time:Double}
private struct Row:Decodable{let input:CityStreetVehicleBody,time:Double,expected:CityStreetVehicleBody,history:History,effects:[Int];let tick:Int?}
private struct Trace:Decodable{let name:String,rows:[Row]}
private struct Coverage:Decodable{let kinds:[String],multi,lowMulti,heavy,negZero,direct,chains,live:Int}
private struct Oracle:Decodable{let sourceRevision,sourceTree:String,direct:[Row],traces,live:[Trace],coverage:Coverage}
private struct Errors{
    var comparisons=0,exact=0,maximum=0.0,events=0,zeroWords=0
    mutating func numbers(_ got:[Double],_ want:[Double],_ label:String)throws{
        try require(got.count==want.count,label+" channel count")
        for (i,pair) in zip(got,want).enumerated(){let (a,b)=pair,e=abs(a-b)
            if !a.isFinite || !b.isFinite || e>max(2e-12,abs(b)*2e-13){throw Fail("\(label)[\(i)] \(a) != \(b), error \(e)")}
            comparisons+=1;if a==b{exact+=1};maximum=max(maximum,e)
        }
    }
    mutating func hit(_ a:CityStreetHit,_ b:Hit,_ label:String)throws{
        try require(a.id==b.id&&a.at==b.at&&a.sound==b.sound&&a.seq==b.seq&&a.vx==b.vx&&a.vz==b.vz,label+" original event fields/order")
        let x=a.vx==0&&a.vx.sign == .minus,z=a.vz==0&&a.vz.sign == .minus
        try require(x==b.negativeZeroX&&z==b.negativeZeroZ,label+" source Math.round negative zero")
        events+=1;if a.vx==0{zeroWords+=1};if a.vz==0{zeroWords+=1}
    }
    mutating func compare(_ result:CityStreetReceipt,_ row:Row,_ label:String)throws{
        let p=result.body.support,q=row.expected.support
        try numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.v,p.vx,p.azimuth,p.loose,p.kerbLift,p.heaveRate,p.deflection,p.strut,p.strutRate,p.pitchRate,p.rollRate,p.roadKick,p.roadSide,result.body.yawRate,result.body.airY],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.v,q.vx,q.azimuth,q.loose,q.kerbLift,q.heaveRate,q.deflection,q.strut,q.strutRate,q.pitchRate,q.rollRate,q.roadKick,q.roadSide,row.expected.yawRate,row.expected.airY],label+" body")
        try require(p.airborne==q.airborne&&p.roadPulse==q.roadPulse&&p.roadSound==q.roadSound,label+" discrete road/flight channels")
        try require(result.effects.map(\.id)==row.effects,label+" original ordered successful contacts \(result.effects.map(\.id)) != \(row.effects)")
        let a=result.history,b=row.history
        try require(a.total==b.total&&a.revision==b.revision&&a.active.count==b.active.count&&a.queue.count==b.queue.count&&a.time==b.time&&a.until==b.until,label+" original active/queue count, tick and cleanup clock")
        for (i,h) in a.active.enumerated(){try hit(h,b.active[i],label+" active/\(i)")}
        for (i,h) in a.queue.enumerated(){try hit(h,b.queue[i],label+" queue/\(i)")}
        if let n=a.audio,let w=b.audio{try hit(n,w,label+" audio")}else{try require(a.audio==nil&&b.audio==nil,label+" sticky local audio presence")}
    }
}
@main struct CityStreetResponseChecks{
    @MainActor static func main(){do{try checks()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func checks()throws{
        let args=CommandLine.arguments,archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:args[1])))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
        try require(oracle.sourceRevision==CityTileGrid.sourceRevision&&oracle.sourceTree==CityTileGrid.sourceTree,"pinned original source identity")
        let reference=PassReferenceTrig.node24LinuxX64,cache=try CityTileCache(archive:archive,capacity:4),token=cache.begin()
        guard let window=try cache.admit(CityTileGrid.scopeIDs,lease:token)else{throw Fail("missing real test window")}
        let kernel=try CityStreetResponseKernel(archive:archive,referenceTrig:reference)
        var errors=Errors(),multi=0,lowMulti=0,heavy=0,negative=0,clear=0,contacts=0,liveContacts=0,liveHeavy=0,sourceBelowThreshold=0
        var kinds=Set<String>(),times=[Double](),contactTimes=[Double]()
        for (i,row) in oracle.direct.enumerated(){
            // Every direct probe starts the actual original fresh history.
            let start=DispatchTime.now().uptimeNanoseconds
            let result=try kernel.candidate(row.input,history:CityStreetHistory(),time:row.time,window:window)
            let elapsed=Double(DispatchTime.now().uptimeNanoseconds-start)/1e6
            times.append(elapsed);if !result.effects.isEmpty{contactTimes.append(elapsed)}
            try errors.compare(result,row,"direct/\(i+1)")
            if result.effects.isEmpty{clear+=1}else{contacts+=result.effects.count}
            if result.effects.count>1{multi+=1;if row.input.support.v==1.6{lowMulti+=1;if result.effects[0].speedAfter<1.6{sourceBelowThreshold+=1}}}
            for e in result.effects{guard let o=archive.streetCollider(e.id)else{throw Fail("invalid source ID")};kinds.insert(o.kind);if e.heavy{heavy+=1}}
            if result.history.queue.contains(where:{$0.vx==0&&$0.vx.sign == .minus || $0.vz==0&&$0.vz.sign == .minus}){negative+=1}
        }
        let c=oracle.coverage
        try require(oracle.direct.count==c.direct&&multi==c.multi&&lowMulti==c.lowMulti&&sourceBelowThreshold==lowMulti&&heavy==c.heavy&&negative==c.negZero&&kinds.sorted()==c.kinds&&kinds.count==15&&clear>1000&&contacts>1000,"actual source component branch coverage")
        // Exact actual ordered simultaneous contact below the entrance
        // threshold after the first knock. Original event second velocity
        // is the already attenuated physical velocity, not initial speed.
        let discriminating=oracle.direct[821]
        try require(discriminating.effects==[3102,3103]&&discriminating.input.support.v==1.6&&discriminating.expected.support.v<1.6,"actual multi-hit threshold witness")
        // Actual source Map/queue lifecycle. Each history is fed back from
        // the native owner, NEVER copied from source expected history.
        var chainCount=0,liveCount=0,capacity=false,expired=false
        for trace in oracle.traces+oracle.live{
            let owner=try CityStreetResponseOwner(archive:archive,referenceTrig:reference),lease=owner.begin()
            _=try owner.admit(CityTileGrid.scopeIDs,lease:lease)
            try require(owner.residentHeightBytes==4*CityTileGrid.tileBytes,trace.name+" bounded owner")
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=try owner.snapshot(lease:lease)
                let plan=try owner.prepare(row.input,time:row.time,lease:lease)
                try require(try owner.snapshot(lease:lease)==old,label+" preparing changed active knock ledger")
                let result=try owner.commit(plan,lease:lease)
                try require(try owner.snapshot(lease:lease)==result.history,label+" actual committed history")
                try errors.compare(result,row,label)
                if row.tick != nil{
                    liveCount+=1;liveContacts+=result.effects.count
                    for e in result.effects where e.heavy{liveHeavy+=1;try require(result.body.support.strutRate==row.input.support.strutRate&&result.body.support.heaveRate != row.input.support.heaveRate&&result.body.support.roadSound==false,label+" real unsynchronized post-wheel heave/roadPulse")}
                }else{chainCount+=1}
                if result.history.active.count==128{capacity=true}
                if trace.name.contains("lifetime")&&result.history.active.isEmpty&&result.history.audio != nil{expired=true}
            }
            try require(owner.retire(lease)&&owner.residentHeightBytes==0,trace.name+" owner retained decoded terrain")
        }
        try require(chainCount==c.chains&&liveCount==c.live&&capacity&&expired&&liveContacts>=8&&liveHeavy>=3,"missing source lifecycle and actual City.step seams")
        // Actual lamp6033 is x13/x15's first unsupported street boundary.
        let lamp=oracle.live[0].rows[23],palm=oracle.live[1].rows[84],signal=oracle.live[2].rows[78]
        try require(lamp.effects==[6033]&&lamp.input.support.v==1.6533076915683793&&lamp.expected.support.v==1.5793315661643963,"real lamp stage witness")
        try require(palm.effects==[6559]&&signal.effects==[11252]&&palm.expected.support.heaveRate != palm.input.support.heaveRate&&signal.expected.support.roadPulse==signal.input.support.roadPulse+1,"real heavy props")
        // Source actual selected tile lifecycle. An actual admitted lamp
        // ledger survives missing current tile, readmission and exact retry.
        let owner=try CityStreetResponseOwner(archive:archive,referenceTrig:reference),lease=owner.begin()
        let continuous=try CityStreetResponseOwner(archive:archive,referenceTrig:reference),other=continuous.begin()
        _=try owner.admit(CityTileGrid.scopeIDs,lease:lease);_=try continuous.admit(CityTileGrid.scopeIDs,lease:other)
        for (i,row) in oracle.live[0].rows.enumerated(){
            let wanted=try continuous.tick(row.input,time:row.time,lease:other)
            if i==24{
                let before=try owner.snapshot(lease:lease)
                try require(before.total==1&&before.active.first?.id==6033,"real hit ledger before eviction")
                let plan=try owner.prepare(row.input,time:row.time,lease:lease)
                _=try owner.admit([171,188,189],lease:lease)
                do{_=try owner.commit(plan,lease:lease);throw Fail("stale admitted prop plan committed")}
                catch CityStreetResponseError.stalePreparation{}
                do{_=try owner.prepare(row.input,time:row.time,lease:lease);throw Fail("missing actual current site admitted")}
                catch CityTileError.unavailableTile{}
                try require(try owner.snapshot(lease:lease)==before,"missing tile changed original local hit lifetime")
                _=try owner.admit(CityTileGrid.scopeIDs,lease:lease)
            }
            let got=try owner.tick(row.input,time:row.time,lease:lease)
            try require(got==wanted,"re-admitted actual lamp retry differed from uninterrupted ledger")
        }
        // A matched revision on two fresh owners is NOT the same lease.
        // Unlike the re-admitted owner above this isolates token identity
        // from the equally numbered cache and candidate revisions.
        let first=try CityStreetResponseOwner(archive:archive,referenceTrig:reference),firstLease=first.begin()
        let second=try CityStreetResponseOwner(archive:archive,referenceTrig:reference),secondLease=second.begin()
        _=try first.admit(CityTileGrid.scopeIDs,lease:firstLease);_=try second.admit(CityTileGrid.scopeIDs,lease:secondLease)
        let foreignPlan=try first.prepare(lamp.input,time:lamp.time,lease:firstLease),fresh=CityStreetHistory()
        do{_=try second.commit(foreignPlan,lease:secondLease);throw Fail("foreign street candidate with matching revision committed")}
        catch CityStreetResponseError.stalePreparation{}
        try require(try first.snapshot(lease:firstLease)==fresh&&second.snapshot(lease:secondLease)==fresh,"foreign matched revision mutated either owner")
        try require(first.retire(firstLease)&&second.retire(secondLease),"retired matched revision owners")
        // Opaque candidate bound to the exact active owner, revision and
        // monotonic clock. No remote, challenge or alternate profile path.
        let before=try owner.snapshot(lease:lease),body=lamp.input,time=before.time!+1.0/120.0
        let plan=try owner.prepare(body,time:time,lease:lease)
        do{_=try continuous.commit(plan,lease:other);throw Fail("foreign street candidate committed")}
        catch CityStreetResponseError.stalePreparation{}
        try require(try owner.snapshot(lease:lease)==before,"foreign commit mutated source owner")
        _=try owner.commit(plan,lease:lease)
        let committed=try owner.snapshot(lease:lease)
        do{_=try owner.commit(plan,lease:lease);throw Fail("duplicate street plan committed")}
        catch CityStreetResponseError.stalePreparation{}
        do{_=try owner.prepare(body,time:time,lease:lease);throw Fail("repeated source clock accepted")}
        catch CityStreetResponseError.invalidTime{}
        do{_=try owner.prepare(body,time:time+1,lease:lease,dt:1.0/60);throw Fail("variable dt accepted")}
        catch CityStreetResponseError.invalidTime{}
        var invalid=body;invalid.support.v = .nan
        do{_=try owner.prepare(invalid,time:time+1,lease:lease);throw Fail("invalid speed accepted")}
        catch CityStreetResponseError.invalidBody{}
        invalid=body;invalid.support.airborne=true;invalid.airY=0.1
        do{_=try owner.prepare(invalid,time:time+1,lease:lease);throw Fail("airborne path accepted")}
        catch CityStreetResponseError.unsupportedScope{}
        invalid=body;invalid.support.loose=0.1
        do{_=try owner.prepare(invalid,time:time+1,lease:lease);throw Fail("loose path accepted")}
        catch CityStreetResponseError.unsupportedScope{}
        try require(try owner.snapshot(lease:lease)==committed,"invalid/unsupported candidate mutated local ledger")
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online]{
            do{_=try CityStreetResponseOwner(archive:archive,scope:scope,referenceTrig:reference);throw Fail("unsupported City scope accepted")}
            catch CityStreetResponseError.unsupportedScope{}
        }
        do{_=try CityStreetResponseOwner(archive:archive,referenceTrig:.platform);throw Fail("unqualified source math profile accepted")}
        catch CityStreetResponseError.unsupportedScope{}
        try require(owner.retire(lease)&&continuous.retire(other)&&cache.retire(token),"retired actual source owners")
        do{_=try owner.prepare(body,time:time+1,lease:lease);throw Fail("retired owner accepted source candidate")}
        catch CityStreetResponseError.unavailableOwner{}
        times.sort();contactTimes.sort();func pct(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(oracle.direct.count) exact actual source probes, \(clear) clear, \(contacts) source knocks, \(multi) ordered multi-knock (\(lowMulti) source 1.6m/s entrance), \(heavy) heavy prop hits, \(kinds.count) real nonchallenge kinds")
        print("\(chainCount) independently chained history/expiry/capacity steps, \(liveCount) actual City.step post-wheel seams, \(liveContacts) actual live source knocks/\(liveHeavy) heavy, original lamp/curb/palm/signal incl stale strutRate exact")
        print("\(errors.comparisons) original source physical comparisons, \(errors.exact) exact, max \(errors.maximum); \(errors.events) exact ordered event comparisons, \(errors.zeroWords) signed zero event words; \(negative) negative-zero source probes")
        print("Actual 128 active FIFO cap, 4-event queue, lifetime exact, sticky audio, source stale/foreign/duplicate/missing tile/retirement/unsupported scope all passed")
        print("Host component CPU p50 \(pct(times,0.5)) ms, p95 \(pct(times,0.95)) ms n=\(times.count); contact p50 \(pct(contactTimes,0.5)) ms, p95 \(pct(contactTimes,0.95)) ms n=\(contactTimes.count); bounded raw height payload \(4*CityTileGrid.tileBytes) bytes, no phone FPS")
    }
}
