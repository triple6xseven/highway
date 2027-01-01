import Foundation
@main @MainActor enum PineResponseChecks {
    enum Failure:Error {case check(String)}
    struct Ledger:Decodable {
        struct Row:Decodable {
            struct Bin:Decodable {let bin:Int,ids:[Int]}
            let owner:Int,owned,nearby,visibleFacingIDs:[Int],bins:[Bin]
        }
        let sourceRevision,sourceTree:String,owners:[Row]
    }
    struct Witness:Decodable {
        struct Hit:Decodable {let id,seq:Int,at,vx,vz:Double,sound,vxBits,vzBits:String}
        struct History:Decodable {let active,queue:[Hit],total,revision:Int,audio:Hit?,until:Double}
        struct Result:Decodable {let body:CityStreetVehicleBody,bodyBits:[String:String],history:History,delta:Int}
        struct Step:Decodable {let input:CityStreetVehicleBody,owner:Int,orderedCandidates,touched:[Int],time:Double,result:Result}
        struct Scenario:Decodable {let label:String,steps:[Step]}
        struct Foreign:Decodable {let input:CityStreetVehicleBody,time:Double,owner:Int,orderedCandidates:[Int],firstNonPine:Int,kind:String,originalResult:Result}
        let sourceRevision,sourceTree,sourceLedgerSHA:String,stockMass,dt:Double,scenarios:[Scenario],foreignContact:Foreign
    }
    struct PriorControls:Decodable {
        struct Control:Decodable {let label:String,id:Int,allowed:Bool,step:Witness.Step}
        let sourceRevision,sourceTree:String,controls:[Control]
    }
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ label:String,_ read:()throws->Void)throws{do{try read()}catch{if error is Failure{throw error};return};throw Failure.check("expected rejection "+label)}
    static func read(_ url:URL,_ pin:String)throws->Data{
        let d=try Data(contentsOf:url);try require(CityArchiveDigest.hex(d)==pin,"source byte digest "+url.lastPathComponent);return d
    }
    static func main()throws{
        let args=CommandLine.arguments,root=URL(fileURLWithPath:args[1]),ledgerURL=URL(fileURLWithPath:args[2]),witnessURL=URL(fileURLWithPath:args[3])
        let ledgerPin="a1eeae38dc5e066159a40123a7887d027a65bb3df1af3312c12bbeed12975753"
        let l=try JSONDecoder().decode(Ledger.self,from:read(ledgerURL,ledgerPin))
        let witness=try JSONDecoder().decode(Witness.self,from:read(witnessURL,"b74e989781ff5a0d7990da844a03bcf44ffd763173358278d5499a67fb35ea99"))
        try require(l.sourceRevision==CityTileGrid.sourceRevision&&l.sourceTree==CityTileGrid.sourceTree&&witness.sourceRevision==l.sourceRevision&&witness.sourceTree==l.sourceTree&&witness.sourceLedgerSHA==ledgerPin&&witness.stockMass==1345&&witness.dt==CityStreetResponseKernel.dt,"original pinned fixture")
        let p=root.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=root.appendingPathComponent("CityFullHeightStoreV1"),c=root.appendingPathComponent("CityFullCollisionStoreV1"),receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let archive=try CityTileArchive(data:read(p.appendingPathComponent("terrain-observed-134.json"),"868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1"),scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        let store=try CityFullCollisionStore(fileURL:c.appendingPathComponent("collision.bin"),manifestURL:c.appendingPathComponent("collision.json"))
        try require(archive.tileIDs.count==134&&archive.tileIDs==CityExpandedScopeSeal.observed134.ids&&l.owners.count==47,"current guarded scope unchanged")
        try verifyGeometry(l,archive:archive,store:store)
        try verifyReadVsDrive(l,archive:archive)
        let kernel=try CityStreetResponseKernel(archive:archive,referenceTrig:.node24LinuxX64)
        var steps=0,sourceSteps=0,negativeAir=0,hitCount=0,hitSteps=0,bitValues=0,bitExact=0,residual=0.0,covered=Set<Int>()
        for scenario in witness.scenarios{
            var history=CityStreetHistory()
            for step in scenario.steps{
                steps+=1
                let before=history.total,reads=store.verifiedReads
                if scenario.label=="airY-over-original-5.8"{
                    try require(step.result.delta==0&&step.result.body==step.input,"original airY>5.8 no response")
                    do{_=try kernel.originalPineSourceCandidate(step.input,history:history,time:step.time,source:store);throw Failure.check("unqualified airborne input was accepted")}
                    catch CityStreetResponseError.unsupportedScope{}
                    try require(store.verifiedReads==reads&&history.total==before,"source scope refuses unsupported flight pre-read")
                    negativeAir+=1;continue
                }
                let candidate=try kernel.originalPineSourceCandidate(step.input,history:history,time:step.time,source:store),out=candidate.receipt
                try require(candidate.owner==step.owner&&candidate.orderedCandidates==step.orderedCandidates&&store.verifiedReads==reads+1&&store.residentIDs.isEmpty,"exact authenticated ordered contact bin "+scenario.label)
                let e=step.result,b=out.body,p=b.support,q=e.body.support
                let vals:[String:Double]=["mx":p.mx,"mz":p.mz,"v":p.v,"vx":p.vx,"heaveRate":p.heaveRate,"pitchRate":p.pitchRate,"rollRate":p.rollRate,"roadKick":p.roadKick,"roadSide":p.roadSide,"strutRate":p.strutRate,"yawRate":b.yawRate]
                for (field,actual)in vals{
                    let expectedBits=try need(e.bodyBits[field].flatMap{UInt64($0,radix:16)},"original source bit word"),expected=Double(bitPattern:expectedBits)
                    bitValues+=1;if actual.bitPattern==expectedBits{bitExact+=1}
                    let r=abs(actual-expected);residual=max(residual,r)
                    try require(r<=max(2e-12,abs(expected)*2e-13),"original exact heavy pine response "+scenario.label+" "+field+" "+String(actual)+" vs "+String(expected))
                }
                try require(p.x==q.x&&p.z==q.z&&p.altitude==q.altitude&&p.azimuth==q.azimuth&&p.airborne==q.airborne&&p.loose==q.loose&&p.kerbLift==q.kerbLift&&p.deflection==q.deflection&&p.strut==q.strut&&p.roadPulse==q.roadPulse&&p.roadSound==q.roadSound&&b.airY==e.body.airY,"unchanged other body channels")
                let h=out.history
                try require(h.total==e.history.total&&h.revision==e.history.revision&&h.total-before==e.delta&&h.until==e.history.until&&h.time==step.time&&h.shelters.brokenIDs.isEmpty&&h.shelterAudio==nil,"source history state")
                try equalHits(h.active,e.history.active);try equalHits(h.queue,e.history.queue)
                if let audio=h.audio,let original=e.history.audio{try equalHits([audio],[original])}
                else{try require(h.audio==nil&&e.history.audio==nil,"source audio event nil")}
                let ids=e.history.active.filter{$0.seq>before}.map(\.id)
                try require(out.effects.map(\.id)==ids&&out.effects.allSatisfy{$0.heavy&&$0.loss==min(0.12,1.64*97/(1345+97))},"actual ordered source effect sequence")
                if e.delta>0{hitSteps+=1;hitCount+=e.delta;for id in ids{covered.insert(id)}}
                history=h;sourceSteps+=1
            }
        }
        try require(witness.scenarios.count==96&&steps==104&&sourceSteps==103&&negativeAir==1&&hitSteps==96&&covered.isSuperset(of:Set(l.owners.flatMap(\.visibleFacingIDs))),"86/86 route-facing exact source contacts")
        // Real original foreign source contact is still unsupported for this
        // narrow proof. It must not be silently skipped or become pine.
        let foreign=witness.foreignContact,h0=CityStreetHistory(),before=store.verifiedReads
        do{_=try kernel.originalPineSourceCandidate(foreign.input,history:h0,time:foreign.time,source:store);throw Failure.check("unqualified cone was admitted")}
        catch CityStreetResponseError.unsupportedSite(let id){try require(id==foreign.firstNonPine && foreign.kind=="cone"&&foreign.originalResult.delta>0,"exact first source foreign cone refusal")}
        try require(h0.total==0&&store.verifiedReads==before+1&&store.residentIDs.isEmpty,"foreign source shape refusal no published history")
        // Source-only helper cannot become another resident store.
        try store.install([l.owners[0].owner])
        let badBefore=store.verifiedReads,step=witness.scenarios[0].steps[0]
        do{_=try kernel.originalPineSourceCandidate(step.input,history:h0,time:step.time,source:store);throw Failure.check("second resident cache accepted")}
        catch CityStreetResponseError.unsupportedScope{}
        try require(store.verifiedReads==badBefore,"duplicate raw source store refused before payload read");store.retire()
        if args.count>4{try verifyPriorControls(URL(fileURLWithPath:args[4]),archive:archive,kernel:kernel)}
        print("PINE_NATIVE_ACTUAL_KERNEL_SOURCE_PASS scenarios=\(witness.scenarios.count) steps=\(steps) groundedSourceSteps=\(sourceSteps) hitSteps=\(hitSteps) hitCount=\(hitCount) covered=\(covered.count) words=\(bitValues) exactBits=\(bitExact) residual=\(residual) originalAirSourceNoHitNativeUnsupported=true nonPineConservativeRefusal=\(foreign.firstNonPine) noActualDriveGrant=true noPhysicalDevice=true")
    }
    static func verifyPriorControls(_ file:URL,archive:CityTileArchive,kernel:CityStreetResponseKernel)throws{
        let d=try JSONDecoder().decode(PriorControls.self,from:read(file,"7c31ec518c9b0160ca1d1114df1ec58adf4346763a341f3efce00713649ab55b"))
        try require(d.sourceRevision==CityTileGrid.sourceRevision&&d.sourceTree==CityTileGrid.sourceTree&&d.controls.count==6,"same original current selected prior controls")
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin()
        var allowed=0,denied=0
        for c in d.controls{
            let s=c.step,w=try need(try cache.admit([s.owner],lease:lease),"actual existing source owner"),h=CityStreetHistory(),m=cache.metrics,io=(archive.seekReads,cache.collisionSeekReads)
            try require(try w.streetCandidateIDs(x:s.input.support.x,z:s.input.support.z)==s.orderedCandidates,"same current ordered source contact bin")
            if c.allowed{
                let got=try kernel.candidate(s.input,history:h,time:s.time,window:w),e=s.result
                try require(got.body==e.body&&got.effects.map(\.id)==[c.id]&&got.history.total==e.history.total&&got.history.revision==e.history.revision&&got.history.until==e.history.until,"exact old primary contact response "+c.label)
                try equalHits(got.history.active,e.history.active);try equalHits(got.history.queue,e.history.queue)
                try equalHits([try need(got.history.audio,"actual audio")],[try need(e.history.audio,"old original audio")]);allowed+=1
            }else{
                do{_=try kernel.candidate(s.input,history:h,time:s.time,window:w);throw Failure.check("previously guarded contact incorrectly enabled")}
                catch CityStreetResponseError.unsupportedSite(let id){try require(id==c.id,"same previously guarded source ID")}
                try require(h.total==0&&h.active.isEmpty,"pure rejected history unchanged");denied+=1
            }
            try require(cache.accepts(w)&&cache.metrics==m&&archive.seekReads==io.0&&cache.collisionSeekReads==io.1,"production candidate preserves current cache transaction and no query IO")
        }
        try require(allowed==4&&denied==2,"all old source controls and guards")
        print("PINE_EXISTING_CANDIDATE_CONTROLS_PASS existingPalmPotSignalCone=4 existingGuardedSouthConeTimber=2 originalNoQueryIO=true")
    }
    static func equalHits(_ a:[CityStreetHit],_ b:[Witness.Hit])throws{
        try require(a.count==b.count,"original active/queue order count")
        for (x,y) in zip(a,b){
            try require(x.id==y.id&&x.seq==y.seq&&x.at==y.at&&x.sound==y.sound,"source ordered hit fields")
            try require(x.vx.bitPattern==UInt64(y.vxBits,radix:16)&&x.vz.bitPattern==UInt64(y.vzBits,radix:16),"exact JS Math.round incl negative zero")
        }
    }
    static func verifyGeometry(_ l:Ledger,archive:CityTileArchive,store:CityFullCollisionStore)throws{
        var refs=0,owned=0,bins=0,cross=0,allIDs=Set<Int>()
        var actualOwner=[Int:Int]()
        for row in l.owners{for id in row.owned{actualOwner[id]=row.owner}}
        let all=Set(6614...7944)
        for row in l.owners{
            try require(!archive.tileIDs.contains(row.owner),"pine owner outside selected scope")
            let raw=try store.verifiedTile(row.owner),projection=CityCollisionSourceProjection(source:raw)
            try require(raw.id==row.owner&&raw.streetOwned.filter{all.contains($0)}==row.owned&&raw.streetRecords.filter{$0.kind == .pine}.map(\.id)==row.nearby,"original authenticated pine owner and candidates")
            let got=raw.contactBins.enumerated().map{($0.offset,$0.element.filter{all.contains($0)})}.filter{ !$0.1.isEmpty }
            try require(got.count==row.bins.count,"pine occupied bins")
            for (g,w)in zip(got,row.bins){
                try require(g.0==w.bin&&g.1==w.ids,"exact original pine ordered bin")
                let x=Double(raw.x)+(Double(g.0%6)+0.5)*20,z=Double(raw.z)+(Double(g.0/6)+0.5)*20
                try require(try projection.streetCandidates(x:x,z:z).filter{all.contains($0)}==w.ids,"typed exact pine read-only query")
                refs+=g.1.count;bins+=1;cross+=g.1.filter{actualOwner[$0] != row.owner}.count
            }
            owned+=row.owned.count;allIDs.formUnion(row.owned)
            for record in raw.streetRecords where record.kind == .pine{
                let c=try need(projection.streetGeometry(record.id),"exact original typed pine")
                try require(c.id==record.id&&c.kind=="pine"&&c.x==record.x&&c.y==record.y&&c.z==record.z&&c.w==0.22&&c.d==0.22&&c.h==record.h&&c.mass==97&&c.sound=="wood"&&c.queryRange==5&&c.cs==1&&c.sn==0&&c.sibling==nil&&archive.streetCollider(c.id)==nil,"source-only exact pine DTO; not physical admission")
            }
        }
        try require(owned==1331&&allIDs==all&&refs==2989&&bins==1313&&cross==6&&store.verifiedReads==47&&store.residentIDs.isEmpty,"all original pine owner/record refs")
        print("PINE_NATIVE_READ_ONLY_PASS owners=47 owned=1331 refs=2989 bins=1313 cross=6 zeroResidentCache=true")
    }
    static func verifyReadVsDrive(_ l:Ledger,archive:CityTileArchive)throws{
        let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin(),w=try need(try cache.admit([223,241],lease:lease),"actual selected scope dry halo")
        for id in [223,241]{let raw=try w.readOnlyCollisionTile(id);try require(raw.streetRecords.allSatisfy{$0.kind != .pine},"current dry owner no pine collider")}
        let pending=cache.metrics,h=archive.seekReads,c=cache.collisionSeekReads
        for row in l.owners{try reject("source-only pine center"){_=try cache.admit([row.owner],lease:lease)}}
        try require(cache.accepts(w)&&cache.metrics==pending&&archive.seekReads==h&&cache.collisionSeekReads==c,"all actual unqualified pine owner admission fails BEFORE any read")
        print("PINE_NATIVE_ACTUAL_CACHE_GUARD_PASS dryPhysicalOwners223and241NoPine=true all47SourceOnlyOwnersRefused=true priorWindowAtomic=true noIO=true")
    }
}
