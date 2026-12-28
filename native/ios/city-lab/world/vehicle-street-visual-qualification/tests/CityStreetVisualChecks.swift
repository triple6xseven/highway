import Foundation

private struct Fail:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
private func require(_ yes:Bool,_ message:String)throws{if !yes{throw Fail(message)}}
private struct Eye:Decodable{let x,y,z:Double}
private struct Body:Decodable{let x,z,altitude:Double}
private struct Hit:Decodable{let id,seq:Int,at,vx,vz:Double,sound:String}
private struct Row:Decodable{let batch:String,matrix,palette,event:[UInt32]}
private struct Glow:Decodable{let position:[UInt32],tint:[UInt8],extent:UInt32}
private struct Sample:Decodable {
    let id,tile:Int,kind:String,time,trafficClock:Double,eye:Eye,reach:Double,eco,reduced:Bool,body:Body,hit:Hit?,collision:Bool,row:Row?,glow:Glow?
    var input:CityStreetVisualInput{.init(eye:.init(x:eye.x,y:eye.y,z:eye.z),reach:reach,eco:eco,reduced:reduced)}
    var player:CityStreetVisualBody{.init(x:body.x,z:body.z,altitude:body.altitude)}
}
private struct Contact:Decodable{let input:CityStreetVehicleBody,normal,reduced:Sample}
private struct Trace:Decodable{let id:Int,kind:String,rows:[Contact]}
private struct LiveRow:Decodable{let command:PassAssistCommand,sample:Sample}
private struct Live:Decodable{let start:CitySessionStart,rows:[LiveRow]}
private struct Owned:Decodable{let id,tile:Int,kind:String}
private struct RecoveryPose:Decodable{let time:Double;let body:Body}
private struct RecoveryLedger:Decodable{let active:[Hit];let total,revision:Int}
private struct RecoveryTraffic:Decodable{let clock:Double}
private struct RecoverySide:Decodable{let ticks:Int,pose:RecoveryPose,streetHistory:RecoveryLedger,trafficHistory:RecoveryTraffic,recoveryWarp:Int}
private struct RecoveryAction:Decodable{let tick:Int,before,after:RecoverySide}
private struct RecoveryRow:Decodable{let command:PassAssistCommand}
private struct RecoveryTrace:Decodable{let name:String,start:CitySessionStart,rows:[RecoveryRow],recoveries:[RecoveryAction]?}
private struct RecoveryOracle:Decodable{let sourceRevision,sourceTree:String,traces:[RecoveryTrace]}
private struct Oracle:Decodable{let sourceRevision,sourceTree,digest:String,owned:[Owned],samples:[Sample],traces:[Trace],live:[Live]}
private struct Counts {
    var rows=0,hidden=0,words=0,glows=0,fragments=0,regrow=0,damageSuppressed=0,live=0,far=0,zeroAlpha=0,negative=0
    mutating func check(_ got:CityStreetVisualState,_ want:Sample,_ label:String)throws {
        try require(got.key.id==want.id && got.key.ownerTile==want.tile && got.key.kind==want.kind && got.hitSequence==want.hit?.seq,label+" source identity/event sequence")
        try require(got.collisionSuppressed==want.collision,label+" source collision suppression")
        if got.collisionSuppressed{damageSuppressed+=1}
        let age=want.hit.map{want.time-$0.at} ?? 99
        let phase:CityStreetVisualPhase=age<16 ? (want.reduced || age>2.65 ? .brokenHidden:.fragments):(age<16.56 ? .regrowing:.intact)
        try require(got.phase==phase,label+" source visual phase")
        if got.phase == .fragments {fragments+=1};if got.phase == .regrowing{regrow+=1}
        if let a=got.row,let b=want.row {
            try require(a.batch==b.batch,label+" source batch")
            // Exact source Float32 upload bytes, including -0 matrix data.
            try require(a.matrix.words.map(\.bitPattern)==b.matrix,label+" source matrix \(a.matrix.words.map(\.bitPattern)) != \(b.matrix)")
            try require([a.palette.x,a.palette.y,a.palette.z].map(\.bitPattern)==b.palette,label+" source palette")
            try require([a.event.x,a.event.y,a.event.z,a.event.w].map(\.bitPattern)==b.event,label+" source event \([a.event.x,a.event.y,a.event.z,a.event.w].map(\.bitPattern)) != \(b.event)")
            rows+=1;words+=23;if a.batch=="farLamp"{far+=1};if a.event.w==0{zeroAlpha+=1}
        }else{try require(got.row==nil && want.row==nil,label+" source row presence");hidden+=1}
        if let a=got.glow,let b=want.glow {
            try require([a.position.x,a.position.y,a.position.z].map(\.bitPattern)==b.position && [a.tint.x,a.tint.y,a.tint.z]==b.tint && a.extent.bitPattern==b.extent,label+" source actual bulb row")
            try require(a.extinguished==(age>=0 && age<16),label+" source bulb restore clock")
            glows+=1;words+=4
        }else{try require(got.glow==nil && want.glow==nil,label+" source bulb presence")}
    }
}
@main private struct Checks {
    /// Exact pre-existing Linux canonical six-tile source bundle. No new
    /// recovery tape or private game state; the normal independent source
    /// gate above still derives every street renderer row from the pin.
    @MainActor static func qualificationBundle(_ path:String)throws {
        let root=URL(fileURLWithPath:path),read:(String)throws->Data={try Data(contentsOf:root.appendingPathComponent($0))}
        let a=try read("terrain-west.json"),t=try read("traffic-registry.json"),r=try read("oracle-recover.json")
        try require(CityArchiveDigest.hex(a)=="f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8" && CityArchiveDigest.hex(t)==CityTrafficRegistry.sourceSHA256 && CityArchiveDigest.hex(r)=="02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7","canonical physical/recovery bundle identity")
        let archive=try CityTileArchive(data:a,scope:.qualifiedWest),registry=try CityTrafficRegistry(data:t),catalogue=try CityStreetVisualCatalogue(archive:archive)
        let oracle=try JSONDecoder().decode(RecoveryOracle.self,from:r)
        guard oracle.sourceRevision==CityTileGrid.sourceRevision,oracle.sourceTree==CityTileGrid.sourceTree,let trace=oracle.traces.first(where:{$0.name=="recover-wall-street"}),let action=trace.recoveries?.first,trace.recoveries?.count==1,action.tick==510 else{throw Fail("actual source recovery trace absent")}
        let west=[169,170,187,188],east=CityTileGrid.scopeIDs
        let session=try CityVehicleSession(archive:archive,start:trace.start,tiles:west,capacity:4,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
            trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        let binding=try CityStreetVisualBinding(session:session,lease:session.lease,catalogue:catalogue)
        var switches=0
        for row in trace.rows.prefix(action.tick){let x=session.snapshot.pose.body.x,wanted=x < -105 ? west:x > -95 ? east:session.tileIDs
            if wanted != session.tileIDs{try binding.invalidate();_=try session.admit(wanted,lease:session.lease);switches+=1}
            _=try session.step(row.command,lease:session.lease)
        }
        func source(_ snap:CitySessionSnapshot,_ want:RecoverySide)throws {
            let p=snap.pose,b=p.body,q=want.pose.body,h=snap.streetHistory
            try require(snap.ticks==want.ticks && p.time==want.pose.time && snap.trafficHistory?.clock==want.trafficHistory.clock && snap.recoveryWarp==want.recoveryWarp && abs(b.x-q.x)<2e-10 && abs(b.z-q.z)<2e-10 && abs(b.altitude-q.altitude)<2e-10,"actual X24 recovery physical source pose/clock")
            try require(h.total==want.streetHistory.total && h.revision==want.streetHistory.revision && h.active.count==want.streetHistory.active.count,"actual X24 recovery ledger count")
            for (hit,w) in zip(h.active,want.streetHistory.active){try require(hit.id==w.id && hit.seq==w.seq && hit.at==w.at && hit.vx==w.vx && hit.vz==w.vz && hit.sound==w.sound,"actual X24 recovery source hit")}
        }
        let before=session.snapshot;try source(before,action.before)
        let input=CityStreetVisualInput(eye:.init(x:before.pose.body.x,y:before.pose.body.altitude+2.32,z:before.pose.body.z+6.14),reach:305.76,eco:true,reduced:true)
        let old=try binding.sample(before,lease:session.lease,input:input)
        try require(old.states.count==140&&old.tileIDs==session.tileIDs&&old.visualScopeIDs==east,"physical residency must not be visual catalogue")
        guard let receipt=try session.recoveryPoint(lease:session.lease)else{throw Fail("actual source recovery selection absent")}
        let after=try session.recover(receipt,lease:session.lease);try source(after,action.after)
        try require(after.ticks==before.ticks && after.pose.time==before.pose.time && after.streetHistory==before.streetHistory,"same owner recover changes no prop clock")
        try require(try binding.withAccepted(old){_ in true}==nil,"same-tick recovery revived stale street visuals")
        let fresh=try binding.sample(after,lease:session.lease,input:input)
        let affected=after.streetHistory.active.map(\.id)
        try require(affected==[3524,3525,9991] && fresh.states.count==140,"actual three source affected sites retained")
        for id in affected{let a=old.states.first{$0.key.id==id},b=fresh.states.first{$0.key.id==id}
            try require(a != nil && b != nil && a?.hitSequence==b?.hitSequence && a?.collisionSuppressed==true && b?.collisionSuppressed==true && a?.phase == .brokenHidden && b?.phase == .brokenHidden && a?.row==nil && b?.row==nil && a?.glow==b?.glow,"same owner recover resurrected source damage \(id)")
        }
        try require(session.snapshot==after && fresh.trafficClock==action.after.trafficHistory.clock,"visual qualification mutated source or used an independent signal clock")
        try binding.retire();_=try session.retire(lease:session.lease)
        print("CITY_STREET_VISUAL_QUALIFIED_RECOVERY_PASS rawSourceTicks=510 sourceHitsPreserved=3 exactTrafficClock=\(fresh.trafficClock) physicalWindowSwitches=\(switches) fixedVisualKeys=140 staleSameTickRefused=true")
    }
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        let bytes=try Data(contentsOf:URL(fileURLWithPath:args[1])),archive=try CityTileArchive(data:bytes),expected=try JSONDecoder().decode(Oracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[2])))
        try require(expected.sourceRevision==CityTileGrid.sourceRevision && expected.sourceTree==CityTileGrid.sourceTree && expected.digest==CityStreetVisualCatalogue.sourceDigest,"direct source identity")
        let catalogue=try CityStreetVisualCatalogue(archive:archive),props=expected.owned.filter{$0.kind != "palm" && $0.kind != "post"}
        try require(catalogue.sites.map(\.key.id)==props.map(\.id) && catalogue.sites.map(\.key.ownerTile)==props.map(\.tile) && catalogue.sites.map(\.key.kind)==props.map(\.kind),"all 140 exact owned props, no palm/post/contact-only alias")
        var c=Counts()
        func reject(_ message:String,_ body:()throws->Void)throws{
            do{try body()}catch is CityStreetVisualError{c.negative+=1;return};throw Fail(message+" accepted")
        }
        func projection(_ s:Sample,history:CityStreetHistory,label:String)throws{
            let key=try catalogue.key(id:s.id,ownerTile:s.tile,kind:s.kind)
            let rows=try CityStreetVisualProjection.project(catalogue:catalogue,keys:[key],history:history,time:s.time,trafficClock:s.trafficClock,input:s.input,body:s.player)
            try require(rows.count==1,label+" one site row/state")
            try c.check(rows[0],s,label)
        }
        for (i,s) in expected.samples.enumerated(){try projection(s,history:.init(),label:"pristine/\(i)/\(s.id)")}
        for t in expected.traces {
            let owner=try CityStreetResponseOwner(archive:archive,referenceTrig:.node24LinuxX64),lease=owner.begin()
            _=try owner.admit(CityTileGrid.scopeIDs,lease:lease)
            for (i,r) in t.rows.enumerated(){let receipt=try owner.tick(r.input,time:r.normal.time,lease:lease)
                for s in [r.normal,r.reduced]{
                    let h=receipt.history.active.first{$0.id==s.id}
                    try require(h?.seq==s.hit?.seq && h?.at==s.hit?.at && h?.vx==s.hit?.vx && h?.vz==s.hit?.vz && h?.sound==s.hit?.sound,"contact original event ledger \(t.id)/\(i)")
                    try projection(s,history:receipt.history,label:"contact/\(t.kind)/\(i)/\(s.reduced)")
                }
            };_ = owner.retire(lease)
        }
        for t in expected.live {
            let session=try CityVehicleSession(archive:archive,start:t.start,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps)
            let binding=try CityStreetVisualBinding(session:session,lease:session.lease,catalogue:catalogue)
            var prior:CityStreetVisualFrame?
            for (i,r) in t.rows.enumerated(){let s=r.sample,before=session.snapshot,committed=try session.step(r.command,lease:session.lease)
                if let prior{let stale=try binding.withAccepted(prior){_ in true};try require(stale==nil,"old committed-tick frame stale");c.negative+=1}
                try reject("historical snapshot"){_ = try binding.sample(before,lease:session.lease,input:s.input)}
                let frame=try binding.sample(committed,lease:session.lease,input:s.input)
                let accepted=try binding.withAccepted(frame){frame in frame.states.first{$0.key.id==s.id}} ?? nil
                guard let actual=accepted else{throw Fail("real current source frame rejected")}
                try require(frame.tick==i+1 && frame.time==s.time && frame.trafficClock==s.trafficClock && session.snapshot==committed,"visual mutated source physics or traffic clock")
                try c.check(actual,s,"live/\(t.start)/\(i+1)");c.live+=1
                prior=frame
            }
            guard let prior,let last=t.rows.last else{throw Fail("missing live witness")}
            let first=try binding.sample(session.snapshot,lease:session.lease,input:last.sample.input)
            try require(try binding.withAccepted(prior){_ in true}==nil,"same-tick sample superseded") // helper below uses throwing expression
            c.negative+=1
            try session.pause(lease:session.lease)
            let pausedStale=try binding.withAccepted(first){_ in true};try require(pausedStale==nil,"phase stale");c.negative+=1
            try binding.invalidate();try session.resume(lease:session.lease)
            let resumeStale=try binding.withAccepted(first){_ in true};try require(resumeStale==nil,"same-tick pause-resume invalidated");c.negative+=1
            let resumed=try binding.sample(session.snapshot,lease:session.lease,input:last.sample.input)
            let other=try CityStreetVisualBinding(session:session,lease:session.lease,catalogue:catalogue)
            try require(try other.withAccepted(resumed){_ in true}==nil,"foreign binding receipt");c.negative+=1
            // Missing tile is not a second contact owner or fabricated draw.
            let own=try CityTileGrid.owner(session.snapshot.pose.body.x,session.snapshot.pose.body.z)
            _=try session.admit([own],lease:session.lease)
            try require(try binding.withAccepted(resumed){_ in true}==nil,"window revision differs");c.negative+=1
            try binding.invalidate();_=try session.admit(CityTileGrid.scopeIDs,lease:session.lease)
            try require(try binding.withAccepted(resumed){_ in true}==nil,"A-B-A explicit stage invalidation");c.negative+=1
            let restored=try binding.sample(session.snapshot,lease:session.lease,input:last.sample.input)
            let stable=try binding.withAccepted(restored){$0.states};try require(stable==resumed.states,"same snapshot after restore produced different street rows")
            try reject("foreign session lease") {let stranger=try CityVehicleSession(archive:archive,referenceTrig:.node24LinuxX64);_=try binding.sample(session.snapshot,lease:stranger.lease,input:last.sample.input)}
            try reject("nested acceptance"){_ = try binding.withAccepted(restored){_ in try binding.invalidate()}}
            _=try session.retire(lease:session.lease)
            try require(try binding.withAccepted(restored){_ in true}==nil,"retired source lease accepted");c.negative+=1
            try binding.retire();try reject("retired owner"){_=try binding.sample(session.snapshot,lease:session.lease,input:last.sample.input)}
        }
        let s=expected.samples[0],key=try catalogue.key(id:s.id,ownerTile:s.tile,kind:s.kind)
        try reject("wrong key owner"){_=try catalogue.key(id:s.id,ownerTile:169,kind:s.kind)}
        try reject("wrong key kind"){_=try catalogue.key(id:s.id,ownerTile:s.tile,kind:"palm")}
        for id in [6559,7964,7965,-1,11310]{try reject("non-owned renderer ID \(id)"){_=try catalogue.key(id:id,ownerTile:170,kind:"palm")}}
        try reject("duplicate draw placement"){_=try CityStreetVisualProjection.project(catalogue:catalogue,keys:[key,key],history:.init(),time:0,trafficClock:0,input:s.input,body:s.player)}
        try reject("nonfinite eye"){_=try CityStreetVisualProjection.project(catalogue:catalogue,keys:[key],history:.init(),time:0,trafficClock:0,input:.init(eye:.init(x:.nan,y:0,z:0),reach:1,eco:true,reduced:true),body:s.player)}
        try reject("uncommitted clock"){_=try CityStreetVisualProjection.project(catalogue:catalogue,keys:[key],history:.init(),time:1,trafficClock:1,input:s.input,body:s.player)}
        // Actual archive decoder permits internally consistent palette
        // tampering; separate source catalogue MUST refuse it before rows.
        var json=try JSONSerialization.jsonObject(with:bytes) as! [String:Any],records=json["streetRecords"] as! [[String:Any]]
        let index=records.firstIndex{($0["id"] as? Int)==s.id}!,seed=records[index]["seed"] as! Double
        records[index]["seed"]=seed+1;json["streetRecords"]=records
        let mutated=try CityTileArchive(data:JSONSerialization.data(withJSONObject:json))
        try reject("source catalogue palette mutation"){_=try CityStreetVisualCatalogue(archive:mutated)}
        try require(c.rows>500 && c.hidden>100 && c.glows>100 && c.far>50 && c.fragments>40 && c.regrow>50 && c.damageSuppressed>100 && c.zeroAlpha>=28 && c.live==700 && c.negative>1400,"independent source coverage \(c)")
        if args.count==4{try qualificationBundle(args[3])}else{try require(args.count==3,"arguments") }
        print("CITY_STREET_VISUAL_HOST_PASS owned=140 sourceRows=\(c.rows) hidden=\(c.hidden) exactFloatWords=\(c.words) glowRows=\(c.glows) farLamp=\(c.far) fragmentReceipts=\(c.fragments) regrow=\(c.regrow) physicalSuppressed=\(c.damageSuppressed) zeroAlphaRows=\(c.zeroAlpha) liveTicks=\(c.live) negative=\(c.negative); no GPU, renderer activation or physical mutation")
    }
}
