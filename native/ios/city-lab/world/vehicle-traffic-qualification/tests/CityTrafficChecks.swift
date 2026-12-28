import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ label:String)throws{if !yes{throw Fail(label)}}
private struct Lane:Decodable{let id:Int,time,position,speed:Double;let negativeZeroSpeed:Bool}
private struct Point:Decodable{let x,z:Double}
private struct Sample:Decodable{let id:Int,at,gap,speed:Double;let negativeZeroSpeed:Bool}
private struct Window:Decodable{let time,x,z:Double;let ids:[Int]}
private struct WindowRow:Decodable{let p:Point;let time:Double;let expected:[Sample];let cache:Window}
private struct Burst:Decodable{let id:Int,x,y,z,at,speed:Double;let negativeZeroSpeed:Bool}
private struct Mark:Decodable{let id:Int,value:Double}
private struct History:Decodable{let clock,until:Double,combo,reward,serial,destroyed:Int;let bursts:[Burst],last,hiddenUntil,parkedUntil:[Mark];let cache:Window}
private struct Signs:Decodable{let roadKick,roadSide,rollRate,pitchRate,heaveRate:Bool}
private struct Row:Decodable{let input:CityTrafficVehicleBody,previousX,previousZ,clock:Double,output:CityTrafficVehicleBody,signed:Signs,history:History}
private struct Trace:Decodable{let name:String,rows:[Row]}
private struct Oracle:Decodable{let pin,tree,registrySHA256:String,lanes:[Lane],windows:[WindowRow],traces:[Trace]}
private struct Counts{
    var values=0,exact=0,negativeZero=0,maxError=0.0,historyValues=0,events=0,parked=0,moving=0,rewards=0,jolts=0
    mutating func numbers(_ a:[Double],_ b:[Double],_ label:String)throws{
        try require(a.count==b.count,label+" vector length")
        for (i,pair) in zip(a,b).enumerated(){let (x,y)=pair,e=abs(x-y)
            if !x.isFinite || !y.isFinite || e>max(2e-12,abs(y)*2e-13){throw Fail("\(label)[\(i)] \(x) != \(y), error \(e)")}
            values+=1;if x==y{exact+=1};maxError=max(maxError,e)
        }
    }
    mutating func sign(_ x:Double,_ want:Bool,_ label:String)throws{
        try require((x==0 && x.sign == .minus)==want,label+" signed zero")
        if x==0{negativeZero+=1}
    }
    mutating func compare(_ got:CityTrafficReceipt,_ row:Row,_ previous:CityTrafficHistory,_ label:String)throws{
        let a=got.body,b=row.output,p=a.support,q=b.support,h=got.history,k=row.history
        try require(a.empty==b.empty&&a.closePasses==b.closePasses&&p.airborne==q.airborne&&p.roadPulse==q.roadPulse&&p.roadSound==q.roadSound,label+" discrete body/pulse got \(p.roadPulse)/\(p.roadSound), want \(q.roadPulse)/\(q.roadSound)")
        try numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.v,p.vx,p.azimuth,p.loose,p.kerbLift,p.heaveRate,p.deflection,p.strut,p.strutRate,p.pitchRate,p.rollRate,p.roadKick,p.roadSide,a.invulnerable,a.tank,a.yawRate],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.v,q.vx,q.azimuth,q.loose,q.kerbLift,q.heaveRate,q.deflection,q.strut,q.strutRate,q.pitchRate,q.rollRate,q.roadKick,q.roadSide,b.invulnerable,b.tank,b.yawRate],label+" post-wheel source body")
        try require([p.x,p.z,p.altitude,p.mx,p.mz,p.v,p.vx,p.azimuth,p.loose,p.kerbLift,p.deflection,p.strut,p.strutRate,a.invulnerable,a.yawRate]==[row.input.support.x,row.input.support.z,row.input.support.altitude,row.input.support.mx,row.input.support.mz,row.input.support.v,row.input.support.vx,row.input.support.azimuth,row.input.support.loose,row.input.support.kerbLift,row.input.support.deflection,row.input.support.strut,row.input.support.strutRate,row.input.invulnerable,row.input.yawRate],label+" invented motion/strut/drivetrain effect")
        try sign(p.roadKick,row.signed.roadKick,label+" roadKick");try sign(p.roadSide,row.signed.roadSide,label+" roadSide");try sign(p.rollRate,row.signed.rollRate,label+" rollRate");try sign(p.pitchRate,row.signed.pitchRate,label+" pitchRate");try sign(p.heaveRate,row.signed.heaveRate,label+" heaveRate")
        try require(h.clock==k.clock&&h.until==k.until&&h.combo==k.combo&&h.reward==k.reward&&h.serial==k.serial&&h.destroyed==k.destroyed,label+" source lifetime/counter/score state \(h.destroyed)/\(h.serial) != \(k.destroyed)/\(k.serial)")
        try require(h.bursts.count==k.bursts.count,label+" source burst FIFO count")
        for (i,pair) in zip(h.bursts,k.bursts).enumerated(){let (x,y)=pair
            try require(x.id==y.id&&x.x==y.x&&x.y==y.y&&x.z==y.z&&x.at==y.at&&x.speed==y.speed,label+" exact source burst \(i) got \(x), want \(y)")
            try sign(x.speed,y.negativeZeroSpeed,label+" burst speed");events+=1
        }
        func full(_ entries:[Mark],_ count:Int,_ base:Double)throws->[Double]{
            var a=[Double](repeating:base,count:count),seen=Set<Int>()
            for e in entries{try require((0..<count).contains(e.id)&&seen.insert(e.id).inserted,label+" source history index");a[e.id]=e.value};return a
        }
        try require(h.last==full(k.last,288,-100)&&h.hiddenUntil==full(k.hiddenUntil,288,0)&&h.parkedUntil==full(k.parkedUntil,63,0),label+" exact source per-entity cooldown/hide arrays")
        historyValues+=288+288+63
        try require(h.cache.time==k.cache.time&&h.cache.x==k.cache.x&&h.cache.z==k.cache.z&&h.cache.ids==k.cache.ids,label+" exact ordered source broadphase cache anchor/list")
        if h.destroyed>previous.destroyed{
            let new=h.destroyed-previous.destroyed
            for burst in h.bursts.suffix(min(new,h.bursts.count)){if burst.id>=288{parked+=1}else{moving+=1}}
        }
        rewards+=h.serial-previous.serial;jolts+=p.roadPulse-row.input.support.roadPulse
    }
}
@main struct CityTrafficChecks {
    @MainActor static func main(){do{try check()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor private static func check()throws{
        let args=CommandLine.arguments
        let bytes=try Data(contentsOf:URL(fileURLWithPath:args[1])),registry=try CityTrafficRegistry(data:bytes),archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[2]),scope:.qualifiedWest)
        let source=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        try require(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree&&source.registrySHA256==CityTrafficRegistry.sourceSHA256,"actual traffic source identity")
        var corrupt=bytes;corrupt[corrupt.count-1]=32
        do{_=try CityTrafficRegistry(data:corrupt);throw Fail("modified source registry accepted") }catch CityTrafficError.unsupportedSource{}
        do{_=try CityTrafficRegistry(data:Data(repeating:32,count:65082));throw Fail("oversize source registry accepted") }catch CityTrafficError.unsupportedSource{}
        do{_=try CityTrafficResponseKernel(registry:registry,referenceTrig:.platform);throw Fail("unqualified runtime reference") }catch CityTrafficError.unsupportedScope{}
        do{_=try CityTrafficResponseKernel(registry:registry,scope:.online,referenceTrig:.node24LinuxX64);throw Fail("unqualified online traffic scope") }catch CityTrafficError.unsupportedScope{}
        var lanes=0,stopped=0,truck=0
        for row in source.lanes{
            let car=registry.fleet[row.id],at=car.position(row.time),speed=car.velocity(row.time)
            try require(at==row.position && speed==row.speed && ((speed==0&&speed.sign == .minus)==row.negativeZeroSpeed),"exact original analytic lane \(lanes), id \(row.id): \(at)/\(speed), expected \(row.position)/\(row.speed)")
            lanes+=1;if speed==0{stopped+=1};if car.truck{truck+=1}
        }
        var cache=CityTrafficWindowState(),samples=0,refreshes=0,wraps=0,cachePeak=0,prevZ=0.0,windowTimes=[Double](),directTimes=[Double]()
        for (i,row) in source.windows.enumerated(){
            let t=DispatchTime.now().uptimeNanoseconds
            let observed=try registry.contacts(x:row.p.x,z:row.p.z,time:row.time,cache:&cache)
            windowTimes.append(Double(DispatchTime.now().uptimeNanoseconds-t)/1e6)
            let t2=DispatchTime.now().uptimeNanoseconds
            let direct=try registry.direct(x:row.p.x,z:row.p.z,time:row.time)
            directTimes.append(Double(DispatchTime.now().uptimeNanoseconds-t2)/1e6)
            try require(observed==direct&&observed.count==row.expected.count,"actual source direct vs cached sample \(i)")
            for (p,q) in zip(observed,row.expected){try require(p.id==q.id&&p.at==q.at&&p.gap==q.gap&&p.speed==q.speed&&((p.speed==0&&p.speed.sign == .minus)==q.negativeZeroSpeed),"exact source ordered moving contact \(i)");samples+=1}
            try require(cache.time==row.cache.time&&cache.x==row.cache.x&&cache.z==row.cache.z&&cache.ids==row.cache.ids,"actual source cache envelope/list \(i)")
            if cache.time==row.time{refreshes+=1};if abs(row.p.z-prevZ)>1080{wraps+=1};prevZ=row.p.z;cachePeak=max(cachePeak,cache.ids.count)
        }
        try require(lanes==4320&&stopped>0&&truck>0&&source.windows.count==2000&&refreshes<source.windows.count&&wraps>0,"missing timetable source witnesses")
        let owner=try CityTrafficQualificationOwner(archive:archive,registry:registry),foreign=try CityTrafficQualificationOwner(archive:archive,registry:registry)
        let other=foreign.begin(),west=[169,170,187,188],east=[170,171,188,189]
        try foreign.admit(west,lease:other)
        var counts=Counts(),live=0,directCount=0,missing=0,stale=0,times=[Double](),contactTimes=[Double](),realHits=0,realRewards=0,sourceTrucks=0
        var exercised=false
        for (traceIndex,trace) in source.traces.enumerated(){
            let lease=owner.begin();try owner.admit(west,lease:lease)
            for (i,row) in trace.rows.enumerated(){
                let label=trace.name+"/"+String(i+1),old=try owner.snapshot(lease:lease)
                let current=row.input.support
                // A genuine actual City row where both player centers are
                // in the original east window but a live moving NPC's own
                // elevation belongs to newly admitted western terrain.
                if traceIndex<5 && !exercised && old.destroyed>0{
                    let ids=try registry.direct(x:current.x,z:current.z,time:row.clock)
                    let playerTiles=try [CityTileGrid.owner(current.x,current.z),CityTileGrid.owner(row.previousX,row.previousZ)]
                    let needWest=try ids.contains{sample in
                        let car=registry.fleet[sample.id],tile=try CityTileGrid.owner(car.x,sample.at)
                        return row.clock>=old.hiddenUntil[sample.id] && !east.contains(tile)
                    }
                    if playerTiles.allSatisfy({east.contains($0)}) && needWest{
                        try require(label=="actual-west-out-reverse-multiple/1325"&&old.destroyed==3,label+" actual persisted multi-impact missing-terrain witness")
                        let good=try owner.prepare(row.input,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock,lease:lease)
                        try owner.admit(east,lease:lease)
                        do{_=try owner.commit(good,lease:lease);throw Fail(label+" stale pre-admission traffic receipt committed") }catch CityTrafficError.stalePreparation{}
                        do{_=try owner.prepare(row.input,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock,lease:lease);throw Fail(label+" missing actual NPC terrain accepted") }catch CityTileError.unavailableTile{}
                        try require(try owner.snapshot(lease:lease)==old,label+" missing NPC terrain mutated history/cache")
                        try owner.admit(west,lease:lease)
                        let retry=try owner.prepare(row.input,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock,lease:lease)
                        try require(retry.receipt==good.receipt,label+" re-admitted terrain differs from prepared source")
                        do{_=try foreign.commit(retry,lease:other);throw Fail(label+" foreign preparation accepted") }catch CityTrafficError.stalePreparation{}
                        try require(try owner.snapshot(lease:lease)==old,label+" foreign owner changed source history")
                        missing+=1;stale+=2;exercised=true
                    }
                }
                let tick=DispatchTime.now().uptimeNanoseconds,proposal:CityTrafficPreparation
                do{proposal=try owner.prepare(row.input,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock,lease:lease)}catch{throw Fail(label+" failed qualified actual source candidate: \(error)")}
                try require(try owner.snapshot(lease:lease)==old,label+" preparation changed authority")
                let result=try owner.commit(proposal,lease:lease)
                let elapsed=Double(DispatchTime.now().uptimeNanoseconds-tick)/1e6
                try require(try owner.snapshot(lease:lease)==result.history,label+" committed history authority")
                try counts.compare(result,row,old,label)
                if traceIndex<5{live+=1;times.append(elapsed);if result.history.destroyed>old.destroyed{realHits+=result.history.destroyed-old.destroyed;contactTimes.append(elapsed);for b in result.history.bursts.suffix(result.history.destroyed-old.destroyed) where b.id<288&&registry.fleet[b.id].truck{sourceTrucks+=1}};realRewards+=result.history.serial-old.serial}
                else{directCount+=1}
                if trace.name=="actual-excluded-west-truck209"&&i==284{
                    try require(result.history.destroyed==1&&result.history.bursts[0].id==209&&result.body.support.roadPulse==2&&result.body.support.roadKick==row.output.support.roadKick,label+" original X19 exact tick285 regression")
                    // No invalid clock, duplicate receipt, unsupported
                    // airborne or over-cap window may mutate this live
                    // actual nonempty source history or contact cache.
                    let frozen=result.history
                    do{_=try owner.commit(proposal,lease:lease);throw Fail(label+" duplicate traffic commit") }catch CityTrafficError.stalePreparation{}
                    do{_=try owner.prepare(row.input,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock,lease:lease);throw Fail(label+" duplicate clock advanced") }catch CityTrafficError.invalidClock{}
                    do{_=try owner.prepare(row.input,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock+1,dt:0.01,lease:lease);throw Fail(label+" variable dt advanced") }catch CityTrafficError.invalidClock{}
                    var airborne=row.input;airborne.support.airborne=true
                    do{_=try owner.prepare(airborne,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock+1,lease:lease);throw Fail(label+" unsupported flight advanced") }catch CityTrafficError.unsupportedScope{}
                    var invalid=row.input;invalid.support.x = .nan
                    do{_=try owner.prepare(invalid,previousX:row.previousX,previousZ:row.previousZ,clock:row.clock+1,lease:lease);throw Fail(label+" invalid body advanced") }catch CityTrafficError.invalidBody{}
                    do{try owner.admit([169,170,171,187,188],lease:lease);throw Fail(label+" over-cap traffic window") }catch CityTileError.invalidWindow{}
                    do{try owner.admit([-1],lease:other);throw Fail(label+" foreign invalid request touched owner") }catch CityTrafficError.unavailableOwner{}
                    try require(try owner.snapshot(lease:lease)==frozen,label+" invalid operation changed source state")
                }
                try require(owner.residentHeightBytes==26896,label+" own one active bounded terrain payload")
            }
            try require(owner.retire(lease)&&owner.residentHeightBytes==0,trace.name+" retirement retained decoded heights")
            do{_=try owner.snapshot(lease:lease);throw Fail(trace.name+" retired authority retained") }catch CityTrafficError.unavailableOwner{}
        }
        try require(live==2600&&directCount==1089&&realHits==5&&realRewards==2&&sourceTrucks==2&&missing==1&&stale==2&&counts.moving==486&&counts.parked==9&&counts.rewards==32&&counts.jolts==494&&counts.values==77469&&counts.exact==counts.values&&counts.maxError==0,"missing source traffic witnesses \(live)/\(directCount) hits \(realHits), passes \(realRewards), truck \(sourceTrucks), missing \(missing), stale \(stale), parked \(counts.parked), moving \(counts.moving), rewards \(counts.rewards), jolts \(counts.jolts)")
        times.sort();contactTimes.sort();windowTimes.sort();directTimes.sort()
        func percentile(_ a:[Double],_ f:Double)->Double{a[Int(Double(a.count-1)*f)]}
        print("\(lanes) exact source analytic position/speed samples (\(stopped) stopped, \(truck) truck), \(source.windows.count) actual source contact-window queries/\(samples) exact ordered candidates, \(refreshes) cache refreshes, \(wraps) wraps, observed cache peak \(cachePeak) IDs")
        print("\(live) actual source City.step traffic seams, \(realHits) real traffic destructions (\(sourceTrucks) trucks), \(realRewards) real near-pass rewards; \(directCount) direct original component samples (\(counts.parked) parked/\(counts.moving) moving destructions total, \(counts.rewards) pass rewards, \(counts.jolts) jolts; \(counts.events) exact burst entries, \(counts.historyValues) exact source per-entity state words, \(counts.values) physical number comparisons/\(counts.exact) exact, max \(counts.maxError), \(counts.negativeZero) signed-zero checks")
        print("actual X19 tick285 moving truck209, source terrain authenticated, actual missing-NPC terrain rollback/retry, stale/foreign/double commit, invalid clock/body/flight/cap and retired owner refusals")
        print("Host cached query p50/p95 \(percentile(windowTimes,0.5))/\(percentile(windowTimes,0.95)) ms vs exact direct \(percentile(directTimes,0.5))/\(percentile(directTimes,0.95)) ms n=2000; actual source stage prepare+commit p50/p95 \(percentile(times,0.5))/\(percentile(times,0.95)) ms n=\(times.count); no phone FPS")
    }
}
