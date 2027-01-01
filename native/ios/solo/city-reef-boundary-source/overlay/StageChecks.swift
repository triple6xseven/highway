import Foundation
@main @MainActor enum Observed91ReefBoundaryChecks {
    struct Witness:Decodable {
        struct State:Decodable {let x,z:Double,owner:Int}
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let sourceRevision,sourceTree,label:String,rows:[Row]
    }
    struct Spec {let label,sha,paletteSHA:String,ticks:Int,selected:Set<Int>}
    struct Seam:Decodable{let x,z,distance:Double,visible:Bool,origin:[Double]?,matrix:[Double]?,abyss:Double}
    enum Failure:Error {case check(String)}
    static func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T {guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ body:()throws->Void)throws {
        do{try body()}catch{if error is Failure{throw error};return};throw Failure.check("expected old lane refusal")
    }
    static func main()throws {
        let args=CommandLine.arguments
        try require(args.count==5,"resources, original tapes, original palette binaries, original boundary captures")
        let root=URL(fileURLWithPath:args[1],isDirectory:true),tapes=URL(fileURLWithPath:args[2],isDirectory:true),out=URL(fileURLWithPath:args[3],isDirectory:true)
        let bound=URL(fileURLWithPath:args[4],isDirectory:true)
        let mesh=try CityReefBoundaryGeometry.original()
        let bytes=try Data(contentsOf:bound.appendingPathComponent("ReefBoundary.mesh.bin"))
        try require(bytes==mesh.vertices+mesh.indices&&mesh.vertices.count==1440&&mesh.indices.count==528&&CityArchiveDigest.hex(bytes)==CityReefBoundaryGeometry.meshSHA,"exact authentic original mesh and station/index words")
        let seams=try Data(contentsOf:bound.appendingPathComponent("boundary-seams.json"))
        try require(CityArchiveDigest.hex(seams)=="38bab0b93e9ae6f814117905bdeb2c163383ac9914b581b114feb68de41de5e1","exact original actual Three seam observations")
        var shifted=0,visibleSeam=0,seamResidual=0.0
        for r in try JSONDecoder().decode([Seam].self,from:seams){
            let p=try CityReefBoundaryPlacement.source(x:r.x,z:r.z)
            let residual=abs(p.signedDistance-r.distance)
            seamResidual=max(seamResidual,residual)
            try require(residual<=5e-10&&p.visible==r.visible,"exact original strict visibility near seam x=\(r.x) z=\(r.z) distance \(p.signedDistance) vs \(r.distance)")
            if let o=p.origin{
                visibleSeam+=1;if o.x != 0 || o.z != 0{shifted+=1}
                try require(r.origin==[o.x,o.y,o.z]&&r.matrix?.count==16&&r.matrix?[12]==o.x&&r.matrix?[13]==o.y&&r.matrix?[14]==o.z,"same original Three translated world matrix")
            }else{try require(r.origin==nil&&r.matrix==nil,"hidden source no draw")}
        }
        try require(shifted==1176&&visibleSeam>shifted,"original seam shifted visible count")
        for (x,z) in [(Double.infinity,0),(0,Double.nan),(10_000_001,0)]{
            try reject{_=try CityReefBoundaryPlacement.source(x:x,z:z)}
        }
        print("REEF_BOUNDARY_SEAM_PASS rows=2375 visible=\(visibleSeam) shifted=\(shifted) maxResidual=\(seamResidual) geometryBytes=1968 stride=16 triangles=88")
        let physicalRoot=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),height=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let old=CityExpandedWorldDomain.extended48,next=CityExpandedWorldDomain.observed91
        try require(CityExpandedWorldDomain.product==old&&next.available&&CityTileGrid.asterionSceneIDs==old.tileIDs,"strict physical91 not visual admission")
        let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:next,heightRoot:height)
        let composed=root.appendingPathComponent("CityComposedVisualAssetsV1",isDirectory:true),cityAssets=composed.appendingPathComponent("CityPracticeAssets",isDirectory:true)
        let legacy=try CityPracticeResourceBundle.load(root:cityAssets)
        let terrain=try CityTerrainVisualResource.load(contextRoot:composed.appendingPathComponent("CityTerrainVisualContextV1",isDirectory:true),cityAssetsRoot:cityAssets)
        let obstacles=try Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json"))
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        // Parent's two hardened drawable factories stay closed; source-only
        // typed CPU frame does not turn them into a playable scene.
        try reject{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)}
        // Old selected48 ACTUAL ordinary dry source still cannot mint a
        // new boundary proof (host flag does not change the old scope).
        let oldPhysical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:old,heightRoot:height)
        let oldSession=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:oldPhysical,domain:old,streamDigest:stream,digest:digest)
        _=try need(oldSession.handlers(),"old actual Stage handlers")
        try require(oldSession.confirmAttachment(true),"old attachment")
        oldSession.setFocused(true);oldSession.certifyLayout(true)
        let oldRun=try oldSession.resume()
        try reject{_=try oldSession.openObserved91ReefSource(run:oldRun,terrain:terrain,obstacles:obstacles)}
        try require(try oldSession.openAsterionSource(run:oldRun,terrain:terrain,obstacles:obstacles),"old dry private source intact")
        let oldBase=try need(oldSession.advance(at:999,run:oldRun),"old baseline")
        let oldFrame=try need(try oldSession.prepareAsterionSource(run:oldRun,width:986,height:455),"old actual dry source")
        try require(oldBase.committed==0&&oldFrame.palette.words[13]==0 && !oldFrame.observed91ReefSourceQualified,"old dry ordinary authority")
        _=try CityStockTerrainUniforms.asterionSceneCandidate(oldFrame)
        try reject{_=try CityReefBoundaryDrawPlan.prepare(oldFrame)}
        try require(try oldSession.withObserved91ReefSource(oldFrame,{_ in true})==nil,"ordinary dry new boundary denied")
        try oldSession.retire()
        let specs:[Spec]=[
            .init(label:"north-spine",sha:"d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914",paletteSHA:"81b09274d4f951e02bb7207a80fd85f4f3af96b1397b061529731ed77121d9ce",ticks:12582,selected:[0,3855,3856,5034,5456,5457,5463,5470,5480,5488,5533,5574,5615,5677,5691,10000,12582]),
            .init(label:"east-glassline",sha:"5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b",paletteSHA:"06e2a27b97d8984ad151abf6d0b9e6a3e1c1a304edb3a615d08910402a6c1762",ticks:22919,selected:[0,3855,3856,5457,5463,5488,5574,5691,10000,10850,10933,10934,10950,12698,12699,22919]),
            .init(label:"west-lateral",sha:"6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb",paletteSHA:"6a629ee1a9e597ea6e3101952f4a9aa0a83689ed86cc202b35fe4805ece08992",ticks:12783,selected:[0,3855,3856,5457,5463,5488,5574,5691,9356,9357,12687,12688,12783]),
            .init(label:"west-bridge",sha:"b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4",paletteSHA:"da84e680c50b3a6d2912af184c32607bfcaa4f923aad1acfbfbf7485df467e5e",ticks:14767,selected:[0,7541,7542,12161,12619,12620,12626,12654,12701,12745,12788,12855,12869,14486,14487,14767])
        ]
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        var packets=[[String:Any]](),totalRows=0,totalValues=0,depthRows=0,totalExact=0,actualPackets=0,staleDenied=0,rawDenied=0,oldLegal=0,oldRejected=0,maxULP:UInt32=0,maxAbsolute=0.0,totalDrawEntries=0
        let boundaryPins=["north-spine":"b050fba8b5fa2e883866b1055bb9fd38c805363c35c3c4ce576879c9e9aa6c2c","east-glassline":"f024b88713767be495feafd92e85693bad15eab9057ac2c258691a6196a6d08d","west-lateral":"a782fe471b864eaafd12537b50b91f9415b5fb389dbe72804cf2bf27f1132823","west-bridge":"f0f28dc97900c3c167adca501700677d9027691dfba8e4de7ed442af62aed370"]
        var visibleRows=0,hiddenRows=0,dryVisibleRows=0,reefHiddenRows=0,changes=0,drawPackets=0,hiddenPackets=0,drawDry=0,hiddenReef=0,boundaryResidual=0.0,uniformWords=0
        for spec in specs {
            let boundaryBytes=try Data(contentsOf:bound.appendingPathComponent(spec.label+".boundary.f64le"))
            try require(boundaryBytes.count==(spec.ticks+1)*32&&CityArchiveDigest.hex(boundaryBytes)==boundaryPins[spec.label],"exact original actual Three route boundary oracle")
            var previousVisible:Bool?
            let bytes=try Data(contentsOf:tapes.appendingPathComponent(spec.label+".json")),paletteData=try Data(contentsOf:out.appendingPathComponent(spec.label+".palette.u32le"))
            try require(digest(bytes)==spec.sha&&digest(paletteData)==spec.paletteSHA&&paletteData.count==(spec.ticks+1)*64,"exact original source tape and palette")
            let w=try JSONDecoder().decode(Witness.self,from:bytes)
            try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.label==spec.label&&w.rows.count==spec.ticks,"pinned source")
            let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)
            let handlers=try need(session.handlers(),"actual handlers");try require(session.confirmAttachment(true),"single attached owner")
            session.setFocused(true);session.certifyLayout(true)
            let run=try session.resume(),owner=session.physicalOwnerForHost
            try require(try session.openObserved91ReefSource(run:run,terrain:terrain,obstacles:obstacles),"exact private Stage qualification source")
            try require(try !session.openObserved91ReefSource(run:run,terrain:terrain,obstacles:obstacles),"duplicate source denied")
            var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,previous:CityAsterionSourceFrame?
            try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedals")
            touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
            func vector(_ q:SIMD4<Float>)->[Float]{[q.x,q.y,q.z,q.w]}
            func dv(_ q:SIMD4<Double>)->[Double]{[q.x,q.y,q.z,q.w]}
            func compare(_ tick:Int,_ id:Int)throws {
                let readout=session.readout
                let p=try need(try session.observed91ReefPaletteForHost(run:run),"actual Stage interval palette")
                try require(p.owner==id&&readout.snapshot.ticks==tick&&session.physicalOwnerForHost==owner&&p.words.count==16,"same actual current owner")
                totalRows+=1;if p.words[13]>0{depthRows+=1}
                let b=readout.snapshot.pose.body,placement=try CityReefBoundaryPlacement.source(x:b.x,z:b.z)
                func original(_ j:Int)->Double{
                    let data=boundaryBytes.withUnsafeBytes{UInt64(littleEndian:$0.loadUnaligned(fromByteOffset:tick*32+j*8,as:UInt64.self))}
                    return Double(bitPattern:data)
                }
                let residual=abs(placement.signedDistance-original(0));boundaryResidual=max(boundaryResidual,residual)
                try require(residual<=5e-10&&placement.visible==(original(1)==1),"actual route exact original wall visibility \(spec.label) \(tick)")
                if let origin=placement.origin{
                    visibleRows+=1;if p.words[13]==0{dryVisibleRows+=1}
                    try require(origin.x==original(2)&&origin.y==0&&origin.z==original(3),"exact original periodic image")
                }else{hiddenRows+=1;if p.words[13]>0{reefHiddenRows+=1}}
                if let prev=previousVisible,prev != placement.visible{changes+=1}
                previousVisible=placement.visible
                for j in 0..<16 {
                    let ref=paletteData.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:tick*64+j*4,as:UInt32.self))}
                    let value=p.words[j].bitPattern,u=(ref>value ? ref-value:value-ref),residual=abs(Double(Float(bitPattern:ref))-Double(p.words[j]))
                    maxULP=max(maxULP,u);maxAbsolute=max(maxAbsolute,residual);totalValues+=1;if u==0{totalExact+=1}
                    try require(residual<=1e-7,"palette mismatch \(spec.label) tick=\(tick) word=\(j) value=\(p.words[j]) original=\(Float(bitPattern:ref))")
                }
                if let stale=previous {
                    try require(try session.withObserved91ReefSource(stale,{_ in true})==nil,"stale prior frame denied")
                    staleDenied+=1;previous=nil
                }
                if !spec.selected.contains(tick){
                    try require(try session.observeSelectedOrbitalHost(run:run,width:986,height:455),"actual source camera/air timeline")
                    return
                }
                let f=try need(try session.prepareAsterionSource(run:run,width:986,height:455),"actual Stage current source frame")
                try require(f.tick==tick&&f.observed91ReefSourceQualified&&f.population==nil&&f.palette.words==p.words&&f.sourceReadout==readout&&session.acceptsAsterionSource(f) && !f.productionAvailable && !session.presentationAvailable,"source-only genuine receipt")
                let material=try need(try session.withObserved91ReefSource(f,{current in try CityStockTerrainUniforms.observed91ReefSourceCandidate(current)}),"live typed material")
                let wall=try need(try session.withObserved91ReefSource(f,{current in try CityReefBoundaryDrawPlan.prepare(current)}),"current source-only boundary packet")
                try require(wall.sourceID==f.sourceID&&wall.cameraID==f.camera.id&&wall.tick==tick&&wall.owner==id&&wall.placement==placement&&wall.sourceAbyss.bitPattern==p.words[13].bitPattern&&wall.width==986&&wall.height==455&&CityReefBoundaryDrawPlan.renderOrder==8,"same actual current boundary source")
                var boundaryUniform:[[Float]]?=nil
                if let u=wall.uniform,let o=placement.origin{
                    drawPackets+=1;if p.words[13]==0{drawDry+=1}
                    try require(wall.drawCalls==1&&wall.indexCount==264,"one original shared-pass indexed surface")
                    let clip=try CityTerrainContextClip.pack(f.camera.view.glClip,planes:f.camera.terrainInput.planes)
                    let expected=clip+[SIMD4(material.vectors[0].x,material.vectors[0].y,material.vectors[0].z,material.vectors[12].y),SIMD4(Float(o.x),0,Float(o.z),0)]
                    try require(u.wordsForHost.count==6&&expected.count==6,"exact 96-byte uniform")
                    for (a,e) in zip(u.wordsForHost,expected){for j in 0..<4{uniformWords+=1;try require(a[j].bitPattern==e[j].bitPattern,"exact frame/eye/tide/origin uniform word")}}
                    boundaryUniform=u.wordsForHost.map(vector)
                }else{
                    hiddenPackets+=1;if p.words[13]>0{hiddenReef+=1}
                    try require(wall.uniform==nil && !placement.visible&&wall.drawCalls==0&&wall.indexCount==0,"hidden pressure wall no draw/upload")
                }
                print("REEF_BOUNDARY_ACTUAL route=\(spec.label) tick=\(tick) owner=\(id) visible=\(placement.visible) depth=\(p.words[13]) distance=\(placement.signedDistance) draws=\(wall.drawCalls)")
                try require(material.vectors==f.materialWords && material.vectors[12].w==p.words[13]&&material.vectors[12].z==p.words[12],"material ABI retains real depth")
                let dryOld = CityTileGrid.asterionSceneIDs.contains(id)&&p.words[13]==0
                if dryOld{
                    try require(try CityStockTerrainUniforms.asterionSceneCandidate(f).vectors==material.vectors,"old dry material bit-identical")
                    oldLegal+=1
                }else{try reject{_=try CityStockTerrainUniforms.asterionSceneCandidate(f)};oldRejected+=1}
                if p.words[13]>0{
                    let words=material.vectors.map(vector)
                    try reject{_=try CityStockTerrainUniforms(words)}
                    try reject{_=try CityStockTerrainUniforms.clearHeliosChase(words)}
                    try reject{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(words,sourceX:0,sourceZ:127)}
                    rawDenied+=3
                }
                let draws=try CityTerrainContextDrawPlan(f.terrain,mesh:terrain),v=f.camera.view,t=f.camera.terrainInput,packed=try CityTerrainContextClip.pack(v.glClip,planes:t.planes)
                let entries=draws.batches.reduce(0){$0+$1.origins.count};try require(entries>0&&entries<=361&&packed.count==4,"original exact terrain bins and clip")
                actualPackets+=1;totalDrawEntries+=entries
                packets.append(["route":spec.label,"tick":tick,"owner":id,"x":readout.snapshot.pose.body.x,"z":readout.snapshot.pose.body.z,"palette":p.words,"material":material.vectors.map(vector),"width":t.width,"height":t.height,"eye":[v.eye.x,v.eye.y,v.eye.z],"target":[v.target.x,v.target.y,v.target.z],"fov":v.fov,"view":v.view.map(dv),"projection":v.projection.map(dv),"clip":v.clip.map(dv),"planes":v.planes,"metalClip":v.metalClip.map(vector),"reach":t.reach,"entries":entries,"sourceOnly":true,"boundaryVisible":placement.visible,"boundaryDistance":placement.signedDistance,"boundaryOrigin":placement.origin.map{[$0.x,$0.y,$0.z]} as Any? ?? NSNull(),"boundaryUniform":boundaryUniform as Any? ?? NSNull()])
                previous=f
                print("REEF_ACTUAL_FRAME route=\(spec.label) tick=\(tick) owner=\(id) wet=\(p.words[12]) depth=\(p.words[13]) draws=\(entries) noDrawable=true")
                // Preserve intermediate exact receipt even when a later route has a separate blocker.
                try JSONSerialization.data(withJSONObject:packets,options:[.sortedKeys]).write(to:bound.appendingPathComponent("boundary-native-frames.json"))
            }
            let start=try need(session.advance(at:1000,run:run),"actual baseline")
            try require(start.committed==0&&start.readout.snapshot.ticks==0,"actual baseline no tick")
            try compare(0,189)
            for (i,row) in w.rows.enumerated(){
                let r=row.command
                touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
                if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"actual arrow touch")};steer=r.steer}
                let step=try need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual tick")
                let b=step.readout.snapshot.pose.body,id=try CityTileGrid.owner(b.x,b.z)
                try require(step.committed==1&&step.discarded==0&&step.readout.snapshot.ticks==i+1&&id==row.state.owner&&abs(b.x-row.state.x)<2e-10&&abs(b.z-row.state.z)<2e-10,"actual exact source route \(spec.label) tick \(i+1)")
                try compare(i+1,id)
            }
            try require(previous != nil&&session.readout.snapshot.ticks==spec.ticks,"full source route")
            try session.retire()
            try require(try session.withObserved91ReefSource(previous!,{_ in true})==nil && !session.presentationAvailable,"retired receipt denied")
            staleDenied+=1
            print("REEF_ROUTE_PASS \(spec.label) ticks=\(spec.ticks) all original palettes exact timeline")
        }
        try require(totalRows>0&&actualPackets>0&&depthRows>0&&oldLegal>0&&oldRejected>0&&rawDenied>0,"positive, dry and legacy negative lanes")
        try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")
        try require(visibleRows==30112&&hiddenRows==32943&&dryVisibleRows==11646&&reefHiddenRows==3612&&changes==8&&drawPackets>0&&hiddenPackets>0&&drawDry>0&&hiddenReef>0&&uniformWords==drawPackets*24,"actual original boundary visibility including dry/inside negatives and all route transitions")
        print("OBSERVED91_REEF_BOUNDARY_STAGE_PASS rows=\(totalRows) visible=\(visibleRows) hidden=\(hiddenRows) dryVisible=\(dryVisibleRows) reefHidden=\(reefHiddenRows) visibilityChanges=\(changes) actualDrawPlanPackets=\(drawPackets) hiddenPackets=\(hiddenPackets) dryDrawPackets=\(drawDry) submergedHiddenPackets=\(hiddenReef) exactUniformWords=\(uniformWords) maxDistanceResidual=\(boundaryResidual) oldDryDenied=true actualGPU=false")
        print("OBSERVED91_REEF_SOURCE_PASS rows=\(totalRows) words=\(totalValues) exactFloatWords=\(totalExact) maxULP=\(maxULP) maxAbsolute=\(maxAbsolute) depthRows=\(depthRows) packets=\(actualPackets) staleDenied=\(staleDenied) rawDenied=\(rawDenied) oldDryEqual=\(oldLegal) oldScopeDenied=\(oldRejected) drawEntries=\(totalDrawEntries) actualDisplay=false")
    }
}
