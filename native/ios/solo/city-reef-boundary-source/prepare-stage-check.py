from pathlib import Path
import hashlib
D=Path(__file__).parent
B=Path('/tmp/hwy-city-reef91/overlay/StageChecks.swift')
raw=B.read_bytes();assert hashlib.sha256(raw).hexdigest()=='62d02cfdcf653aaa938e5d9fc2a541fd3077d33342ff97c5d7fa5dfcaf69e114'
s=raw.decode()
def change(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a))
 s=s.replace(a,b)
change('enum Observed91ReefSourceChecks','enum Observed91ReefBoundaryChecks')
change('struct Spec {let label,sha,paletteSHA:String,ticks:Int,selected:Set<Int>}', '''struct Spec {let label,sha,paletteSHA:String,ticks:Int,selected:Set<Int>}
    struct Seam:Decodable{let x,z,distance:Double,visible:Bool,origin:[Double]?,matrix:[Double]?,abyss:Double}''')
change('args.count==4 || args.count==5,"resources, original tapes, original palette binaries, optional route"','args.count==5,"resources, original tapes, original palette binaries, original boundary captures"')
change('        let physicalRoot=root.appendingPathComponent','''        let bound=URL(fileURLWithPath:args[4],isDirectory:true)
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
            try require(residual<=5e-10&&p.visible==r.visible,"exact original strict visibility near seam x=\\(r.x) z=\\(r.z) distance \\(p.signedDistance) vs \\(r.distance)")
            if let o=p.origin{
                visibleSeam+=1;if o.x != 0 || o.z != 0{shifted+=1}
                try require(r.origin==[o.x,o.y,o.z]&&r.matrix?.count==16&&r.matrix?[12]==o.x&&r.matrix?[13]==o.y&&r.matrix?[14]==o.z,"same original Three translated world matrix")
            }else{try require(r.origin==nil&&r.matrix==nil,"hidden source no draw")}
        }
        try require(shifted==1176&&visibleSeam>shifted,"original seam shifted visible count")
        for (x,z) in [(Double.infinity,0),(0,Double.nan),(10_000_001,0)]{
            try reject{_=try CityReefBoundaryPlacement.source(x:x,z:z)}
        }
        print("REEF_BOUNDARY_SEAM_PASS rows=2375 visible=\\(visibleSeam) shifted=\\(shifted) maxResidual=\\(seamResidual) geometryBytes=1968 stride=16 triangles=88")
        let physicalRoot=root.appendingPathComponent''')
change('        let specs:[Spec]=[','''        // Old selected48 ACTUAL ordinary dry source still cannot mint a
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
        let specs:[Spec]=[''')
change('selected:[0,5034,5456,5457,5463,5470,5480,5488,5533,5574,5615,5677,5691,10000,12582]','selected:[0,3855,3856,5034,5456,5457,5463,5470,5480,5488,5533,5574,5615,5677,5691,10000,12582]')
change('selected:[0,5457,5463,5488,5574,5691,10000,10850,10933,10934,10950,22919]','selected:[0,3855,3856,5457,5463,5488,5574,5691,10000,10850,10933,10934,10950,12698,12699,22919]')
change('selected:[0,5457,5463,5488,5574,5691,12783]','selected:[0,3855,3856,5457,5463,5488,5574,5691,9356,9357,12687,12688,12783]')
change('selected:[0,12161,12619,12620,12626,12654,12701,12745,12788,12855,12869,14767]','selected:[0,7541,7542,12161,12619,12620,12626,12654,12701,12745,12788,12855,12869,14486,14487,14767]')
change('        for spec in specs where args.count==4 || spec.label==args[4] {','''        let boundaryPins=["north-spine":"b050fba8b5fa2e883866b1055bb9fd38c805363c35c3c4ce576879c9e9aa6c2c","east-glassline":"f024b88713767be495feafd92e85693bad15eab9057ac2c258691a6196a6d08d","west-lateral":"a782fe471b864eaafd12537b50b91f9415b5fb389dbe72804cf2bf27f1132823","west-bridge":"f0f28dc97900c3c167adca501700677d9027691dfba8e4de7ed442af62aed370"]
        var visibleRows=0,hiddenRows=0,dryVisibleRows=0,reefHiddenRows=0,changes=0,drawPackets=0,hiddenPackets=0,drawDry=0,hiddenReef=0,boundaryResidual=0.0,uniformWords=0
        for spec in specs {
            let boundaryBytes=try Data(contentsOf:bound.appendingPathComponent(spec.label+".boundary.f64le"))
            try require(boundaryBytes.count==(spec.ticks+1)*32&&CityArchiveDigest.hex(boundaryBytes)==boundaryPins[spec.label],"exact original actual Three route boundary oracle")
            var previousVisible:Bool?''')
change('                totalRows+=1;if p.words[13]>0{depthRows+=1}','''                totalRows+=1;if p.words[13]>0{depthRows+=1}
                let b=readout.snapshot.pose.body,placement=try CityReefBoundaryPlacement.source(x:b.x,z:b.z)
                func original(_ j:Int)->Double{
                    let data=boundaryBytes.withUnsafeBytes{UInt64(littleEndian:$0.loadUnaligned(fromByteOffset:tick*32+j*8,as:UInt64.self))}
                    return Double(bitPattern:data)
                }
                let residual=abs(placement.signedDistance-original(0));boundaryResidual=max(boundaryResidual,residual)
                try require(residual<=5e-10&&placement.visible==(original(1)==1),"actual route exact original wall visibility \\(spec.label) \\(tick)")
                if let origin=placement.origin{
                    visibleRows+=1;if p.words[13]==0{dryVisibleRows+=1}
                    try require(origin.x==original(2)&&origin.y==0&&origin.z==original(3),"exact original periodic image")
                }else{hiddenRows+=1;if p.words[13]>0{reefHiddenRows+=1}}
                if let prev=previousVisible,prev != placement.visible{changes+=1}
                previousVisible=placement.visible''')
change('                let material=try need(try session.withObserved91ReefSource(f,{current in try CityStockTerrainUniforms.observed91ReefSourceCandidate(current)}),"live typed material")','''                let material=try need(try session.withObserved91ReefSource(f,{current in try CityStockTerrainUniforms.observed91ReefSourceCandidate(current)}),"live typed material")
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
                print("REEF_BOUNDARY_ACTUAL route=\\(spec.label) tick=\\(tick) owner=\\(id) visible=\\(placement.visible) depth=\\(p.words[13]) distance=\\(placement.signedDistance) draws=\\(wall.drawCalls)")''')
change('"entries":entries,"sourceOnly":true])','"entries":entries,"sourceOnly":true,"boundaryVisible":placement.visible,"boundaryDistance":placement.signedDistance,"boundaryOrigin":placement.origin.map{[$0.x,$0.y,$0.z]} as Any? ?? NSNull(),"boundaryUniform":boundaryUniform as Any? ?? NSNull()])')
change('out.appendingPathComponent("actual-frames.json")','bound.appendingPathComponent("boundary-native-frames.json")')
change('        if args.count==4{try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")}','''        try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")
        try require(visibleRows==30112&&hiddenRows==32943&&dryVisibleRows==11646&&reefHiddenRows==3612&&changes==8&&drawPackets>0&&hiddenPackets>0&&drawDry>0&&hiddenReef>0&&uniformWords==drawPackets*24,"actual original boundary visibility including dry/inside negatives and all route transitions")
        print("OBSERVED91_REEF_BOUNDARY_STAGE_PASS rows=\\(totalRows) visible=\\(visibleRows) hidden=\\(hiddenRows) dryVisible=\\(dryVisibleRows) reefHidden=\\(reefHiddenRows) visibilityChanges=\\(changes) actualDrawPlanPackets=\\(drawPackets) hiddenPackets=\\(hiddenPackets) dryDrawPackets=\\(drawDry) submergedHiddenPackets=\\(hiddenReef) exactUniformWords=\\(uniformWords) maxDistanceResidual=\\(boundaryResidual) oldDryDenied=true actualGPU=false")''')
(D/'overlay'/'StageChecks.swift').write_text(s)
