import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Readout:Decodable{let v,vx,heading,yaw,slip:Double}
private struct Geometry:Decodable{let face:Bool,nx,nz,depth:Double}
private struct Row:Decodable{
    let input:CityWallState,previousY:Double,expected:CityWallState,readout:Readout,reason:String?,ids:[Int],candidates:Int,geometry:Geometry?,projectOnly:Bool
    let historyBefore:CityWallHistory?,tick:Int?
}
private struct Trace:Decodable{let name:String,rows:[Row]}
private struct Oracle:Decodable{let sourceRevision,sourceTree:String,direct:[Row],traces:[Trace],coverage:[String:Int]}
private struct E{
    var body=0.0,history=0.0,readout=0.0,geometry=0.0,comparisons=0,exact=0
    mutating func numbers(_ got:[Double],_ want:[Double],_ label:String,stage:WritableKeyPath<E,Double>)throws{
        try require(got.count==want.count,label+" size")
        for (i,pair) in zip(got,want).enumerated(){let (a,b)=pair,e=abs(a-b)
            if !a.isFinite || !b.isFinite || e>max(2e-12,abs(b)*2e-13){throw Fail("\(label)[\(i)] \(a) != \(b), error \(e)")}
            self[keyPath:stage]=max(self[keyPath:stage],e);comparisons+=1;if a==b{exact+=1}
        }
    }
    mutating func hist(_ a:CityWallHistory,_ b:CityWallHistory,_ label:String)throws{
        try require(a.hits==b.hits&&a.gameHits==b.gameHits&&a.hitSide==b.hitSide&&((a.hitArm==nil)==(b.hitArm==nil)),label+" hit history identity")
        try numbers([a.invulnerable,a.impact,a.impactSpeed,a.scrape,a.bump,a.hitArm ?? 0],[b.invulnerable,b.impact,b.impactSpeed,b.scrape,b.bump,b.hitArm ?? 0],label+" history",stage:\.history)
    }
    mutating func state(_ a:CityWallState,_ b:CityWallState,_ label:String)throws{
        let p=a.body,q=b.body
        try require(p.airborne==q.airborne&&p.reverse==q.reverse,label+" airborne/reverse")
        try numbers([p.x,p.z,p.altitude,p.mx,p.mz,p.azimuth,p.s,p.yawRate,p.rollRate,p.pitchRate,p.airV,p.tumbleRoll,p.tumblePitch,p.bankRate,p.endRate],
                    [q.x,q.z,q.altitude,q.mx,q.mz,q.azimuth,q.s,q.yawRate,q.rollRate,q.pitchRate,q.airV,q.tumbleRoll,q.tumblePitch,q.bankRate,q.endRate],label+" actual wall body",stage:\.body)
        try hist(a.history,b.history,label)
    }
    mutating func answer(_ got:CityWallReceipt,_ row:Row,_ label:String)throws{
        try state(got.state,row.expected,label)
        try numbers([got.readout.v,got.readout.vx,got.readout.heading,got.readout.yaw,got.readout.slip],
                    [row.readout.v,row.readout.vx,row.readout.heading,row.readout.yaw,row.readout.slip],label+" source post-wall readout",stage:\.readout)
        try require(got.originalCandidates==row.candidates,label+" authentic initial source candidates")
        if let strike=got.strike,let geom=row.geometry{
            try require(row.ids==[strike.serial] && geom.face && strike.projectionOnly==row.projectOnly,label+" source face/one-projection identity")
            try numbers([strike.nx,strike.nz,strike.depth],[geom.nx,geom.nz,geom.depth],label+" source geometry",stage:\.geometry)
            try require(strike.countedHit==(row.expected.history.hits>row.input.history.hits),label+" counted original hit")
            try require(strike.scraped==(row.expected.history.scrape>row.input.history.scrape),label+" original scrape transition")
        }else{try require(got.strike==nil && row.ids.isEmpty,label+" genuine contact presence")}
    }
}
@main struct CityGroundedWallResponseChecks{
    @MainActor static func main(){do{try checks()}catch{print("FAIL: \(error)");exit(1)}}
    @MainActor static func checks()throws{
        let a=CommandLine.arguments
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:a[1])))
        let oracle=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:a[2])))
        try require(oracle.sourceRevision==CityTileGrid.sourceRevision&&oracle.sourceTree==CityTileGrid.sourceTree,"original source identity")
        let owner=try CityGroundedWallResponseOwner(archive:archive,referenceTrig:.node24LinuxX64)
        let lease=owner.begin();_=try owner.admit(CityTileGrid.scopeIDs,lease:lease)
        var e=E(),counts=[String:Int](),strikeCount=0,liveCount=0,liveContacts=0,liveChained=0,liveCounted=0,rotMass=0,scrapes=0,hitCount=0,suppressedHits=0
        var directions=Set<String>(),towerIDs=Set<Int>(),times=[Double](),contactTimes=[Double]()
        func reject(_ row:Row,_ error:Error,_ label:String)throws{
            switch error{
            case CityWallError.unsupportedCollider(let id):try require(row.reason=="collider"&&row.ids.first==id,label+" source collider rejection")
            case CityWallError.unsupportedRounded(let id):try require(row.reason=="rounded"&&row.ids.first==id,label+" source rounded rejection")
            case CityWallError.unsupportedTip(let id):try require(row.reason=="tip"&&row.ids.first==id,label+" source trip rejection")
            case CityWallError.unsupportedMultiple(let first,let second):try require(row.reason=="multiple"&&row.ids.count>1&&row.ids[0]==first&&row.ids[1]==second,label+" actual second contact after correction")
            case CityWallError.unsupportedProjection:try require(row.reason=="projection",label+" source projection rejection")
            default:throw Fail(label+" unexpected error "+String(describing:error))
            }
        }
        func run(_ row:Row,_ label:String,_ input:CityWallState,timed:Bool)throws->CityWallReceipt?{
            let expected=row.reason ?? (row.ids.isEmpty ? "clear":row.projectOnly ? "projectionOnly":"acceptedStrike")
            if let reason=row.reason{
                do{_=try owner.candidate(input,previousY:row.previousY,lease:lease);throw Fail(label+" accepted unsupported source "+reason)}
                catch{try reject(row,error,label)}
                counts[reason,default:0]+=1
                return nil
            }
            let begin=DispatchTime.now().uptimeNanoseconds
            let result:CityWallReceipt
            do{result=try owner.candidate(input,previousY:row.previousY,lease:lease)}catch{throw Fail(label+" rejected accepted actual wall: "+String(describing:error))}
            if timed{let elapsed=Double(DispatchTime.now().uptimeNanoseconds-begin)/1e6;times.append(elapsed);if result.strike != nil{contactTimes.append(elapsed)}}
            try e.answer(result,row,label)
            counts[expected,default:0]+=1
            if let s=result.strike{
                strikeCount+=1;towerIDs.insert(s.serial)
                directions.insert(abs(s.nx)>abs(s.nz) ? (s.nx<0 ? "west":"east"):(s.nz<0 ? "north":"south"))
                if s.rotMass>0{rotMass+=1};if s.scraped{scrapes+=1};if s.countedHit{hitCount+=1}
                if s.speed>2.6 && row.input.history.invulnerable>0 && !s.countedHit{suppressedHits+=1}
            }
            return result
        }
        for (i,row) in oracle.direct.enumerated(){_=try run(row,"direct/"+String(i+1),row.input,timed:false)}
        for trace in oracle.traces{
            var previous:CityWallHistory?,counted=0,contacts=0
            for row in trace.rows{
                let label=trace.name+"/"+String(row.tick ?? -1)
                guard let historyBefore=row.historyBefore else{throw Fail(label+" missing real prior hit history")}
                if let previous{try e.hist(previous,historyBefore,label+" actual chained before clock");liveChained+=1}
                let decayed=try owner.decayHistory(previous ?? historyBefore)
                try e.hist(decayed,row.input.history,label+" original pre-motion clock")
                var input=row.input;input.history=decayed
                guard let result=try run(row,label,input,timed:true)else{previous=nil;continue}
                previous=result.state.history;liveCount+=1
                if let s=result.strike{liveContacts+=1;contacts+=1;if s.countedHit{counted+=1;liveCounted+=1}}
            }
            try require(contacts>100&&counted>=(trace.name.contains("repeat") ? 2:1),trace.name+" real repeated contact/hit coverage")
        }
        try require(counts==oracle.coverage,"original source coverage changed \(counts) vs \(oracle.coverage)")
        try require(liveCount==2500&&liveChained>2400&&liveContacts>500&&liveCounted>=6&&strikeCount>4000&&directions.count==4&&towerIDs.count==8&&rotMass>100&&scrapes>100&&hitCount>100&&suppressedHits>100,"missing genuine pressure/drag/cooldown discriminator")
        // Negative owner/input: every returned candidate is a value; no
        // private vehicle/impact state persists after a refusal. One valid
        // actual candidate must replay exactly after failed admission or
        // unsupported contact, and stale owners cannot resurrect.
        guard let good=oracle.direct.first(where:{$0.reason==nil && !$0.ids.isEmpty && !$0.projectOnly}),let bad=oracle.direct.first(where:{$0.reason == "multiple"})else{throw Fail("missing accepted/multi witness")}
        let baseline=try owner.candidate(good.input,previousY:good.previousY,lease:lease)
        for _ in 0..<2{
            do{_=try owner.candidate(bad.input,previousY:bad.previousY,lease:lease);throw Fail("multi-wall advanced")}
            catch CityWallError.unsupportedMultiple{}
            try require(try owner.candidate(good.input,previousY:good.previousY,lease:lease)==baseline,"multi-wall refusal changed next candidate")
        }
        do{_=try owner.admit([169,170],lease:lease);throw Fail("accepted invalid tile set")}
        catch CityTileError.invalidWindow{}
        try require(try owner.candidate(good.input,previousY:good.previousY,lease:lease)==baseline,"failed admission changed contact result")
        let tile=try CityTileGrid.owner(good.input.body.x,good.input.body.z)
        _=try owner.admit(CityTileGrid.scopeIDs.filter{$0 != tile},lease:lease)
        do{_=try owner.candidate(good.input,previousY:good.previousY,lease:lease);throw Fail("used missing actual collider owner tile")}
        catch CityTileError.unavailableTile{}
        _=try owner.admit(CityTileGrid.scopeIDs,lease:lease)
        try require(try owner.candidate(good.input,previousY:good.previousY,lease:lease)==baseline,"re-entry changed actual wall candidate")
        var invalid=good.input;invalid.body.mx = .nan
        do{_=try owner.candidate(invalid,previousY:good.previousY,lease:lease);throw Fail("invalid motion accepted")}
        catch CityWallError.invalidState{}
        var airborne=good.input;airborne.body.airborne=true
        do{_=try owner.candidate(airborne,previousY:good.previousY,lease:lease);throw Fail("unsupported flight wall accepted")}
        catch CityWallError.unsupportedScope{}
        var rigid=good.input;rigid.body.bankRate=0.001
        do{_=try owner.candidate(rigid,previousY:good.previousY,lease:lease);throw Fail("unsupported rigid branch accepted")}
        catch CityWallError.unsupportedScope{}
        var fakeFloor=good.input;fakeFloor.body.altitude+=0.1
        do{_=try owner.candidate(fakeFloor,previousY:good.previousY,lease:lease);throw Fail("inconsistent source support accepted")}
        catch CityWallError.inconsistentGround{}
        do{_=try owner.decayHistory(good.input.history,dt:1.0/60);throw Fail("variable impact clock accepted")}
        catch CityWallError.invalidTime{}
        try require(try owner.candidate(good.input,previousY:good.previousY,lease:lease)==baseline,"failed candidate changed actual input/history")
        try require(owner.residentHeightBytes==4*CityTileGrid.tileBytes,"bounded raw height payload")
        try require(owner.retire(lease)&&owner.tileIDs.isEmpty&&owner.residentHeightBytes==0,"retire released window")
        let newer=owner.begin();_=try owner.admit(CityTileGrid.scopeIDs,lease:newer)
        do{_=try owner.candidate(good.input,previousY:good.previousY,lease:lease);throw Fail("retired owner accepted")}
        catch CityWallError.unavailableOwner{}
        try require(try owner.candidate(good.input,previousY:good.previousY,lease:newer)==baseline,"new owner changed same source candidate")
        for scope in [CityVehicleSupportScope.otherVehicle,.otherPreset,.adrenaline,.looseTrail,.prototype,.ridge,.online]{
            do{_=try CityGroundedWallResponseOwner(archive:archive,scope:scope);throw Fail("unsupported source scope accepted")}
            catch CityWallError.unsupportedScope{}
        }
        times.sort();contactTimes.sort()
        print("\(oracle.direct.count) actual source wall component probes, \(liveCount) actual live wall seams; \(liveChained) chained hit clocks; \(liveContacts) actual live contact projections / \(liveCounted) counted impacts")
        print("Original source coverage \(counts.sorted{$0.key<$1.key}); towers \(towerIDs.count), directions \(directions.sorted()), rotMass \(rotMass), scrape \(scrapes), counted \(hitCount), cooldown suppressions \(suppressedHits)")
        print("\(e.comparisons) original source numerical comparisons, \(e.exact) exact; max body \(e.body), history \(e.history), readout \(e.readout), geometry \(e.geometry)")
        print("Authenticated missing tile/stale/invalid/multi/flight/rigid/floor rejected; same candidate retry exact, raw height payload \(4*CityTileGrid.tileBytes) released on retire")
        print("Host wall candidate p50 \(times[times.count/2]) ms p95 \(times[Int(Double(times.count-1)*0.95)]) ms n=\(times.count); contacts only p50 \(contactTimes[contactTimes.count/2]) ms p95 \(contactTimes[Int(Double(contactTimes.count-1)*0.95)]) ms n=\(contactTimes.count); no Apple/iPhone claim")
    }
}
