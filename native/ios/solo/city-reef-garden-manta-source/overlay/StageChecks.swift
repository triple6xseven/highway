import Foundation
@main @MainActor enum GardenMantaStageChecks{
    struct Witness:Decodable {
        struct State:Decodable{let x,z:Double,owner:Int}
        struct Row:Decodable {let command:PassAssistCommand,state:State}
        let sourceRevision,sourceTree,label:String,rows:[Row]
    }
    struct Frame:Decodable {
        struct Range:Decodable{let start,count:Int}
        struct Garden:Decodable{let count:Int,ids:[Int],matrix:Data,ranges:[Range]}
        struct Manta:Decodable{let count:Int,matrix:Data,ranges:[Range]}
        struct Order:Decodable{let name:String,z:Double,sphere:[Double],count:Int}
        let real:Bool,route:String?,tick:Int?,x,z,depth,time:Double,eye:[Double],planes,clip:[[Double]],eco,visible:Bool
        let gardens:[Garden],manta:Manta,order:[Order]
    }
    struct Prior:Decodable {
        let route:String,tick,owner:Int,view,projection,material:[[Double]]
    }
    enum Failure:Error{case check(String)}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func need<T>(_ value:T?,_ label:String)throws->T{guard let x=value else{throw Failure.check(label)};return x}
    static func reject(_ body:()throws->Void)throws{
        do{try body()}catch{if error is Failure{throw error};return};throw Failure.check("expected old lane refusal")
    }
    static func main()throws{
        let a=CommandLine.arguments
        try require(a.count==5,"resources, original tapes, garden captures, prior typed packets")
        let root=URL(fileURLWithPath:a[1]),tapes=URL(fileURLWithPath:a[2]),d=URL(fileURLWithPath:a[3]),priorURL=URL(fileURLWithPath:a[4])
        let firstSource=try Data(contentsOf:d.appendingPathComponent("garden-manta-source-frames.json"))
        try require(CityArchiveDigest.hex(firstSource)=="5f78816aee4f8cd9016ef3e972a0f432a06ce15fd8b2c2c468a274c30bc98906","source frame pin")
        let frames=try JSONDecoder().decode([Frame].self,from:firstSource).filter{$0.real&&$0.route=="north-spine"&&($0.tick ?? Int.max)<=10000}
        let selected=Dictionary(uniqueKeysWithValues:frames.map{($0.tick!,$0)})
        let priorBytes=try Data(contentsOf:priorURL)
        try require(CityArchiveDigest.hex(priorBytes)=="8b5af4bced180dc004a789ca0e2239bae2741f3e9df19cf1a380a118fcd87fc3","prior actual genuine Stage packet hash")
        let prior=Dictionary(uniqueKeysWithValues:try JSONDecoder().decode([Prior].self,from:priorBytes).filter{$0.route=="north-spine"&&$0.tick<=10000}.map{($0.tick,$0)})
        try require(selected.count==16&&selected.keys.sorted()==prior.keys.sorted(),"exact sparse genuine source controls")
        let selector=try CityReefGardenMantaSelector(CityReefGardenMantaPack.original(Data(contentsOf:d.appendingPathComponent("ReefGardenManta.assets.bin"))))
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
        try reject{_=try CityHeliosProductSession.openSelectedDrawablePreviewHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)}
        let tape=try Data(contentsOf:tapes.appendingPathComponent("north-spine.json"))
        try require(try digest(tape)=="d74b6b936671890c2eca2216b1525ef02aeb1b2009620b52614df84881167914","exact original real digital route")
        let w=try JSONDecoder().decode(Witness.self,from:tape)
        try require(w.sourceRevision==CityTileGrid.sourceRevision&&w.sourceTree==CityTileGrid.sourceTree&&w.label=="north-spine"&&w.rows.count==12582,"pinned source")
        let point=NativeInputPoint(x:100,y:100),dt=TickClock.stepSeconds
        let session=try CityHeliosProductSession.qualifySelectedOrbitalHost(legacy.stageAssets,physical:physical,domain:next,streamDigest:stream,digest:digest)
        let handlers=try need(session.handlers(),"current handlers");try require(session.confirmAttachment(true),"single attached owner")
        session.setFocused(true);session.certifyLayout(true)
        let run=try session.resume(),owner=session.physicalOwnerForHost
        try require(try session.openObserved91ReefSource(run:run,terrain:terrain,obstacles:obstacles),"exact private Stage qualification source")
        try require(try !session.openObserved91ReefSource(run:run,terrain:terrain,obstacles:obstacles),"duplicate source denied")
        var touch=NativeArrowTouchDispatch<Int,CityStageRun>(handlers:handlers),steer=0.0,previous:CityAsterionSourceFrame?,previousPlan:CityReefGardenMantaDrawPlan?
        try require(touch.begin(900,control:.gas,point:point)&&touch.begin(901,control:.brake,point:point),"actual two pedals")
        touch.move(900,point:.init(x:100,y:40),over:.gas);touch.move(901,point:.init(x:100,y:40),over:.brake)
        var packets=[[String:Any]](),rows=0,gardenRows=0,mantaRows=0,exactMatrixWords=0,uniformWords=0,drawOrderRows=0,staleDenied=0,oldLegal=0,oldRejected=0,repeatUnchanged=0,firstGarden:Int?,firstManta:Int?,maxResidual=0.0
        func compare(_ tick:Int,_ id:Int)throws{
            if let stale=previous{
                try require(try session.withObserved91ReefSource(stale,{_ in true})==nil,"stale prior Stage receipt denied")
                staleDenied+=1;previous=nil
            }
            guard let ref=selected[tick],let p0=prior[tick] else{
                try require(try session.observeSelectedOrbitalHost(run:run,width:986,height:455),"actual source camera/air timeline")
                return
            }
            let f=try need(try session.prepareAsterionSource(run:run,width:986,height:455),"actual Stage current source frame")
            let readout=session.readout
            try require(f.tick==tick&&f.observed91ReefSourceQualified&&f.population==nil&&f.sourceReadout==readout&&session.acceptsAsterionSource(f)&&session.physicalOwnerForHost==owner&&f.palette.owner==id&&id==p0.owner && !f.productionAvailable && !session.presentationAvailable,"genuine source-only stage")
            let plan=try need(try session.withObserved91ReefSource(f,{current in try selector.prepare(current)}),"live typed garden manta")
            if let oldPlan=previousPlan{try require(!selector.accepts(oldPlan.receipt)&&selector.idsForHost(oldPlan.receipt,batch:0)==nil,"old local plan denied")}
            try require(plan.sourceID==f.sourceID&&plan.cameraID==f.camera.id&&plan.tick==tick&&plan.owner==id&&plan.width==986&&plan.height==455&&plan.depth==ref.depth&&plan.committedSeconds==ref.time,"exact sourced identity and raw source clock/depth")
            let v=f.camera.view,b=readout.snapshot.pose.body
            try require(ref.x==b.x&&ref.z==b.z&&ref.eye==[v.eye.x,v.eye.y,v.eye.z]&&ref.clip==v.glClip.map{[$0.x,$0.y,$0.z,$0.w]}&&ref.planes==v.planes,"actual prior camera matches original source capture")
            let r=plan.receipt,counts=ref.gardens.map(\.count)+[ref.manta.count],expected=ref.gardens.map(\.matrix)+[ref.manta.matrix],ranges=ref.gardens.map(\.ranges)+[ref.manta.ranges]
            try require(r.counts==counts&&r.visible==ref.visible,"actual original selection")
            for i in 0..<7{
                let got=try selector.withActiveBytes(r,batch:i){Data($0)} ?? Data()
                try require(got==expected[i],"actual original matrix prefix tick \(tick) batch \(i)")
                exactMatrixWords+=got.count/4
                if i<6{
                    try require(selector.idsForHost(r,batch:i)==ref.gardens[i].ids,"actual original exact bed IDs")
                    gardenRows+=counts[i]
                }else{mantaRows+=counts[i]}
                if let p=r.ranges[i]{try require(ranges[i].count==1&&ranges[i][0].start==p.start&&ranges[i][0].count==p.count,"actual original dirty range")}
                else{try require(ranges[i].isEmpty,"actual original absent dirty")}
            }
            try require(r.order.count==ref.order.count,"actual original local sort count")
            for (a,b) in zip(r.order,ref.order){
                let name=a.id==6 ? "gliders":"garden."+String(a.id)
                try require(name==b.name&&a.count==b.count,"actual original local order")
                let sv=[a.sphere.center.x,a.sphere.center.y,a.sphere.center.z,a.sphere.radius]
                let res=max(abs(a.z-b.z),zip(sv,b.sphere).map{abs($0.0-$0.1)}.max() ?? 0)
                maxResidual=max(maxResidual,res);try require(res<1e-8,"actual source cached sphere")
                drawOrderRows+=1
            }
            if let u=plan.uniform{
                let m=p0.material,q=(p0.view+p0.projection)+[[m[0][0],m[0][1],m[0][2],m[12][1]],[m[2][0],m[2][1],m[2][2],m[12][3]],[m[3][0],m[3][1],m[3][2],m[15][1]],m[8],[m[13][0],m[10][2],0,0]]
                try require(u.wordsForHost.count==13&&q.count==13&&r.drawCalls>0,"208 byte ABI")
                for (u,e) in zip(u.wordsForHost,q){for j in 0..<4{
                    try require(u[j].bitPattern==Float(e[j]).bitPattern,"actual typed original material words");uniformWords+=1
                }}
            }else{try require(r.drawCalls==0,"hidden no uniform to upload")}
            let oldDry=CityTileGrid.asterionSceneIDs.contains(id)&&f.palette.words[13]==0
            if oldDry{try require(try CityStockTerrainUniforms.asterionSceneCandidate(f).vectors==f.materialWords,"old dry material unchanged");oldLegal+=1}
            else{try reject{_=try CityStockTerrainUniforms.asterionSceneCandidate(f)};oldRejected+=1}
            try require(selector.consumeForHost(r),"consume only source ranges")
            if counts.prefix(6).reduce(0,+)>0&&repeatUnchanged<8{
                let again=try need(try session.withObserved91ReefSource(f,{current in try selector.prepare(current)}),"repeat genuine typed source")
                try require(!selector.accepts(r)&&again.receipt.ranges.prefix(6).allSatisfy{$0==nil},"same source dirty garden zero")
                try require(selector.consumeForHost(again.receipt),"repeat source consume")
                repeatUnchanged+=1;previousPlan=again
            }else{previousPlan=plan}
            if firstGarden==nil&&counts.prefix(6).reduce(0,+)>0{firstGarden=tick}
            if firstManta==nil&&counts[6]>0{firstManta=tick}
            packets.append(["route":"north-spine","tick":tick,"owner":id,"x":b.x,"z":b.z,"depth":plan.depth,"sourceOnly":true,"counts":counts,"order":ref.order.map{["name":$0.name,"z":$0.z,"sphere":$0.sphere,"count":$0.count]},"drawCalls":r.drawCalls,"width":plan.width,"height":plan.height,"time":plan.committedSeconds,"matrixSHA":expected.map{CityArchiveDigest.hex($0)},"uniform":plan.uniform?.wordsForHost.map{[$0.x,$0.y,$0.z,$0.w]} as Any? ?? NSNull()])
            rows+=1;previous=f
            print("GARDEN_MANTA_ACTUAL tick=\(tick) owner=\(id) p13=\(plan.depth) garden=\(counts.prefix(6).reduce(0,+)) manta=\(counts[6]) draws=\(r.drawCalls)")
            try JSONSerialization.data(withJSONObject:packets,options:[.sortedKeys]).write(to:d.appendingPathComponent("garden-manta-actual-stage.json"))
        }
        let start=try need(session.advance(at:1000,run:run),"actual baseline")
        try require(start.committed==0&&start.readout.snapshot.ticks==0,"actual baseline no tick")
        try compare(0,189)
        for (i,row) in w.rows.prefix(10000).enumerated(){
            let r=row.command
            touch.move(900,point:.init(x:100,y:r.throttle==0 ? 40:64),over:.gas);touch.move(901,point:.init(x:100,y:r.brake==0 ? 40:64),over:.brake)
            if steer != r.steer{if steer != 0{touch.end(902,terminal:.ended,point:point)};if r.steer != 0{try require(touch.begin(902,control:r.steer<0 ? .left:.right,point:point),"actual arrow touch")};steer=r.steer}
            let step=try need(session.advance(at:1000+Double(i+1)*dt,run:run),"actual tick")
            let b=step.readout.snapshot.pose.body,id=try CityTileGrid.owner(b.x,b.z)
            try require(step.committed==1&&step.discarded==0&&step.readout.snapshot.ticks==i+1&&id==row.state.owner&&abs(b.x-row.state.x)<2e-10&&abs(b.z-row.state.z)<2e-10,"exact original route tick \(i+1)")
            try compare(i+1,id)
        }
        try require(previous != nil&&session.readout.snapshot.ticks==10000,"actual original prefix")
        try session.retire()
        try require(try session.withObserved91ReefSource(previous!,{_ in true})==nil && !session.presentationAvailable,"retired receipt denied")
        staleDenied+=1
        print("GARDEN_MANTA_STAGE_PASS ticks=10000 frames=\(rows) exactMatrixWords=\(exactMatrixWords) gardenRows=\(gardenRows) mantaRows=\(mantaRows) uniformWords=\(uniformWords) drawOrderRows=\(drawOrderRows) firstGarden=\(firstGarden ?? -1) firstManta=\(firstManta ?? -1) repeatUnchanged=\(repeatUnchanged) staleDenied=\(staleDenied) oldDryEqual=\(oldLegal) oldScopeDenied=\(oldRejected) sortResidual=\(maxResidual) actualGPU=false")
        try require(rows==16&&firstGarden==5470&&firstManta==10000&&mantaRows==1&&gardenRows>100&&uniformWords>0&&repeatUnchanged==8&&oldLegal>0&&oldRejected>0&&staleDenied==16,"expected genuine source positive/dry/stale controls")
    }
}
