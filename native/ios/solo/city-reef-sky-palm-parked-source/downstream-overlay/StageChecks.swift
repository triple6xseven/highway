import Foundation
@main @MainActor enum Observed91ReefSourceChecks {
    struct Witness:Decodable {
        struct State:Decodable {let x,z:Double,owner:Int}
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let sourceRevision,sourceTree,label:String,rows:[Row]
    }
    struct Spec {let label,sha,paletteSHA:String,ticks:Int,selected:Set<Int>}
    struct SourceRow:Decodable {let id:Int,words:[UInt32]}
    struct PalmSource:Decodable {
        struct Row:Decodable {let label:String,tick,width,height:Int,x,z,time:Double,eye:[Double],planes:[[Double]],hits:[NativePalmVisualHit],rows:[SourceRow],material:[[Float]]}
        let sourceRevision,sourceTree,fixtureSHA:String
        let states:[Row]
    }
    struct ParkedSource:Decodable {
        struct Row:Decodable {let label:String,tick,width,height:Int,x,z,time:Double,eye:[Double],planes:[[Double]],parkedUntil:[Double],batches:[[SourceRow]],material:[[Float]],glClip:[Double]}
        let sourceRevision,sourceTree,packSHA:String
        let states:[Row]
    }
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
        let population=root.appendingPathComponent("CityPopulationAssetsV1",isDirectory:true)
        let palms=try Data(contentsOf:population.appendingPathComponent("PalmCityPlacements.json")),parkedBytes=try Data(contentsOf:population.appendingPathComponent("ParkedTraffic.native.bin"))
        let registry=try CityTrafficRegistry(data:physical.registry),parkedArchive=try CityParkedTrafficArchive(data:parkedBytes,registry:registry)
        let palmSourceBytes=try Data(contentsOf:out.appendingPathComponent("palm-source.json")),parkedSourceBytes=try Data(contentsOf:out.appendingPathComponent("parked-source.json"))
        try require(CityArchiveDigest.hex(palmSourceBytes)=="6b4824ef3aa318ef96ef89c233b4bb8c93ad1d26e744e9134546d4e21c172ce6"&&CityArchiveDigest.hex(parkedSourceBytes)=="494f69e07d0686996dbd34695b65bd6939af48f3fb8d95091fde146000aaa2f5","exact independently controlled actual original source probes")
        let palmSource=try JSONDecoder().decode(PalmSource.self,from:palmSourceBytes),parkedSource=try JSONDecoder().decode(ParkedSource.self,from:parkedSourceBytes)
        try require(palmSource.sourceRevision==CityTileGrid.sourceRevision&&palmSource.sourceTree==CityTileGrid.sourceTree&&palmSource.fixtureSHA==CityAdvancedPalmCatalogue.sourceSHA256&&palmSource.states.count==42&&parkedSource.sourceRevision==CityTileGrid.sourceRevision&&parkedSource.sourceTree==CityTileGrid.sourceTree&&parkedSource.packSHA==CityParkedTrafficArchive.sourceSHA256&&parkedSource.states.count==36,"exact source witness headers")
        var controlledPalmWords=0,controlledParkedWords=0,controlledPalmActive=0,controlledParkedActive=0,controlledDone=false,livePalmFrames=0,liveParkedFrames=0,currentArchiveDenied=0,sourceDryDenied=0,emptyPalms=0,emptyParked=0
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
        var packets=[[String:Any]](),totalRows=0,totalValues=0,depthRows=0,totalExact=0,actualPackets=0,staleDenied=0,rawDenied=0,oldLegal=0,oldRejected=0,maxULP:UInt32=0,maxAbsolute=0.0,totalDrawEntries=0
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
            var palmCatalogue:CityAdvancedPalmCatalogue?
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
                    try require(try session.withObserved91ReefArchive(stale,{_,_ in true})==nil,"stale prior archive wrapper denied")
                    currentArchiveDenied+=1;staleDenied+=1;previous=nil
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
                let accepted=try need(try session.withObserved91ReefArchive(f,{current,archive in
                    try require(current.matchesObserved91ReefArchive(archive)&&archive.scope == .qualifiedAsterionObserved91X49&&archive.matchedCollisionReceipt != nil,"actual exact current physical archive identity")
                    if palmCatalogue==nil{palmCatalogue=try CityAdvancedPalmCatalogue.load(data:palms,archive:archive)}
                    let cat=try need(palmCatalogue,"actual original catalogue")
                    try require(cat.count==76&&cat.tileCount==22&&cat.matchesPhysicalArchive(archive),"all 76 original palms and exact scope")
                    if !controlledDone {
                        // Pure numeric comparison against independently captured original
                        // controlled City source placements, not native Stage admissions.
                        for r in palmSource.states {
                            let input=CityTerrainVisualInput(x:r.x,z:r.z,eye:r.eye,planes:r.planes,reach:305.76,width:r.width,height:r.height,tick:r.tick)
                            let sel=try cat.project(input,time:r.time,hits:r.hits)
                            try require(sel.batch.siteIDs==r.rows.map(\.id)&&sel.batch.models.count==r.rows.count,"original positive controlled palm selection \(r.label)")
                            for (a,e) in zip(sel.batch.models,r.rows){try require(a.elements.map(\.bitPattern)==e.words,"original palm matrix bits \(r.label)");controlledPalmWords+=16}
                            let m=r.material.map{SIMD4<Float>($0)}
                            let p=try NativePalmMaterialParameters(eye:SIMD3(m[0].x,m[0].y,m[0].z),reach:m[13].x,hazeDisplay:SIMD3(m[2].x,m[2].y,m[2].z),framebufferHeight:r.height,submerged:m[12].z,abyss:m[12].w,stormDensity:m[10].z)
                            try require(p.weather==SIMD4(m[12].z,m[12].w,0,0),"original stock palm source ABI")
                            if m[12].w>0.01{controlledPalmActive+=1}
                        }
                        for r in parkedSource.states {
                            let query=CityTrafficVisualQuery(reach:305.76,eco:true,quiet:true,planes:r.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
                            let sel=try CityParkedTrafficSelection.select(registry:registry,archive:parkedArchive,x:r.x,z:r.z,clock:r.time,parkedUntil:r.parkedUntil,query:query)
                            try require(sel.batches.count==4&&r.batches.count==4,"original four parked batches")
                            for (a,e) in zip(sel.batches,r.batches) {
                                try require(a.ids==e.map(\.id)&&a.columns.flatMap{[$0.x,$0.y,$0.z,$0.w].map(\.bitPattern)}==e.flatMap(\.words),"original nonempty parked matrices \(r.label)")
                                controlledParkedWords+=e.count*16
                            }
                            let m=r.material.map{SIMD4<Float>($0)}
                            let cols=(0..<4).map{j in SIMD4<Double>(r.glClip[j*4],r.glClip[j*4+1],r.glClip[j*4+2],r.glClip[j*4+3])}
                            let clip=try CityTerrainContextClip.pack(cols,planes:r.planes)
                            let u=try CityParkedReefUniformWords.pack(clip:clip,material:m,width:r.width,height:r.height)
                            try require(u.vectors[9]==SIMD4(m[12].y,m[12].z,m[12].w,0),"actual controlled parked original tide/abyss words")
                            if m[12].w>0.01{controlledParkedActive+=1}
                        }
                        controlledDone=true
                    }
                    if p.words[13]>0 {
                        let palm=try CityAdvancedPalmPacket.prepareObserved91ReefSource(current,archive:archive,catalogue:cat)
                        let parked=try CityParkedReefSourcePacket.prepare(current,registry:registry,archive:parkedArchive)
                        try require(palm.material.weather==SIMD4(p.words[12],p.words[13],0,0)&&palm.material.hazeHeight==SIMD4(material.vectors[2].x,material.vectors[2].y,material.vectors[2].z,Float(t.height))&&palm.width==t.width&&palm.height==t.height&&palm.metalClip==v.metalClip,"actual native palm source packet")
                        try require(parked.sourceID==current.sourceID&&parked.uniforms.vectors[9]==SIMD4(material.vectors[12].y,p.words[12],p.words[13],0)&&parked.uniforms.vectors.prefix(4).elementsEqual(packed),"actual native parked reef ABI")
                        try require(palm.selection.batch.count==0&&parked.selection.batches.allSatisfy{$0.ids.isEmpty&&$0.columns.isEmpty},"these authentic reef route frames select no palms or parked; never global guarantee")
                        livePalmFrames+=1;liveParkedFrames+=1;emptyPalms+=1;emptyParked+=1
                    } else {
                        try reject{_=try CityAdvancedPalmPacket.prepareObserved91ReefSource(current,archive:archive,catalogue:cat)}
                        try reject{_=try CityParkedReefSourcePacket.prepare(current,registry:registry,archive:parkedArchive)}
                        sourceDryDenied+=2
                    }
                    return true
                }),"current read-only archive wrapper")
                try require(accepted,"source wrapper accepted no drawable")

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
            try require(try session.withObserved91ReefArchive(previous!,{_,_ in true})==nil,"retired archive receipt denied")
            currentArchiveDenied+=1;staleDenied+=1
            print("REEF_ROUTE_PASS \(spec.label) ticks=\(spec.ticks) all original palettes exact timeline")
        }
        try require(totalRows>0&&actualPackets>0&&depthRows>0&&oldLegal>0&&oldRejected>0&&rawDenied>0,"positive, dry and legacy negative lanes")
        try require(controlledDone&&controlledPalmActive==30&&controlledParkedActive==28&&controlledPalmWords>0&&controlledParkedWords>0&&livePalmFrames>0&&liveParkedFrames>0&&sourceDryDenied>0,"source-only downstream actual and original controlled positives")
        print("OBSERVED91_REEF_DOWNSTREAM_SOURCE_PASS controlledPalmRows=42 controlledPalmActive=\(controlledPalmActive) controlledPalmMatrixWords=\(controlledPalmWords) controlledParkedRows=36 controlledParkedActive=\(controlledParkedActive) controlledParkedMatrixWords=\(controlledParkedWords) livePalmFrames=\(livePalmFrames) liveParkedFrames=\(liveParkedFrames) emptyPalms=\(emptyPalms) emptyParked=\(emptyParked) dryDenied=\(sourceDryDenied) staleArchiveDenied=\(currentArchiveDenied) actualMetal=false product=false")
        if args.count==4{try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")}
        print("OBSERVED91_REEF_SOURCE_PASS rows=\(totalRows) words=\(totalValues) exactFloatWords=\(totalExact) maxULP=\(maxULP) maxAbsolute=\(maxAbsolute) depthRows=\(depthRows) packets=\(actualPackets) staleDenied=\(staleDenied) rawDenied=\(rawDenied) oldDryEqual=\(oldLegal) oldScopeDenied=\(oldRejected) drawEntries=\(totalDrawEntries) actualDisplay=false")
    }
}
