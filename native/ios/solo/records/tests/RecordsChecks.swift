import Foundation

private struct Oracle:Decodable {
    struct Receipt:Decodable { let time:Int; let drift:Int; let valid:Bool; let car:String; let handling:NativeSoloHandling; let forecast:NativeSoloWeather }
    struct Check:Decodable { let i,score,elapsed,slide,links:Int; let multiplier:Double; let valid:Bool }
    struct Run:Decodable {
        let label:String,index:Int,direction:NativePassDirection,city:Bool,division:NativePassDivision
        let initial:NativeSoloPassTick,samples:[NativeSoloPassTick],checks:[Check],receipt:Receipt
        let film:Data?
    }
    struct Key:Decodable { let index:Int,city:Bool,direction:NativePassDirection,division:NativePassDivision,previous:Bool,key:String }
    struct Rank:Decodable { let row:NativePassFinish,board:NativePassBoard }
    struct City:Decodable { let division:NativeCityRecordDivision,kind:NativeCityRecordKind,value:Int,vehicleID:Int,name:String,rank:[NativeCityAttempt],flight:Int }
    struct Corridor:Decodable { let s,x,min,max:Double,lane:Int,split:Bool }
    struct Label:Decodable { let raw,name,identity:String }
    struct Attack:Decodable {
        struct Sample:Decodable { let station:Double; let hits:Int;let rejoin,lockout:Bool }
        let index:Int,direction:NativePassDirection,json:String,expectedTicks:Int,samples:[Sample]
    }
    struct Archive:Decodable{let inputs:[String:String],expected:NativePassBoard}
    struct BadFilm:Decodable {let i:Int,offset:Int,byte:Int,edits:[[Int]]?}
    let archive:Archive,badFilms:[BadFilm]
    let cases:[Run],keys:[Key],ranking:[Rank],city:[City],corridors:[Corridor],labels:[Label],challenge:Attack
}
private struct Failure:Error,CustomStringConvertible { let description:String }
@main struct RecordsChecks {
    @MainActor static func main() throws {
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        var checks=0,refusals=0,stepCount=0,filmCount=0
        func check(_ predicate:@autoclosure ()throws->Bool,_ message:String) throws {
            guard try predicate() else { throw Failure(description:message) }; checks+=1
        }
        func reject(_ reason:String,_ op:()throws->Void)throws {
            do { try op() } catch { refusals+=1;return }
            throw Failure(description:"accepted: "+reason)
        }
        for k in oracle.keys {
            let board=try NativePassBoardKey(mode:k.city ? .city : .standalone,direction:k.direction,index:k.index,division:k.division,previous:k.previous)
            try check(board.wireStorageKey==k.key,"original key")
        }
        for n in oracle.labels {
            let name=NativeSoloIdentity.passName(n.raw)
            try check(name==n.name && NativeSoloIdentity.identity(name)==Data(n.identity.utf8),"name parity")
        }
        var rank=NativePassBoard()
        let key=try NativePassBoardKey(mode:.standalone,direction:.downhill,index:0,division:.standard)
        for t in oracle.ranking {
            _ = try rank.record(t.row,in:key)
            try check(rank==t.board,"rank independent PB")
        }
        for c in oracle.corridors {
            let a=NativeSoloPassFilm.corridor(s:c.s,x:c.x)
            try check(abs(a.min-c.min)<1e-10 && abs(a.max-c.max)<1e-10 && a.lane==c.lane && a.split==c.split,"Eclipse corridor")
        }
        var receipts:[NativeSoloPassReceipt]=[]
        for r in oracle.cases {
            let key=try NativePassBoardKey(mode:r.city ? .city : .standalone,direction:r.direction,index:r.index,division:r.division)
            var run=try NativeSoloPassJudge(board:key,at:r.initial,eligibleOwner:true,armedByRealStart:true)
            let expected=Dictionary(uniqueKeysWithValues:r.checks.map{($0.i,$0)})
            var finished:NativeSoloPassReceipt?
            for (i,s) in r.samples.enumerated() {
                let receipt=try run.step(s);stepCount+=1
                if let receipt { finished=receipt;try check(i==r.samples.count-1,"finish tick") }
                if let t=expected[i+1] {
                    try check(run.score==t.score && run.elapsed==t.elapsed && run.slide.rawValue==t.slide &&
                              run.links==t.links && abs(run.multiplier-t.multiplier)<1e-10 && run.valid==t.valid,
                              "tick \(r.label) \(i+1): native \(run.score)/\(run.elapsed)/\(run.slide.rawValue)/\(run.links) != oracle \(t.score)/\(t.elapsed)/\(t.slide)/\(t.links)")
                }
            }
            guard let receipt=finished else { throw Failure(description:"no receipt") }
            try check(receipt.time==r.receipt.time && receipt.drift==r.receipt.drift && receipt.valid==r.receipt.valid &&
                      receipt.handling==r.receipt.handling && receipt.weather==r.receipt.forecast,"finish "+r.label)
            receipts.append(receipt)
            try reject("closed run replay"){ _=try run.step(r.samples.last!) }
            if receipt.valid, let film=r.film {
                let row=try receipt.finish(nickname:"Record")
                try check(row.car==r.receipt.car,"historical model identity")
                try NativeSoloPassFilm.validate(film,board:key,row:row,weather:receipt.weather);filmCount+=1
                // Mutate envelope, known fields, endpoint and tagged angle.
                for (offset,byte) in [(0,0),(4,5),(5,32),(6,255),(7,255),(19,255),(20,255),(21,255),(22,255),(23,255),(24,0),(25,99),(26,255),(32,127),(film.count-16,127)] {
                    var bad=film;bad[offset]=UInt8(byte)
                    try reject("film mismatch \(offset)"){ try NativeSoloPassFilm.validate(bad,board:key,row:row,weather:receipt.weather) }
                }
                let wrong=NativePassFinish(name:row.name,time:row.time+1,drift:row.drift,car:row.car,handling:row.handling)
                try reject("stale film row"){ try NativeSoloPassFilm.validate(film,board:key,row:wrong,weather:receipt.weather) }
            } else { try reject("invalid/noobies receipt"){ _=try receipt.finish(nickname:"Record") } }
        }
        for f in oracle.badFilms {
            let r=receipts[f.i],row=try r.finish(nickname:"Record")
            var bytes=oracle.cases[f.i].film!;bytes[f.offset]=UInt8(f.byte)
            for pair in f.edits ?? [] { bytes[pair[0]]=UInt8(pair[1]) }
            try reject("exact source rejects film mutation") { try NativeSoloPassFilm.validate(bytes,board:r.board,row:row,weather:r.weather) }
        }
        let source=oracle.cases[0]
        var gapJudge=try NativeSoloPassJudge(board:key,at:source.initial,eligibleOwner:true,armedByRealStart:true)
        try reject("render gap cannot become simulation time"){ _=try gapJudge.step(source.samples[10]) }
        try check(gapJudge.closed && !gapJudge.valid,"discontinuity closed")
        var wrongRecovery=try NativeSoloPassJudge(board:key,at:source.initial,eligibleOwner:true,armedByRealStart:true)
        try reject("forward warp as recovery"){ try wrongRecovery.recover(at:source.samples[10]) }
        try check(wrongRecovery.closed && !wrongRecovery.valid,"warp closed")
        let dir=FileManager.default.temporaryDirectory.appendingPathComponent("hwy-record-tests-"+UUID().uuidString)
        defer { try? FileManager.default.removeItem(at:dir) }
        let store=NativeSoloRecordStore(directory:dir)
        try reject("stale scope") { _=try store.finish(receipts[0],nickname:"Record",isCurrentLocalRun:{false}) }
        let one=try store.finish(receipts[0],nickname:"Record",film:oracle.cases[0].film,isCurrentLocalRun:{true})
        try check(one.personalBests == [.time] && one.filmStored,"time PB only")
        let two=try store.finish(receipts[1],nickname:"Record",film:oracle.cases[1].film,isCurrentLocalRun:{true})
        try check(two.personalBests == [.drift] && two.filmStored,"independent drift PB")
        let disk=NativeSoloRecordStore(directory:dir)
        let again=try disk.pass(key)
        try check(again==two.snapshot,"restart")
        try check(again.film(row:again.board.time[0],metric:.time)?.data==oracle.cases[0].film &&
                  again.film(row:again.board.drift[0],metric:.drift)?.data==oracle.cases[1].film,"real slot identity")
        try check(again.film(row:again.board.time[0],metric:.drift)==nil,"wrong slot")
        let noOp=try disk.finish(receipts[1],nickname:"Record",isCurrentLocalRun:{true})
        try check(noOp.personalBests.isEmpty && noOp.snapshot.revision==again.revision,"no-op writes")
        let other=try NativePassBoardKey(mode:.city,direction:.downhill,index:0,division:.standard)
        try check(disk.pass(other).revision==0,"City key isolation")
        let past=try NativePassBoardKey(mode:.standalone,direction:.downhill,index:14,division:.standard,previous:true)
        try check(disk.pass(past).revision==0,"old layout isolation")
        let archivedKey=try NativePassBoardKey(mode:.standalone,direction:.downhill,index:15,division:.standard,previous:true)
        let archiveInputs=Dictionary(uniqueKeysWithValues:oracle.archive.inputs.map{(NativeSoloWeather(rawValue:$0.key)!,Data($0.value.utf8))})
        let archived=try disk.previousWeatherView(archivedKey,inputs:archiveInputs)
        try check(archived.board==oracle.archive.expected && archived.revision==0,"old per-weather merger exact")
        try check(disk.pass(archivedKey).revision==0,"archive read no writes")
        let reentrant=try disk.finish(receipts[0],nickname:"Other",isCurrentLocalRun:{
            do{_=try store.finish(receipts[1],nickname:"Reentrant",isCurrentLocalRun:{true});return false}catch{return true}
        })
        try check(reentrant.snapshot.board.time.contains(where:{$0.name=="Other"}) &&
                  !reentrant.snapshot.board.drift.contains(where:{$0.name=="Reentrant"}),"nested writes refused")
        try reject("old layout write"){ var board=NativePassBoard();_=try board.record(receipts[0].finish(nickname:"Record"),in:past) }
        let corrupted=dir.appendingPathComponent("Highway.SoloRecords.v1/"+key.wireStorageKey.replacingOccurrences(of:"/",with:"_")+".hgsr")
        let content=try Data(contentsOf:corrupted)
        for bad in [Data(),Data(content.dropLast()),Data(repeating:255,count:NativeSoloRecordStore.maxPassBytes+1)] {
            try bad.write(to:corrupted,options:.atomic)
            try reject("damaged read"){ _=try disk.pass(key) }
            try reject("no overwrite damaged board"){ _=try disk.finish(receipts[0],nickname:"Record",isCurrentLocalRun:{true}) }
            try check(try Data(contentsOf:corrupted)==bad,"damage preserved")
        }
        try content.write(to:corrupted,options:.atomic)
        for c in oracle.city {
            let event:NativeSoloRecordStore.CityResult=c.kind == .jump || c.kind == .flow ? .measuredFreeDrive(kind:c.kind) : .completedEvent(id:c.kind == .radar ? "orbital" : "pulse")
            let snapshot=try disk.cityFinish(event,division:c.division,vehicleID:c.vehicleID,nickname:c.name,value:c.value,isCurrentCompletedEvent:{true})
            try check(snapshot.records.rank(c.kind)==c.rank && snapshot.records.flight==c.flight,"City last attempt parity/flight")
        }
        try reject("wrong event") { _=try disk.cityFinish(.completedEvent(id:"made-up"),division:.standard,vehicleID:31,nickname:"Record",value:900,isCurrentCompletedEvent:{true}) }
        try reject("stale event"){ _=try disk.cityFinish(.completedEvent(id:"orbital"),division:.standard,vehicleID:31,nickname:"Record",value:900,isCurrentCompletedEvent:{false}) }
        let initialCity=try disk.city(.standard)
        try reject("City invalid score"){ _=try disk.cityFinish(.completedEvent(id:"orbital"),division:.standard,vehicleID:31,nickname:"Record",value:0,isCurrentCompletedEvent:{true}) }
        try check(disk.city(.standard)==initialCity,"invalid unchanged")
        try check(disk.discover("ridge15",isActualLocalDiscovery:{true}),"first discovery")
        try check(!store.discover("ridge15",isActualLocalDiscovery:{true}),"duplicate discovery")
        try reject("fabricated stop"){ _=try disk.discover("no-such-id",isActualLocalDiscovery:{true}) }
        try check(store.discoveries()==["ridge15"],"shared discoveries")
        // Actual original input + actual original re-simulation observations;
        // the audit tests admission, not a native physics certification.
        let a=oracle.challenge
        let scope=try NativeSoloTougeScope(index:a.index,direction:a.direction)
        let tape=try NativeSoloAttackTape.decode(Data(a.json.utf8),scope:scope)
        try reject("unsupported stock replay"){ _=try NativeSoloAttackReplayAudit(tape:tape,actualScope:scope,actualRuleset:tape.ruleset,actualVehicleID:tape.profile.variant,actualHandling:.pro,qualifiedStockSportFixedAssists:true) }
        var audit=try NativeSoloAttackReplayAudit(tape:tape,actualScope:scope,actualRuleset:tape.ruleset,actualVehicleID:tape.profile.variant,actualHandling:.sport,qualifiedStockSportFixedAssists:true)
        var qualified:NativeSoloAttackReplayAudit.Qualified?
        for s in a.samples {
            guard let command=audit.nextStep() else { throw Failure(description:"audit missing command") }
            if let result=try audit.observe(command,actualConsumed:command.command,.init(station:s.station,hits:s.hits,rejoin:s.rejoin,lockout:s.lockout)) { qualified=result }
        }
        guard let q=qualified else { throw Failure(description:"audit no result") }
        try check(q.penalizedTicks==a.expectedTicks && audit.nextStep()==nil,"input score source parity")
        try check(store.saveAttack(q,incumbent:nil,isCurrent:{true}),"first verified")
        try check(disk.attackCandidate(scope)?.originalJSON==tape.originalJSON,"candidate restore")
        var duplicate=try NativeSoloAttackReplayAudit(tape:tape,actualScope:scope,actualRuleset:tape.ruleset,actualVehicleID:tape.profile.variant,actualHandling:.sport,qualifiedStockSportFixedAssists:true)
        let duplicateStep=duplicate.nextStep()!
        _=try duplicate.observe(duplicateStep,actualConsumed:duplicateStep.command,.init(station:0,hits:0,rejoin:false,lockout:false))
        try reject("duplicate command observation"){ _=try duplicate.observe(duplicateStep,actualConsumed:duplicateStep.command,.init(station:0,hits:0,rejoin:false,lockout:false)) }
        let wrongScope=try NativeSoloTougeScope(index:15,direction:.downhill)
        try reject("replay layout mismatch"){ _=try NativeSoloAttackTape.decode(tape.originalJSON,scope:wrongScope) }
        try reject("unchecked incumbent"){ _=try disk.saveAttack(q,incumbent:nil,isCurrent:{true}) }
        try check(!store.saveAttack(q,incumbent:q,isCurrent:{true}),"equal run not faster")
        var canceled=try NativeSoloAttackReplayAudit(tape:tape,actualScope:scope,actualRuleset:tape.ruleset,actualVehicleID:tape.profile.variant,actualHandling:.sport,qualifiedStockSportFixedAssists:true)
        let oldStep=canceled.nextStep()!
        canceled.cancel()
        try reject("canceled replay"){ _=try canceled.observe(oldStep,actualConsumed:oldStep.command,.init(station:0,hits:0,rejoin:false,lockout:false)) }
        let slide=try NativeSoloSlideReceipt(scope:scope,actualScore:900,actualTicks:6000,finished:true,invalid:false,qualifiedStockSportFixedAssists:true)
        try check(store.saveSlide(slide,isCurrent:{true}) && disk.slideBest(scope)==900,"separate challenge")
        try reject("invalid slide"){ _=try NativeSoloSlideReceipt(scope:scope,actualScore:901,actualTicks:6000,finished:true,invalid:true,qualifiedStockSportFixedAssists:true) }
        print("NATIVE_SOLO_RECORD_SWIFT_PASS fixedTicks=\(stepCount) filmChecks=\(filmCount) replayTicks=\(a.samples.count) assertions=\(checks) refusals=\(refusals) nativePhysicsClaims=0")
    }
}
