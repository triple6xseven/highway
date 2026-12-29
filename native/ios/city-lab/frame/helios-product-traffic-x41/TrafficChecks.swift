import Foundation
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure(what)}}
private struct Source:Decodable {
    struct Mark:Decodable{let id:Int,value:Double}
    struct Row:Decodable{
        let id:Int,truck:Bool,paint:Int,braking:Bool
        let x,z:Double,center:Int,owners:[Int],disposition:String
        let words:[UInt32]?,centerY:Double?,axles:[Double]?
    }
    struct View:Decodable{
        let name:String,query:CityTrafficVisualQuery,clip:[Double],rows:[Row],batches:[[Int]],chips:Int
        let material:[[Float]]?,width,height:Int?
    }
    struct Tick:Decodable {
        let tick,warp,owner:Int,x,z,time:Double
        let command:PassAssistCommand?,hidden:[Mark],views:[View]
    }
    struct Trace:Decodable{let start:CitySessionStart,rows:[Tick]}
    struct Stats:Decodable{
        let queryCount,drawFrames,candidateRows,poseRows,hidden,culled,capped,chipFrames,chips,crossTilePoses:Int
    }
    let pin,tree,oracleSHA,advancedSHA:String,stats:Stats,traces:[Trace]
}
private struct Counts{
    var ticks=0,frames=0,chase=0,blocked=0,candidateRows=0,poses=0,hidden=0,culled=0,capped=0
    var exactHeight=0,nearHeight=0,crossTile=0,foreign=0,legacyEqual=0,stale=0,windowChanges=0
    var heightResidual=0.0
}
private func columns(_ words:[SIMD4<Float>])->[[UInt32]]{
    stride(from:0,to:words.count,by:4).map{i in
        words[i..<i+4].flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
    }
}
private func clip(_ v:[Double])->[SIMD4<Double>]{stride(from:0,to:v.count,by:4).map{SIMD4(v[$0],v[$0+1],v[$0+2],v[$0+3])}}
@main private struct TrafficChecks {
    @MainActor static func main(){do{try run()}catch{print("X41_TRAFFIC_FAIL \(error)");exit(1)}}
    @MainActor private static func run()throws{
        let a=CommandLine.arguments
        #if X41_APPLE_TRAFFIC_GPU
        try require(a.count==12,"host inputs plus actual Metal library, raster manifest, raw source raster")
        #else
        try require(a.count==9,"traffic fixture, registry, old/new archive, source ground, moving mesh, visual context, City assets")
        #endif
        func bytes(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let source=try JSONDecoder().decode(Source.self,from:bytes(1))
        try require(source.pin==CityTileGrid.sourceRevision && source.tree==CityTileGrid.sourceTree &&
                    source.oracleSHA=="3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957" &&
                    source.advancedSHA=="de5b15a986dc0104a356ea6ec2f8eba835971ec870da1dc25aef3d2de76f96ff","source locks")
        let registry=try CityTrafficRegistry(data:bytes(2))
        let west=try CityTileArchive(data:bytes(3),scope:.qualifiedWest),expanded=try CityTileArchive(data:bytes(4),scope:.qualifiedHeliosX36)
        let ground=try CityTrafficOnlyTerrain.load(from:URL(fileURLWithPath:a[5])),mesh=try CityTrafficMeshArchive(data:bytes(6))
        let resource=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[7]),cityAssetsRoot:URL(fileURLWithPath:a[8]))
        #if X41_APPLE_TRAFFIC_GPU
        let gpuCheck=try CityX41TrafficRasterChecks(mesh:mesh,library:URL(fileURLWithPath:a[9]),manifest:URL(fileURLWithPath:a[10]),raw:URL(fileURLWithPath:a[11]))
        #endif
        var counts=Counts()
        for trace in source.traces{
            let legacy=trace.start == .trafficWestTruck,archive=legacy ? west:expanded
            let session=try CityVehicleSession(archive:archive,start:trace.start,tiles:legacy ? [169,170,187,188]:[trace.rows[0].owner],capacity:4,
                 referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                 trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,
                 recoverPolicy:.qualifiedLocalStock,trafficGround:legacy ? nil:ground)
            let lease=session.lease,admission=try CityHeliosSessionAdmission(session:session,archive:archive,run:11)
            let authority=try CityTrafficFullContextAuthority(session:session,registry:registry,trafficTerrain:ground)
            let control=try CityTrafficFullContextAuthority(session:session,registry:registry,resource:resource)
            var gen=try authority.begin();let cgen=try control.begin()
            var current:CityTrafficFullContextAuthority.Frame?
            for input in trace.rows{
                let name="\(trace.start.rawValue)/\(input.tick)"
                if let command=input.command{
                    let revision=session.trafficWindowRevisionX41
                    if !legacy{_=try admission.admit(request:11,liveRun:11,lease:lease)}
                    if revision != session.trafficWindowRevisionX41{counts.windowChanges+=1}
                    _=try session.step(command,lease:lease);counts.ticks+=1
                    if let prior=current{
                        try require(!authority.matchesCurrent(prior,run:gen,query:prior.query),"old physical tick accepted \(name)");counts.stale+=1;current=nil
                    }
                }
                let s=session.snapshot,p=s.pose.body
                try require(s.ticks==input.tick && s.pose.time==input.time && s.recoveryWarp==input.warp && abs(p.x-input.x)<1e-10 && abs(p.z-input.z)<1e-10,name+" actual native snapshot")
                try require(session.tileIDs.count<=4 && session.tileIDs.contains(input.owner) && (try CityTileGrid.owner(p.x,p.z))==input.owner,name+" actual resident player owner")
                guard let history=try session.trafficHistory(lease:lease)else{throw Failure(name+" no live history")}
                var hidden=[Double](repeating:0,count:288)
                for h in input.hidden{hidden[h.id]=h.value}
                try require(history.hiddenUntil==hidden,name+" original moving hide ledger")
                for v in input.views{
                    let label=name+"/"+v.name
                    // Source-visible debris cannot be hidden behind an
                    // otherwise valid body-only plan. A failed capture
                    // also revokes the previous same-owner receipt.
                    if v.chips>0{
                        do{_=try authority.capture(v.query,run:gen);throw Failure(label+" accepted missing source debris")}
                        catch CityFullTrafficError.unavailableDebris{counts.blocked+=1}
                        if let prior=current{try require(!authority.matchesCurrent(prior,run:gen,query:prior.query),label+" failed capture resurrected previous")}
                        current=nil
                        continue
                    }
                    let f=try authority.capture(v.query,run:gen)
                    try require(f.stamp.windowRevision==session.trafficWindowRevisionX41 && f.stamp.ticks==input.tick &&
                     f.stamp.clock==input.time && f.stamp.warp==input.warp && authority.matchesCurrent(f,run:gen,query:v.query),label+" fresh actual receipt")
                    if let prior=current{try require(!authority.matchesCurrent(prior,run:gen,query:prior.query),label+" old query still current");counts.stale+=1}
                    current=f
                    try require(f.rows.map(\.id)==v.rows.map(\.id) && [f.sedanIDs,f.truckIDs]==v.batches,label+" ordered original candidate/compacted draw IDs")
                    let poses=v.rows.filter{$0.words != nil}
                    try require(columns(f.sedan)==poses.filter{!$0.truck}.map{$0.words!} && columns(f.truck)==poses.filter{$0.truck}.map{$0.words!},label+" original instance GPU words")
                    for (n,e) in zip(f.rows,v.rows){
                        let caseName:String
                        switch n.disposition{
                        case .hidden:caseName="hidden";counts.hidden+=1
                        case .culled:caseName="culled";counts.culled+=1
                        case .capped:caseName="capped";counts.capped+=1
                        case .pose:caseName="pose";counts.poses+=1
                        }
                        let rowLabel=label+"/\(e.id)"
                        try require(n.id==e.id && n.truck==e.truck && n.paint==e.paint && n.braking==e.braking && caseName==e.disposition && n.words==e.words,rowLabel+" original row")
                        counts.candidateRows+=1
                        if let w=n.words,let y=n.centerY,let heights=n.axles,let ey=e.centerY,let expected=e.axles{
                            try require(w.count==16 && heights.count==4 && expected.count==4,rowLabel+" source axle dimensions")
                            for (a,b) in zip([y]+heights,[ey]+expected){
                                let error=abs(a-b)
                                try require(error<=1e-10,rowLabel+" original center/axle sample")
                                counts.heightResidual=max(counts.heightResidual,error)
                                if a==b{counts.exactHeight+=1}else{counts.nearHeight+=1}
                            }
                            if e.center != input.owner || e.owners.contains(where:{$0 != input.owner}){counts.crossTile+=1}
                            if !session.tileIDs.contains(e.center) || e.owners.contains(where:{!session.tileIDs.contains($0)}){counts.foreign+=1}
                        }else{try require(n.words==nil && n.centerY==nil && n.axles==nil && e.words==nil,rowLabel+" partial draw")}
                    }
                    // Old full visual resource and new compressed typed
                    // base lattice must compute the same rows, not a
                    // second fitted physics transform. Test all queries.
                    let old=try control.capture(v.query,run:cgen)
                    try require(old.rows==f.rows && old.sedan==f.sedan && old.truck==f.truck && old.sedanIDs==f.sedanIDs && old.truckIDs==f.truckIDs,label+" original full visual context discrepancy")
                    counts.legacyEqual+=1
                    if v.name=="chase"{
                        let mat=try CityStockTerrainUniforms.clearHeliosChase(v.material!)
                        let plan=try CityTrafficComposedPlan(authority:authority,run:gen,query:v.query,frame:f,glClipColumns:clip(v.clip),material:mat,width:v.width!,height:v.height!,archive:mesh)
                        try require(plan.isCurrent() && plan.width==896 && plan.height==414,label+" current composed native draw plan")
                        counts.chase+=1
                        #if X41_APPLE_TRAFFIC_GPU
                        try gpuCheck.check(start:trace.start.rawValue,tick:input.tick,authority:authority,run:gen,frame:f,clip:clip(v.clip),material:mat)
                        #endif
                        if input.tick==0{
                            // A true source clip is not a caller permit to
                            // swap the frustum or render with a foreign run.
                            var wrong=clip(v.clip);wrong[3].x+=0.1
                            do{_=try CityTrafficComposedPlan(authority:authority,run:gen,query:v.query,frame:f,glClipColumns:wrong,material:mat,width:v.width!,height:v.height!,archive:mesh);throw Failure(label+" bad clip admitted")}
                            catch CityTerrainContextDrawError.unsupported{}
                        }
                    }
                    try require(session.snapshot==s && session.trafficWindowRevisionX41==f.stamp.windowRevision,label+" render changed physics/window")
                    counts.frames+=1
                }
                if input.tick==0,!legacy,let f=current{
                    let original=session.tileIDs,oldRevision=session.trafficWindowRevisionX41
                    _=try session.admit(original,lease:lease)
                    try require(authority.matchesCurrent(f,run:gen,query:f.query) && oldRevision==session.trafficWindowRevisionX41,name+" no-op prefetch changed frame")
                    let near=input.owner-1
                    _=try session.admit(([near]+original).sorted(),lease:lease)
                    try require(session.snapshot==s && !authority.matchesCurrent(f,run:gen,query:f.query),name+" same-tick window change accepted old frame")
                    _=try session.admit(original,lease:lease)
                    try require(session.snapshot==s && !authority.matchesCurrent(f,run:gen,query:f.query),name+" A/B/A window return resurrected frame")
                    counts.stale+=2
                    let fresh=try authority.capture(f.query,run:gen)
                    try session.pause(lease:lease)
                    try require(!authority.matchesCurrent(fresh,run:gen,query:f.query),name+" paused frame accepted")
                    // Stage owns explicit run cut on pause/resume.
                    authority.invalidate();try session.resume(lease:lease);gen=try authority.begin()
                    try require(!authority.matchesCurrent(fresh,run:gen,query:f.query),name+" resumed old frame")
                    counts.stale+=2;current=nil
                }
                if input.tick==285,legacy,let prior=current,let impact=input.views.first{
                    // Same-tick quiet success -> normal missing debris is
                    // a real failed preparation, not just stale after tick.
                    do{_=try authority.capture(impact.query,run:gen);throw Failure(name+" normal debris omitted")}
                    catch CityFullTrafficError.unavailableDebris{}
                    try require(!authority.matchesCurrent(prior,run:gen,query:prior.query),name+" same-tick failed capture preserved frame")
                    counts.stale+=1;current=nil
                }
            }
            if let prior=current{
                let bad=CityTrafficVisualQuery(reach:.nan,eco:true,quiet:true,planes:[])
                do{_=try authority.capture(bad,run:gen);throw Failure("invalid query accepted")}catch CityFullTrafficError.invalidQuery{}
                try require(!authority.matchesCurrent(prior,run:gen,query:prior.query),"invalid same-owner query resurrected frame")
            }
            authority.retire();control.retire();_=try session.retire(lease:lease)
            do{_=try authority.begin();throw Failure("retired owner accepted")}catch CityFullTrafficError.retired{}
        }
        try require(counts.ticks==1550 && counts.frames==source.stats.drawFrames && counts.chase==1202 && counts.blocked==source.stats.chipFrames &&
                    counts.foreign>0 && counts.crossTile>0 && counts.legacyEqual==counts.frames && counts.hidden>0 && counts.culled>0 && counts.windowChanges>=2 && counts.stale>1200,
                    "required real source and live negative control coverage")
        #if X41_APPLE_TRAFFIC_GPU
        try gpuCheck.finish()
        #endif
        print("X41_TRAFFIC_PASS ticks=\(counts.ticks) bodyFrames=\(counts.frames) chase=\(counts.chase) omittedFullFramesRejected=\(counts.blocked) candidates=\(counts.candidateRows) poses=\(counts.poses) hidden=\(counts.hidden) culled=\(counts.culled) capped=\(counts.capped) exactHeights=\(counts.exactHeight) nearHeights=\(counts.nearHeight) maxResidual=\(counts.heightResidual) crossTilePoses=\(counts.crossTile) externalWindowPoses=\(counts.foreign) oldVisualParity=\(counts.legacyEqual) windowChanges=\(counts.windowChanges) staleReceipts=\(counts.stale)")
    }
}
