import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure(what)}}
private struct Source:Decodable {
    struct Burst:Decodable{
        let id:Int,x,y,z,at,speed:Double
        var native:CityTrafficBurst{.init(id:id,x:x,y:y,z:z,at:at,speed:speed)}
    }
    struct Identity:Decodable{let id,fragment:Int}
    struct View:Decodable{
        let query:CityTrafficVisualQuery,ids:[Identity],words,colors:[UInt32],clip,projection,view:[Double]?
    }
    struct Live:Decodable{
        let tick,warp,owner:Int,x,z,clock:Double,raw:PassAssistCommand?,bursts:[Burst],views:[View]
    }
    struct Direct:Decodable{let name:String,row:Int,x,z,clock:Double,bursts:[Burst],views:[View]}
    struct Stats:Decodable{let frames,rows,normal,eco,quiet,maxRows:Int}
    let pin,tree,componentSHA,packSHA:String,stats:Stats,live:[Live],componentCases:[Direct]
}
private func clip(_ v:[Double])->[SIMD4<Double>]{stride(from:0,to:v.count,by:4).map{SIMD4(v[$0],v[$0+1],v[$0+2],v[$0+3])}}
private struct Counts{var views=0,rows=0,words=0,maxRows=0,parked=0,stale=0,bodyRefusals=0,quiet=0}
private func compare(_ actual:CityTrafficDebrisSelectionX42,_ source:Source.View,_ label:String,_ counts:inout Counts)throws{
    try require(actual.rows.count==source.ids.count,label+" original debris count")
    try require(actual.rows.map(\.id)==source.ids.map(\.id)&&actual.rows.map(\.fragment)==source.ids.map(\.fragment),label+" original FIFO/group order")
    for (i,pair) in zip(actual.rows,source.ids).enumerated(){
        let (got,want)=pair,words=Array(source.words[16*i..<16*i+16]),colors=Array(source.colors[3*i..<3*i+3])
        try require(got.words==words,label+"/\(want.id)/\(want.fragment) original Three matrix")
        try require(got.colors==colors,label+"/\(want.id)/\(want.fragment) original palette")
        let packed=actual.columns[(5*i)..<(5*i+5)]
        let matrix=packed.prefix(4).flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
        let c=packed.last!
        try require(matrix==words&&[c.x.bitPattern,c.y.bitPattern,c.z.bitPattern]==colors&&c.w==1,label+" GPU ABI")
        counts.words+=19
        if want.id>=288{counts.parked+=1}
    }
    if source.query.quiet{try require(actual.rows.isEmpty,label+" quiet original suppresses fragments");counts.quiet+=1}
    counts.rows+=actual.rows.count;counts.views+=1;counts.maxRows=max(counts.maxRows,actual.rows.count)
}
@main private struct DebrisChecks {
    @MainActor static func main(){do{try run()}catch{print("X42_DEBRIS_FAIL \(error)");exit(1)}}
    @MainActor private static func run()throws{
        let a=CommandLine.arguments
        #if X42_APPLE_DEBRIS_GPU
        try require(a.count==9,"source, pack, registry, west archive, traffic base terrain, Metal library, raster manifest, raw reference")
        #else
        try require(a.count==6,"source, pack, registry, west archive, traffic base terrain")
        #endif
        func data(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let sourceBytes=try data(1)
        try require(CityArchiveDigest.hex(sourceBytes)=="a21eeb6021133744383a21280198fd72e1bad912f61233ef6abfe8a7f1a26bea","source tape seal")
        let source=try JSONDecoder().decode(Source.self,from:sourceBytes)
        try require(source.pin==CityTileGrid.sourceRevision&&source.tree==CityTileGrid.sourceTree&&source.packSHA==CityTrafficDebrisArchiveX42.sourceSHA,"source pin")
        let pack=try CityTrafficDebrisArchiveX42(data:data(2)),registry=try CityTrafficRegistry(data:data(3)),west=try CityTileArchive(data:data(4),scope:.qualifiedWest)
        var corrupt=try data(2);corrupt[952]^=1
        do{_=try CityTrafficDebrisArchiveX42(data:corrupt);throw Failure("altered angle table accepted")}catch CityTrafficDebrisErrorX42.source{}
        let ground=try CityTrafficOnlyTerrain.load(from:URL(fileURLWithPath:a[5]))
        let session=try CityVehicleSession(archive:west,start:.trafficWestTruck,tiles:[169,170,187,188],capacity:4,
             referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
             trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        let lease=session.lease,authority=try CityTrafficDebrisAuthorityX42(session:session,archive:pack)
        let body=try CityTrafficFullContextAuthority(session:session,registry:registry,trafficTerrain:ground)
        let br=try body.begin()
        var run=try authority.begin(),counts=Counts(),current:CityTrafficDebrisAuthorityX42.Frame?,previousTick=0
        #if X42_APPLE_DEBRIS_GPU
        let gpuCheck=try CityX42DebrisAppleChecks(archive:pack,library:URL(fileURLWithPath:a[6]),manifest:URL(fileURLWithPath:a[7]),raw:URL(fileURLWithPath:a[8]))
        #endif
        for input in source.live{
            let label="actual truck209/\(input.tick)"
            if let raw=input.raw{
                _=try session.step(raw,lease:lease)
                if let p=current{try require(!authority.matchesCurrent(p,run:run,query:p.query),label+" stale prior tick");counts.stale+=1;current=nil}
            }
            let s=session.snapshot,p=s.pose.body
            try require(s.ticks==input.tick&&s.pose.time==input.clock&&s.recoveryWarp==input.warp&&abs(p.x-input.x)<1e-10&&abs(p.z-input.z)<1e-10&&session.tileIDs.contains(input.owner),label+" native source state")
            guard let h=try session.trafficHistory(lease:lease)else{throw Failure(label+" no live history")}
            try require(h.bursts==input.bursts.map(\.native),label+" actual source burst ledger")
            for v in input.views{
                let f=try authority.capture(v.query,run:run)
                try require(authority.matchesCurrent(f,run:run,query:v.query)&&f.stamp.ticks==input.tick&&f.stamp.windowRevision==session.trafficWindowRevisionX41,label+" live owner")
                if let old=current{try require(!authority.matchesCurrent(old,run:run,query:old.query),label+" superseded live capture");counts.stale+=1}
                current=f
                try compare(f.selection,v,label, &counts)
                let plan=try CityTrafficDebrisDrawPlanX42(authority:authority,run:run,query:v.query,frame:f,glClip:clip(v.clip!),glProjection:clip(v.projection!),view:clip(v.view!),width:512,height:512)
                try require(plan.isCurrent(),label+" exact clip and live plan")
                if input.tick==0{
                    var distant=clip(v.projection!)
                    let far=2000.0,n=0.1
                    distant[2].z = -2/(far-n);distant[3].z = -(far+n)/(far-n)
                    do{_=try CityTrafficDebrisDrawPlanX42(authority:authority,run:run,query:v.query,frame:f,glClip:clip(v.clip!),glProjection:distant,view:clip(v.view!),width:512,height:512);throw Failure(label+" unsupported fog projection admitted")}
                    catch CityTrafficDebrisErrorX42.unsupportedFog{}
                }
                // Original full-body authority still fails closed pending
                // a product combined command-buffer admission.
                if !v.ids.isEmpty {
                    do{_=try body.capture(v.query,run:br);throw Failure(label+" X41 body-only omission admitted")}
                    catch CityFullTrafficError.unavailableDebris{counts.bodyRefusals+=1}
                }else{_=try body.capture(v.query,run:br)}
                #if X42_APPLE_DEBRIS_GPU
                try gpuCheck.check(tick:input.tick,authority:authority,run:run,frame:f,clip:clip(v.clip!),projection:clip(v.projection!),view:clip(v.view!))
                #endif
                try require(s==session.snapshot && h==session.snapshot.trafficHistory,label+" visual changed physics")
            }
            if input.tick==0,let f=current{
                let original=session.tileIDs
                _=try session.admit(original,lease:lease)
                try require(authority.matchesCurrent(f,run:run,query:f.query),label+" identical window no-op")
                _=try session.admit([169,170],lease:lease)
                try require(!authority.matchesCurrent(f,run:run,query:f.query),label+" window B accepted stale frame")
                _=try session.admit(original,lease:lease)
                try require(!authority.matchesCurrent(f,run:run,query:f.query),label+" A/B/A accepted old frame")
                let fresh=try authority.capture(f.query,run:run)
                try session.pause(lease:lease)
                try require(!authority.matchesCurrent(fresh,run:run,query:f.query),label+" paused frame current")
                authority.invalidate();try session.resume(lease:lease);run=try authority.begin()
                try require(!authority.matchesCurrent(fresh,run:run,query:f.query),label+" run resurrection")
                counts.stale+=4;current=nil
            }
            if input.tick==285,let f=current{
                let q=CityTrafficVisualQuery(reach:.nan,eco:true,quiet:true,planes:[])
                do{_=try authority.capture(q,run:run);throw Failure(label+" invalid query admitted")}catch CityTrafficDebrisErrorX42.query{}
                try require(!authority.matchesCurrent(f,run:run,query:f.query),label+" bad query kept frame")
                counts.stale+=1;current=nil
            }
            previousTick=input.tick
        }
        try require(previousTick==480,"complete actual source drive")
        for r in source.componentCases{
            for v in r.views{
                // Independent component source ledger only; cannot mint an
                // actual render receipt. Includes parked ID and six FIFO.
                let s=try CityTrafficDebrisSelectionX42.select(archive:pack,bursts:r.bursts.map(\.native),x:r.x,z:r.z,
                                                             clock:r.clock,eco:v.query.eco,quiet:v.query.quiet)
                try compare(s,v,"source component \(r.name)/\(r.row)",&counts)
            }
        }
        authority.retire();body.retire();_=try session.retire(lease:lease)
        do{_=try authority.begin();throw Failure("retired owner accepted")}catch CityTrafficDebrisErrorX42.retired{}
        try require(counts.views==source.stats.frames&&counts.rows==source.stats.rows&&counts.maxRows==60&&counts.parked>0&&counts.bodyRefusals==8&&counts.quiet==source.stats.quiet,"required source lifecycle and coverage")
        #if X42_APPLE_DEBRIS_GPU
        try gpuCheck.finish()
        #endif
        print("X42_DEBRIS_PASS ticks=\(previousTick) views=\(counts.views) rows=\(counts.rows) exactMatrixColorWords=\(counts.words) maximum=\(counts.maxRows) parkedRows=\(counts.parked) quiet=\(counts.quiet) X41BodyRefusals=\(counts.bodyRefusals) stale=\(counts.stale)")
    }
}
