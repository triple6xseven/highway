import Foundation

/// Authenticated original source witnesses, not a live City session. Compare
/// the existing native numeric lens/rail/relic selectors without save writes.
private struct View: Decodable {
    let profile:String,trace:String,tick,width,height,strength:Int
    let x,z,time,trafficClock,capture,k:Double
    let eye,target,glClip:[Double]
    let railCount:Int,railSHA:String,relicIDs:[Int],relicSHA:String,glowIDs:[UInt16]
}
private struct ParkedWitness: Decodable {
    struct Batch: Decodable {let color:Int,ids:[Int];let sha:String}
    struct Row: Decodable {let width,height,strength:Int;let eye,target,clip:[Double];let batches:[Batch];let order:[Int]}
    let physicalTicks:Int,activation:Bool,rows:[Row]
}
private enum Failure:Error {case unexpected(String)}
@main @MainActor enum LandmarkChecks {
    static func main()throws {
        let a=CommandLine.arguments
        let assets=try CityHeliosRailRelicAssets.load(from:URL(fileURLWithPath:a[1]))
        let data=try Data(contentsOf:URL(fileURLWithPath:a[2]))
        let rows=try JSONDecoder().decode([View].self,from:data)
        guard rows.count==3606 else{throw Failure.unexpected("cohort count")}
        let glowPack=try CityBuildingGlowPack.load(root:URL(fileURLWithPath:a[6]))
        var glowSelector=CityBuildingGlowSelector(pack:glowPack),previousProfile="",glowRows=0,glowUpdates=0
        var rail=0,relic=0,comparisons=0,maxMatrixError=0.0,negatives=0
        for row in rows {
            let eye=SIMD3(row.eye[0],row.eye[1],row.eye[2]),target=SIMD3(row.target[0],row.target[1],row.target[2])
            var settings=NativeSoloSettings();settings.wideStrength=row.strength
            let stock=try CityAdvancedChaseProjection.captureCandidate(eye:eye,target:target,fov:53,aspect:Double(row.width)/Double(row.height))
            let lens=try NativeWideLensPlan.make(settings:settings,width:row.width,height:row.height,baseFOV:53)
            let v:CityAdvancedChaseProjection
            if let lens {
                guard abs(lens.captureFOV-row.capture)<1e-10,abs(lens.coefficient-row.k)<1e-12 else{throw Failure.unexpected("lens")}
                v=try CityWideCaptureProjection.make(stock:stock,lens:lens)
            }else{guard row.strength==0,row.capture==53,row.k==0 else{throw Failure.unexpected("stock lens")};v=stock}
            let native=v.glClip.flatMap{[$0.x,$0.y,$0.z,$0.w]}
            guard row.glClip.count==16 else{throw Failure.unexpected("clip extent")}
            for (p,q) in zip(native,row.glClip) {let error=abs(p-q);maxMatrixError=max(maxMatrixError,error);guard error<=2e-8 else{throw Failure.unexpected("source clip \(row.profile)/\(row.trace)/\(row.tick): \(error)")};comparisons+=1}
            if previousProfile != row.profile {glowUpdates+=glowSelector.updates;glowSelector=CityBuildingGlowSelector(pack:glowPack);previousProfile=row.profile}
            let glows=try glowSelector.select(eye:v.eye,reach:305.76)
            guard glows.ids==row.glowIDs,glows.belongs(to:glowPack) else{throw Failure.unexpected("building glow IDs")}
            let glowUniform=try CityBuildingGlowUniforms(eye:v.eye,reach:305.76,view:v.view.flatMap{[$0.x,$0.y,$0.z,$0.w]},glProjection:v.glProjection.flatMap{[$0.x,$0.y,$0.z,$0.w]},resolution:.init(row.width,row.height))
            guard glowUniform.words.count==10,glowUniform.words[9].y==Float(row.width),glowUniform.words[9].z==Float(row.height),glowUniform.words[5].y==Float(v.glProjection[1].y) else{throw Failure.unexpected("glow optics uniforms")}
            glowRows+=glows.ids.count
            let train=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:row.x,z:row.z,trafficClock:row.trafficClock,reach:305.76,planes:v.planes)
            guard train.count==row.railCount,CityArchiveDigest.hex(CityHeliosSkyRailSelection.matrixBytes(train))==row.railSHA else{throw Failure.unexpected("rail \(row.profile)/\(row.trace)/\(row.tick) expected \(row.railCount), got \(train.count)")}
            rail+=train.count
            let hunt=NativeRelicHunt() // exact X41 source trace found no relics; no pickup or save authority
            var found=[Int](),words=[Float]()
            NativeRelicDrawPlan.visit(x:row.x,z:row.z,time:row.time,reduced:true,hunt:hunt,scope:.localCity,visible:{ x,y,z,r in
                !v.planes.contains { $0[0]*x+$0[1]*y+$0[2]*z+$0[3] < -r }
            },emit:{ item in
                found.append(item.id);for c in [item.c0,item.c1,item.c2,item.c3]{words += [c.x,c.y,c.z,c.w]}
            })
            guard found==row.relicIDs,CityArchiveDigest.hex(CityHeliosSkyRailSelection.bytes(words))==row.relicSHA else{throw Failure.unexpected("relic \(row.profile)/\(row.trace)/\(row.tick) expected \(row.relicIDs), got \(found)")}
            relic+=found.count
        }
        glowUpdates+=glowSelector.updates
        let first=rows[0];let v=try CityAdvancedChaseProjection.captureCandidate(eye:.init(first.eye[0],first.eye[1],first.eye[2]),target:.init(first.target[0],first.target[1],first.target[2]),fov:53,aspect:Double(first.width)/Double(first.height))
        for malformed in [Array(v.planes.dropLast()),v.planes.map{_ in [0.0,0,0,0]}] {
            do{_=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:first.x,z:first.z,trafficClock:first.trafficClock,reach:305.76,planes:malformed);throw Failure.unexpected("invalid planes accepted")}catch CityHeliosLandmarkError.invalidView{negatives+=1}
        }
        var ledger=NativeRelicHunt();ledger.load(original:String(repeating:"1",count:50),ledger:String(repeating:"1",count:70));var count=0
        NativeRelicDrawPlan.visit(x:first.x,z:first.z,time:first.time,reduced:true,hunt:ledger,scope:.localCity,visible:{_,_,_,_ in true},emit:{_ in count+=1})
        guard count==0,!ledger.dirty else{throw Failure.unexpected("collected items were rendered")};negatives+=1
        NativeRelicDrawPlan.visit(x:first.x,z:first.z,time:first.time,reduced:true,hunt:.init(),scope:.garage,visible:{_,_,_,_ in true},emit:{_ in count+=1})
        guard count==0 else{throw Failure.unexpected("garage relic authority")};negatives+=1
        print("ASHLEY_WIDE_NATIVE_LANDMARK_PASS views=\(rows.count) clipWords=\(comparisons) maxMatrixResidual=\(maxMatrixError) railRows=\(rail) relicRows=\(relic) refusals=\(negatives) gameplay=false GPU=false")
        print("ASHLEY_WIDE_NATIVE_GLOW_PASS views=\(rows.count) points=\(glowRows) windowUpdates=\(glowUpdates) exactIDs=true drawable=985x455 GPU=false gameplay=false")
        let parked=try JSONDecoder().decode(ParkedWitness.self,from:Data(contentsOf:URL(fileURLWithPath:a[3])))
        let registry=try CityTrafficRegistry(data:Data(contentsOf:URL(fileURLWithPath:a[4])))
        let archive=try CityParkedTrafficArchive(data:Data(contentsOf:URL(fileURLWithPath:a[5])),registry:registry)
        guard parked.physicalTicks==0,!parked.activation,parked.rows.count==4 else{throw Failure.unexpected("parked witness identity")}
        var parkedRows=0
        for row in parked.rows {
            let eye=SIMD3(row.eye[0],row.eye[1],row.eye[2]),target=SIMD3(row.target[0],row.target[1],row.target[2])
            var settings=NativeSoloSettings();settings.wideStrength=row.strength
            let stock=try CityAdvancedChaseProjection.captureCandidate(eye:eye,target:target,fov:53,aspect:Double(row.width)/Double(row.height))
            let lens=try NativeWideLensPlan.make(settings:settings,width:row.width,height:row.height,baseFOV:53)
            let view=try lens.map{try CityWideCaptureProjection.make(stock:stock,lens:$0)} ?? stock
            let native=view.glClip.flatMap{[$0.x,$0.y,$0.z,$0.w]}
            guard row.clip.count==16,zip(native,row.clip).allSatisfy({abs($0-$1)<=2e-8}) else{throw Failure.unexpected("parked camera")}
            let query=CityTrafficVisualQuery(reach:305.76,eco:true,quiet:true,planes:view.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
            let selection=try CityParkedTrafficSelection.select(registry:registry,archive:archive,x:0,z:127,clock:0,parkedUntil:Array(repeating:0,count:63),query:query)
            guard CityParkedTrafficSortSource.matchesInitial(selection),row.batches.count==4,
                  zip(selection.batches,row.batches).allSatisfy({ b,r in b.ids==r.ids && CityArchiveDigest.hex(CityHeliosSkyRailSelection.bytes(b.columns.flatMap{[$0.x,$0.y,$0.z,$0.w]}))==r.sha }),
                  CityParkedTrafficSortSource.sorted(try CityParkedTrafficSortSource.keys(glClipColumns:view.glClip,selection:selection))==row.order else{throw Failure.unexpected("parked seed/order \(row.strength)")}
            parkedRows+=selection.batches.reduce(0){$0+$1.ids.count}
            var hidden=Array(repeating:0.0,count:63);hidden[31]=1
            let filtered=try CityParkedTrafficSelection.select(registry:registry,archive:archive,x:0,z:127,clock:0,parkedUntil:hidden,query:query)
            guard !CityParkedTrafficSortSource.matchesInitial(filtered),filtered.hiddenIDs==[31],!filtered.batches[0].ids.contains(31) else{throw Failure.unexpected("parked hide/seed")}
        }
        print("ASHLEY_WIDE_NATIVE_PARKED_SEED_PASS profiles=4 rows=\(parkedRows) exactSeed=true exactOrder=true hideRefusals=4 GPU=false gameplay=false")
    }
}
