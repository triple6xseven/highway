import Foundation
@main @MainActor enum Observed91ReefSourceChecks {
    struct Witness:Decodable {
        struct State:Decodable {let x,z:Double,owner:Int}
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let sourceRevision,sourceTree,label:String,rows:[Row]
    }
    struct Spec {let label,sha,paletteSHA:String,ticks:Int,selected:Set<Int>}
    enum Failure:Error {case check(String)}
    static func require(_ yes:Bool,_ what:String)throws {if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T {guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ body:()throws->Void)throws {
        do{try body()}catch{if error is Failure{throw error};return};throw Failure.check("expected old lane refusal")
    }
    static func main()throws {
        let args=CommandLine.arguments
        try require(args.count==4 || args.count==5,"resources, original tapes, original palette binaries, optional route")
        let root=URL(fileURLWithPath:args[1],isDirectory:true),tapes=URL(fileURLWithPath:args[2],isDirectory:true),out=URL(fileURLWithPath:args[3],isDirectory:true)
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
        let specs:[Spec]=[
            .init(label:"north-spine",sha:"d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914",paletteSHA:"81b09274d4f951e02bb7207a80fd85f4f3af96b1397b061529731ed77121d9ce",ticks:12582,selected:[0,5034,5456,5457,5463,5470,5480,5488,5533,5574,5615,5677,5691,10000,12582]),
            .init(label:"east-glassline",sha:"5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b",paletteSHA:"06e2a27b97d8984ad151abf6d0b9e6a3e1c1a304edb3a615d08910402a6c1762",ticks:22919,selected:[0,5457,5463,5488,5574,5691,10000,10850,10933,10934,10950,22919]),
            .init(label:"west-lateral",sha:"6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb",paletteSHA:"6a629ee1a9e597ea6e3101952f4a9aa0a83689ed86cc202b35fe4805ece08992",ticks:12783,selected:[0,5457,5463,5488,5574,5691,12783]),
            .init(label:"west-bridge",sha:"b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4",paletteSHA:"da84e680c50b3a6d2912af184c32607bfcaa4f923aad1acfbfbf7485df467e5e",ticks:14767,selected:[0,12161,12619,12620,12626,12654,12701,12745,12788,12855,12869,14767])
        ]
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        var packets=[[String:Any]](),skyStates=[[String:Any]](),skyOldDepthDenied=0,skyDryDenied=0,skyDormant=0,skyActive=0,skyFull=0,skyWords=0,totalRows=0,totalValues=0,depthRows=0,totalExact=0,actualPackets=0,staleDenied=0,rawDenied=0,oldLegal=0,oldRejected=0,maxULP:UInt32=0,maxAbsolute=0.0,totalDrawEntries=0
        for spec in specs where args.count==4 || spec.label==args[4] {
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
                if p.words[13]>0 {
                    let sky=try need(try session.withObserved91ReefSource(f,{current in try CityAdvancedSkyPacket.prepareObserved91ReefSource(current)}),"live typed sky")
                    let u=sky.fragmentUniforms
                    try require(u==[material.vectors[0],material.vectors[1],material.vectors[2],material.vectors[3],material.vectors[12],.init(material.vectors[13].z,0,0,0),material.vectors[10],material.vectors[11]] && sky.width==986 && sky.height==455 && sky.vertexUniforms.count==8,"exact existing sky ABI")
                    skyWords+=8*4+8*4
                    if p.words[13] > 0.002 {skyActive+=1}else{skyDormant+=1}
                    if p.words[13] == 1 {skyFull+=1}
                    try reject{_=try CityAdvancedSkyPacket.prepare(view:v.view,projection:v.glProjection,clip:v.glClip,eye:t.eye,width:t.width,height:t.height,sourceSky:u)}
                    // Prove depth-specific refusal independent of the legacy wet cap
                    // on authentic low-wet shoreline frames: changing only depth
                    // to zero must accept the identical legacy numeric packet.
                    if p.words[12]<=0.122 {
                        var dry=u;dry[4].w=0
                        let legacySky=try CityAdvancedSkyPacket.prepare(view:v.view,projection:v.glProjection,clip:v.glClip,eye:t.eye,width:t.width,height:t.height,sourceSky:dry)
                        try require(legacySky.vertexUniforms==sky.vertexUniforms&&legacySky.fragmentUniforms==dry,"exact depth-only legacy refusal control")
                        skyOldDepthDenied+=1
                    }
                    skyStates.append(["scope":91,"label":spec.label+":"+String(tick),"tick":tick,"owner":id,"width":sky.width,"height":sky.height,"eye":t.eye,"view":v.view.flatMap(dv),"projection":sky.vertexUniforms.prefix(4).flatMap(vector),"glClip":v.glClip.flatMap(dv),"modelView":sky.vertexUniforms.suffix(4).flatMap(vector),"uniform":u.map(vector)])
                    try JSONSerialization.data(withJSONObject:skyStates,options:[.sortedKeys]).write(to:out.appendingPathComponent("states.json"))
                    print("REEF_ACTUAL_SKY route=\(spec.label) tick=\(tick) owner=\(id) wet=\(p.words[12]) depth=\(p.words[13]) noDrawable=true")
                }else{
                    try reject{_=try session.withObserved91ReefSource(f,{current in try CityAdvancedSkyPacket.prepareObserved91ReefSource(current)})}
                    skyDryDenied+=1
                }

                let entries=draws.batches.reduce(0){$0+$1.origins.count};try require(entries>0&&entries<=361&&packed.count==4,"original exact terrain bins and clip")
                actualPackets+=1;totalDrawEntries+=entries
                packets.append(["route":spec.label,"tick":tick,"owner":id,"x":readout.snapshot.pose.body.x,"z":readout.snapshot.pose.body.z,"palette":p.words,"material":material.vectors.map(vector),"width":t.width,"height":t.height,"eye":[v.eye.x,v.eye.y,v.eye.z],"target":[v.target.x,v.target.y,v.target.z],"fov":v.fov,"view":v.view.map(dv),"projection":v.projection.map(dv),"clip":v.clip.map(dv),"planes":v.planes,"metalClip":v.metalClip.map(vector),"reach":t.reach,"entries":entries,"sourceOnly":true])
                previous=f
                print("REEF_ACTUAL_FRAME route=\(spec.label) tick=\(tick) owner=\(id) wet=\(p.words[12]) depth=\(p.words[13]) draws=\(entries) noDrawable=true")
                // Preserve intermediate exact receipt even when a later route has a separate blocker.
                try JSONSerialization.data(withJSONObject:packets,options:[.sortedKeys]).write(to:out.appendingPathComponent("actual-frames.json"))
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
        try require(skyActive>0&&skyDormant>0&&skyFull>0&&skyOldDepthDenied>0&&skyDryDenied>0,"actual sky active, dormant, full reef and depth-only refusal")
        print("OBSERVED91_REEF_SKY_STAGE_PASS sourceStates=\(skyStates.count) fragmentAndVertexWords=\(skyWords) dormant=\(skyDormant) active=\(skyActive) full=\(skyFull) depthOnlyDenied=\(skyOldDepthDenied) dryDenied=\(skyDryDenied) actualMetal=false actualDisplay=false")
        if args.count==4{try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")}
        print("OBSERVED91_REEF_SOURCE_PASS rows=\(totalRows) words=\(totalValues) exactFloatWords=\(totalExact) maxULP=\(maxULP) maxAbsolute=\(maxAbsolute) depthRows=\(depthRows) packets=\(actualPackets) staleDenied=\(staleDenied) rawDenied=\(rawDenied) oldDryEqual=\(oldLegal) oldScopeDenied=\(oldRejected) drawEntries=\(totalDrawEntries) actualDisplay=false")
    }
}
