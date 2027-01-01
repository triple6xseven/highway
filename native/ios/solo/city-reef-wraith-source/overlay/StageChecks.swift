import Foundation
@main @MainActor enum Observed91ReefWraithChecks {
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
        try require(args.count==5,"resources, original tapes, original palette binaries, original wraith captures")
        let root=URL(fileURLWithPath:args[1],isDirectory:true),tapes=URL(fileURLWithPath:args[2],isDirectory:true),out=URL(fileURLWithPath:args[3],isDirectory:true)
        let wraithRoot=URL(fileURLWithPath:args[4],isDirectory:true)
        let geom=try CityReefWraithGeometry.original()
        for (g,n) in [(geom.near,"near"),(geom.far,"far")]{
            try require(g.vertices == (try Data(contentsOf:wraithRoot.appendingPathComponent(n+".vertices.bin"))) && g.indices == (try Data(contentsOf:wraithRoot.appendingPathComponent(n+".indices.bin"))),"actual original exact mesh")
        }
        try require(geom.dust == (try Data(contentsOf:wraithRoot.appendingPathComponent("dust.vertices.bin"))),"actual original exact dust vertices")
        try require(CityReefWraithRows.validLayout&&CityReefWraithGeometry.byteCount==100444,"exact fixed source row/mesh layout")
        print("WRAITH_GEOMETRY_HOST_PASS near=2518/11004 far=949/3480 dust178 bytes=100444")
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
        // Old selected48 ACTUAL ordinary dry source cannot mint a new
        // source-only wraith packet; old material gate remains unchanged.
        let oldPhysical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:old,heightRoot:height)
        let oldSession=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:oldPhysical,domain:old,streamDigest:stream,digest:digest)
        _=try need(oldSession.handlers(),"old actual Stage handlers")
        try require(oldSession.confirmAttachment(true),"old focused attachment")
        oldSession.setFocused(true);oldSession.certifyLayout(true)
        let oldRun=try oldSession.resume()
        try reject{_=try oldSession.openObserved91ReefSource(run:oldRun,terrain:terrain,obstacles:obstacles)}
        try require(try oldSession.openAsterionSource(run:oldRun,terrain:terrain,obstacles:obstacles),"old dry source intact")
        let oldBase=try need(oldSession.advance(at:999,run:oldRun),"old baseline")
        let oldFrame=try need(try oldSession.prepareAsterionSource(run:oldRun,width:986,height:455),"ordinary old actual source")
        try require(oldBase.committed==0&&oldFrame.palette.words[13]==0 && !oldFrame.observed91ReefSourceQualified,"old ordinary authority")
        _=try CityStockTerrainUniforms.asterionSceneCandidate(oldFrame)
        try reject{_=try CityReefWraithDrawPlan.prepare(oldFrame)}
        try require(try oldSession.withObserved91ReefSource(oldFrame,{_ in true})==nil,"old ordinary new source denied")
        try oldSession.retire()
        let specs:[Spec]=[
            .init(label:"north-spine",sha:"d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914",paletteSHA:"81b09274d4f951e02bb7207a80fd85f4f3af96b1397b061529731ed77121d9ce",ticks:12582,selected:[0,5034,5456,5457,5462,5463,5515,5516,5523,5524,5574,5575,6053,6054,6419,6420,5691,10000,12582]),
            .init(label:"east-glassline",sha:"5004a4cffa02d2e39f94a872ded51269b4c8bc81ce41c03f6632a2a716b07e5b",paletteSHA:"06e2a27b97d8984ad151abf6d0b9e6a3e1c1a304edb3a615d08910402a6c1762",ticks:22919,selected:[0,5457,5462,5463,5574,5575,5691,10000,10850,10927,10928,10933,10934,10950,22919]),
            .init(label:"west-lateral",sha:"6fc7e902f95c19f4487465a42a3a8b9268394a560adc630028aaff58ab8fb0cb",paletteSHA:"6a629ee1a9e597ea6e3101952f4a9aa0a83689ed86cc202b35fe4805ece08992",ticks:12783,selected:[0,5457,5462,5463,5574,5575,5691,9357,12688,12783]),
            .init(label:"west-bridge",sha:"b3f851550658a5c64917a96f1327a82502ab69f78a4df9b20dfad62ef4518cb4",paletteSHA:"da84e680c50b3a6d2912af184c32607bfcaa4f923aad1acfbfbf7485df467e5e",ticks:14767,selected:[0,12161,12619,12620,12625,12626,12654,12682,12683,12690,12691,12744,12745,12869,13254,13255,14767])
        ]
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        var packets=[[String:Any]](),totalRows=0,totalValues=0,depthRows=0,totalExact=0,actualPackets=0,staleDenied=0,rawDenied=0,oldLegal=0,oldRejected=0,maxULP:UInt32=0,maxAbsolute=0.0,totalDrawEntries=0
        let wraithPins=["north-spine":"c931c72292415c1e6fc8c41cd51adeb74c307601e543793cdac2575d5a4e8af6","east-glassline":"545bd9f929cf2d53a85ab185dc5fc91b26bad421d75ea41fe127cf227ecc3ae1","west-lateral":"597b9b1b9fefe3529cffa902491d3d5dac7565334bdb10026dd67b4a15ada648","west-bridge":"1c95e4c4894b13ae03c4eaa710a734375a684bd82990256a8b708b39763f871e"]
        var wraithVisible=0,wraithHidden=0,nearRows=0,farRows=0,matrixWords=0,matrixExact=0,clockExact=0,depthResidual=0.0,nearDraws=0,farDraws=0,dustDraws=0,maxRows=0,visiblePackets=0,hiddenPackets=0,packetMatrixWords=0,packetUniformWords=0,changes=0
        func words(_ rows:CityReefWraithRows)->[UInt32]{
            rows.withActiveBytes{raw in (0..<(raw.count/4)).map{UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:$0*4,as:UInt32.self))}}
        }
        for spec in specs {
            let original=try Data(contentsOf:wraithRoot.appendingPathComponent(spec.label+".wraith.bin"))
            try require(CityArchiveDigest.hex(original)==wraithPins[spec.label],"exact actual original Three animation oracle")
            var offset=0,previousCounts:[Int]?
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
                let b=readout.snapshot.pose.body,seconds=readout.snapshot.pose.time
                let depth=try need(p.masks.last,"actual raw source depth mask")
                try require(original.count-offset>=64&&Float(depth).bitPattern==p.words[13].bitPattern,"actual source animation input")
                func d(_ j:Int)->Double{Double(bitPattern:original.withUnsafeBytes{UInt64(littleEndian:$0.loadUnaligned(fromByteOffset:offset+j*8,as:UInt64.self))})}
                func u(_ j:Int)->Int{Int(original.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:offset+48+j*4,as:UInt32.self))})}
                let nc=u(0),fc=u(1),dust=u(2),visible=u(3)==1,extent=64+(nc+fc)*64
                try require(nc+fc<=12&&extent<=original.count-offset,"bounded original active rows")
                let sel=try CityReefWraithSelection.source(x:b.x,z:b.z,depth:depth,committedSeconds:seconds,eco:true)
                let residual=abs(depth-d(2));depthResidual=max(depthResidual,residual)
                try require(seconds.bitPattern==d(0).bitPattern&&sel.tideTime.bitPattern==d(1).bitPattern,"actual original raw committed/tide clock \(spec.label) \(tick)")
                clockExact+=2
                try require(residual<=5e-12&&sel.visible==visible&&sel.station.bitPattern==d(5).bitPattern&&sel.near.count==nc&&sel.far.count==fc&&sel.dustCount==dust,"original visibility, LOD, station, active count \(spec.label) \(tick)")
                if let o=sel.origin{
                    wraithVisible+=1;try require(o.x==d(3)&&o.y==0&&o.z==d(4),"actual original source shoal group image")
                }else{wraithHidden+=1;try require(d(3)==0&&d(4)==0&&sel.draws==0,"hidden source no draw")}
                nearRows+=nc;farRows+=fc;nearDraws+=nc>0 ? 1:0;farDraws+=fc>0 ? 1:0;dustDraws+=dust>0 ? 1:0
                maxRows=max(maxRows,nc+fc)
                let counts=[nc,fc,dust];if let prev=previousCounts,prev != counts{changes+=1};previousCounts=counts
                let a=words(sel.near),q=words(sel.far)
                for (j,w) in (a+q).enumerated(){
                    let e=original.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:offset+64+j*4,as:UInt32.self))}
                    matrixWords+=1
                    try require(w==e,"actual original Float32 active matrix word \(spec.label) tick=\(tick) j=\(j) native=\(Float(bitPattern:w)) reference=\(Float(bitPattern:e))")
                    matrixExact+=1
                }
                offset+=extent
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
                let wraith=try need(try session.withObserved91ReefSource(f,{current in try CityReefWraithDrawPlan.prepare(current)}),"genuine current source-only wraith packet")
                let ws=wraith.selection
                try require(wraith.sourceID==f.sourceID&&wraith.cameraID==f.camera.id&&wraith.tick==tick&&wraith.owner==id&&ws.visible==sel.visible&&ws.tideTime.bitPattern==sel.tideTime.bitPattern&&ws.station.bitPattern==sel.station.bitPattern&&ws.origin==sel.origin&&ws.near.count==sel.near.count&&ws.far.count==sel.far.count&&ws.dustCount==sel.dustCount&&ws.draws==sel.draws,"same actual current source packet")
                let aw=words(ws.near),bw=words(ws.far)
                try require(aw==a&&bw==q,"exact current typed packet rows")
                packetMatrixWords+=aw.count+bw.count
                var uniformWords:[UInt32]?=nil
                if let u=wraith.uniform,let o=ws.origin{
                    visiblePackets+=1
                    try require(ws.visible&&ws.draws<=3&&ws.dustCount==87,"source visible original bounded draws/dust")
                    let v=f.camera.view,projection=v.glProjection
                    let a=u.wordsForHost
                    try require(a.count==11&&MemoryLayout<CityReefWraithUniform>.stride==176,"exact packed ABI")
                    for (n,x) in projection.enumerated(){for j in 0..<4{try require(a[4+n][j].bitPattern==Float(x[j]).bitPattern,"actual GL projection word")}}
                    let expected:[SIMD4<Float>]=[SIMD4(material.vectors[0].x,material.vectors[0].y,material.vectors[0].z,material.vectors[12].y),SIMD4(Float(o.x),Float(o.y),Float(o.z),p.words[13]),SIMD4(139,Float(ws.station),986,455)]
                    for (x,y) in zip(a[8...10],expected){for j in 0..<4{try require(x[j].bitPattern==y[j].bitPattern,"exact actual eye/tide/strength/position/LOD/dust word")}}
                    packetUniformWords+=28
                    uniformWords=a.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}
                }else{hiddenPackets+=1;try require(wraith.uniform==nil && !ws.visible&&ws.draws==0,"hidden source no animation draw")}
                print("REEF_WRAITH_ACTUAL route=\(spec.label) tick=\(tick) owner=\(id) visible=\(ws.visible) depth=\(p.words[13]) near=\(ws.near.count) far=\(ws.far.count) dust=\(ws.dustCount) draws=\(ws.draws)")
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
                packets.append(["route":spec.label,"tick":tick,"owner":id,"x":readout.snapshot.pose.body.x,"z":readout.snapshot.pose.body.z,"palette":p.words,"material":material.vectors.map(vector),"width":t.width,"height":t.height,"eye":[v.eye.x,v.eye.y,v.eye.z],"target":[v.target.x,v.target.y,v.target.z],"fov":v.fov,"view":v.view.map(dv),"projection":v.projection.map(dv),"clip":v.clip.map(dv),"planes":v.planes,"metalClip":v.metalClip.map(vector),"reach":t.reach,"entries":entries,"sourceOnly":true,"wraithVisible":ws.visible,"wraithRawDepth":ws.depth,"wraithCommittedSeconds":ws.committedSeconds,"wraithTide":ws.tideTime,"wraithStation":ws.station,"wraithOrigin":ws.origin.map{[$0.x,$0.y,$0.z]} as Any? ?? NSNull(),"wraithNear":aw,"wraithFar":bw,"wraithDust":ws.dustCount,"wraithUniformWords":uniformWords as Any? ?? NSNull()])
                previous=f
                print("REEF_ACTUAL_FRAME route=\(spec.label) tick=\(tick) owner=\(id) wet=\(p.words[12]) depth=\(p.words[13]) draws=\(entries) noDrawable=true")
                // Preserve intermediate exact receipt even when a later route has a separate blocker.
                try JSONSerialization.data(withJSONObject:packets,options:[.sortedKeys]).write(to:wraithRoot.appendingPathComponent("wraith-native-frames.json"))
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
            try require(previous != nil&&session.readout.snapshot.ticks==spec.ticks&&offset==original.count,"full source route and all original wraith records")
            try session.retire()
            try require(try session.withObserved91ReefSource(previous!,{_ in true})==nil && !session.presentationAvailable,"retired receipt denied")
            staleDenied+=1
            print("REEF_ROUTE_PASS \(spec.label) ticks=\(spec.ticks) all original palettes exact timeline")
        }
        try require(totalRows>0&&actualPackets>0&&depthRows>0&&oldLegal>0&&oldRejected>0&&rawDenied>0,"positive, dry and legacy negative lanes")
        try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")
        try require(wraithVisible==22048&&wraithHidden==41007&&nearRows==22964&&farRows==48487&&matrixWords==1_143_216&&matrixExact==matrixWords&&clockExact==126110&&maxRows==4&&nearDraws==20868&&farDraws==22048&&dustDraws==22048&&changes==119&&visiblePackets>0&&hiddenPackets>0&&packetUniformWords==visiblePackets*28,"actual original instancing/color time scope")
        print("OBSERVED91_REEF_WRAITH_STAGE_PASS rows=\(totalRows) visible=\(wraithVisible) hidden=\(wraithHidden) nearRows=\(nearRows) farRows=\(farRows) exactMatrixWords=\(matrixExact) exactClockWords=\(clockExact) maxCombined=\(maxRows) nearDraws=\(nearDraws) farDraws=\(farDraws) dustDraws=\(dustDraws) batchCountChanges=\(changes) actualVisiblePackets=\(visiblePackets) hiddenPackets=\(hiddenPackets) packetMatrixWords=\(packetMatrixWords) packetUniformWords=\(packetUniformWords) maxRawDepthResidual=\(depthResidual) noGPU=true")
        print("OBSERVED91_REEF_SOURCE_PASS rows=\(totalRows) words=\(totalValues) exactFloatWords=\(totalExact) maxULP=\(maxULP) maxAbsolute=\(maxAbsolute) depthRows=\(depthRows) packets=\(actualPackets) staleDenied=\(staleDenied) rawDenied=\(rawDenied) oldDryEqual=\(oldLegal) oldScopeDenied=\(oldRejected) drawEntries=\(totalDrawEntries) actualDisplay=false")
    }
}
