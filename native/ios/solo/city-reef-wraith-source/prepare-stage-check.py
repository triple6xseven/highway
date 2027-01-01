from pathlib import Path
import hashlib
D=Path(__file__).parent
B=Path('/tmp/hwy-city-reef91/overlay/StageChecks.swift')
raw=B.read_bytes();assert hashlib.sha256(raw).hexdigest()=='62d02cfdcf653aaa938e5d9fc2a541fd3077d33342ff97c5d7fa5dfcaf69e114';s=raw.decode()
def change(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a))
 s=s.replace(a,b)
change('enum Observed91ReefSourceChecks','enum Observed91ReefWraithChecks')
change('args.count==4 || args.count==5,"resources, original tapes, original palette binaries, optional route"','args.count==5,"resources, original tapes, original palette binaries, original wraith captures"')
change('        let physicalRoot=root.appendingPathComponent','''        let wraithRoot=URL(fileURLWithPath:args[4],isDirectory:true)
        let geom=try CityReefWraithGeometry.original()
        for (g,n) in [(geom.near,"near"),(geom.far,"far")]{
            try require(g.vertices == (try Data(contentsOf:wraithRoot.appendingPathComponent(n+".vertices.bin"))) && g.indices == (try Data(contentsOf:wraithRoot.appendingPathComponent(n+".indices.bin"))),"actual original exact mesh")
        }
        try require(geom.dust == (try Data(contentsOf:wraithRoot.appendingPathComponent("dust.vertices.bin"))),"actual original exact dust vertices")
        try require(CityReefWraithRows.validLayout&&CityReefWraithGeometry.byteCount==100444,"exact fixed source row/mesh layout")
        print("WRAITH_GEOMETRY_HOST_PASS near=2518/11004 far=949/3480 dust178 bytes=100444")
        let physicalRoot=root.appendingPathComponent''')
change('        let specs:[Spec]=[','''        // Old selected48 ACTUAL ordinary dry source cannot mint a new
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
        let specs:[Spec]=[''')
change('selected:[0,5034,5456,5457,5463,5470,5480,5488,5533,5574,5615,5677,5691,10000,12582]','selected:[0,5034,5456,5457,5462,5463,5515,5516,5523,5524,5574,5575,6053,6054,6419,6420,5691,10000,12582]')
change('selected:[0,5457,5463,5488,5574,5691,10000,10850,10933,10934,10950,22919]','selected:[0,5457,5462,5463,5574,5575,5691,10000,10850,10927,10928,10933,10934,10950,22919]')
change('selected:[0,5457,5463,5488,5574,5691,12783]','selected:[0,5457,5462,5463,5574,5575,5691,9357,12688,12783]')
change('selected:[0,12161,12619,12620,12626,12654,12701,12745,12788,12855,12869,14767]','selected:[0,12161,12619,12620,12625,12626,12654,12682,12683,12690,12691,12744,12745,12869,13254,13255,14767]')
change('        for spec in specs where args.count==4 || spec.label==args[4] {','''        let wraithPins=["north-spine":"c931c72292415c1e6fc8c41cd51adeb74c307601e543793cdac2575d5a4e8af6","east-glassline":"545bd9f929cf2d53a85ab185dc5fc91b26bad421d75ea41fe127cf227ecc3ae1","west-lateral":"597b9b1b9fefe3529cffa902491d3d5dac7565334bdb10026dd67b4a15ada648","west-bridge":"1c95e4c4894b13ae03c4eaa710a734375a684bd82990256a8b708b39763f871e"]
        var wraithVisible=0,wraithHidden=0,nearRows=0,farRows=0,matrixWords=0,matrixExact=0,clockExact=0,depthResidual=0.0,nearDraws=0,farDraws=0,dustDraws=0,maxRows=0,visiblePackets=0,hiddenPackets=0,packetMatrixWords=0,packetUniformWords=0,changes=0
        func words(_ rows:CityReefWraithRows)->[UInt32]{
            rows.withActiveBytes{raw in (0..<(raw.count/4)).map{UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:$0*4,as:UInt32.self))}}
        }
        for spec in specs {
            let original=try Data(contentsOf:wraithRoot.appendingPathComponent(spec.label+".wraith.bin"))
            try require(CityArchiveDigest.hex(original)==wraithPins[spec.label],"exact actual original Three animation oracle")
            var offset=0,previousCounts:[Int]?''')
change('                totalRows+=1;if p.words[13]>0{depthRows+=1}','''                totalRows+=1;if p.words[13]>0{depthRows+=1}
                let b=readout.snapshot.pose.body,seconds=readout.snapshot.pose.time
                let depth=try need(p.masks.last,"actual raw source depth mask")
                try require(original.count-offset>=64&&Float(depth).bitPattern==p.words[13].bitPattern,"actual source animation input")
                func d(_ j:Int)->Double{Double(bitPattern:original.withUnsafeBytes{UInt64(littleEndian:$0.loadUnaligned(fromByteOffset:offset+j*8,as:UInt64.self))})}
                func u(_ j:Int)->Int{Int(original.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:offset+48+j*4,as:UInt32.self))})}
                let nc=u(0),fc=u(1),dust=u(2),visible=u(3)==1,extent=64+(nc+fc)*64
                try require(nc+fc<=12&&extent<=original.count-offset,"bounded original active rows")
                let sel=try CityReefWraithSelection.source(x:b.x,z:b.z,depth:depth,committedSeconds:seconds,eco:true)
                let residual=abs(depth-d(2));depthResidual=max(depthResidual,residual)
                try require(seconds.bitPattern==d(0).bitPattern&&sel.tideTime.bitPattern==d(1).bitPattern,"actual original raw committed/tide clock \\(spec.label) \\(tick)")
                clockExact+=2
                try require(residual<=5e-12&&sel.visible==visible&&sel.station.bitPattern==d(5).bitPattern&&sel.near.count==nc&&sel.far.count==fc&&sel.dustCount==dust,"original visibility, LOD, station, active count \\(spec.label) \\(tick)")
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
                    try require(w==e,"actual original Float32 active matrix word \\(spec.label) tick=\\(tick) j=\\(j) native=\\(Float(bitPattern:w)) reference=\\(Float(bitPattern:e))")
                    matrixExact+=1
                }
                offset+=extent''')
change('                let material=try need(try session.withObserved91ReefSource(f,{current in try CityStockTerrainUniforms.observed91ReefSourceCandidate(current)}),"live typed material")','''                let material=try need(try session.withObserved91ReefSource(f,{current in try CityStockTerrainUniforms.observed91ReefSourceCandidate(current)}),"live typed material")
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
                print("REEF_WRAITH_ACTUAL route=\\(spec.label) tick=\\(tick) owner=\\(id) visible=\\(ws.visible) depth=\\(p.words[13]) near=\\(ws.near.count) far=\\(ws.far.count) dust=\\(ws.dustCount) draws=\\(ws.draws)")''')
change('"entries":entries,"sourceOnly":true])','"entries":entries,"sourceOnly":true,"wraithVisible":ws.visible,"wraithRawDepth":ws.depth,"wraithCommittedSeconds":ws.committedSeconds,"wraithTide":ws.tideTime,"wraithStation":ws.station,"wraithOrigin":ws.origin.map{[$0.x,$0.y,$0.z]} as Any? ?? NSNull(),"wraithNear":aw,"wraithFar":bw,"wraithDust":ws.dustCount,"wraithUniformWords":uniformWords as Any? ?? NSNull()])')
change('out.appendingPathComponent("actual-frames.json")','wraithRoot.appendingPathComponent("wraith-native-frames.json")')
change('            try require(previous != nil&&session.readout.snapshot.ticks==spec.ticks,"full source route")','            try require(previous != nil&&session.readout.snapshot.ticks==spec.ticks&&offset==original.count,"full source route and all original wraith records")')
change('        if args.count==4{try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")}','''        try require(totalRows==63055&&depthRows==22078&&totalValues==1008880,"exact source sample counts")
        try require(wraithVisible==22048&&wraithHidden==41007&&nearRows==22964&&farRows==48487&&matrixWords==1_143_216&&matrixExact==matrixWords&&clockExact==126110&&maxRows==4&&nearDraws==20868&&farDraws==22048&&dustDraws==22048&&changes==119&&visiblePackets>0&&hiddenPackets>0&&packetUniformWords==visiblePackets*28,"actual original instancing/color time scope")
        print("OBSERVED91_REEF_WRAITH_STAGE_PASS rows=\\(totalRows) visible=\\(wraithVisible) hidden=\\(wraithHidden) nearRows=\\(nearRows) farRows=\\(farRows) exactMatrixWords=\\(matrixExact) exactClockWords=\\(clockExact) maxCombined=\\(maxRows) nearDraws=\\(nearDraws) farDraws=\\(farDraws) dustDraws=\\(dustDraws) batchCountChanges=\\(changes) actualVisiblePackets=\\(visiblePackets) hiddenPackets=\\(hiddenPackets) packetMatrixWords=\\(packetMatrixWords) packetUniformWords=\\(packetUniformWords) maxRawDepthResidual=\\(depthResidual) noGPU=true")''')
(D/'overlay'/'StageChecks.swift').write_text(s)
