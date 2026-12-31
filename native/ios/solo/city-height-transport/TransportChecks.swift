import Foundation

/// Same selected 38-owner native physics session, source command tape. One
/// transport changes; no fake pose, render/presentation receipt or new mode.
@main struct TransportChecks {
    struct Pose:Decodable{let pose:[Double],gear:Int,airborne:Bool,wall,street,traffic:Int}
    struct Row:Decodable{let command:PassAssistCommand,expected:Pose}
    struct Route:Decodable{let sourceRevision,sourceTree:String,initial:Pose,rows:[Row]}
    struct Refusal:Error{let detail:String}
    static func need(_ ok:Bool,_ message:String)throws{if !ok{throw Refusal(detail:message)}}
    static func exactFile(_ url:URL,_ sha:String)throws->Data{
        let d=try Data(contentsOf:url);try need(CityArchiveDigest.hex(d)==sha,"unexpected source bytes \(url.lastPathComponent)");return d
    }
    @MainActor static func main()throws {
        let args=CommandLine.arguments
        try need(args.count==6,"archive, height root, registry, npc ground, original route")
        let archiveData=try exactFile(URL(fileURLWithPath:args[1]),"52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4")
        let root=URL(fileURLWithPath:args[2],isDirectory:true)
        let registry=try CityTrafficRegistry(data:exactFile(URL(fileURLWithPath:args[3]),"913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5"))
        let npc=try CityTrafficOnlyTerrain(data:exactFile(URL(fileURLWithPath:args[4]),"b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9"))
        let route=try JSONDecoder().decode(Route.self,from:exactFile(URL(fileURLWithPath:args[5]),"1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293"))
        try need(route.sourceRevision==CityTileGrid.sourceRevision&&route.sourceTree==CityTileGrid.sourceTree&&route.rows.count==11262,"original route identity")
        let original=try CityTileArchive(data:archiveData,scope:.qualifiedAsterionDamageX45)
        let opened=DispatchTime.now().uptimeNanoseconds
        let seek=try CityTileArchive(data:archiveData,scope:.qualifiedAsterionDamageX45,heightRoot:root)
        let coldMS=Double(DispatchTime.now().uptimeNanoseconds-opened)/1e6
        try need(original.tileIDs==seek.tileIDs&&seek.tileIDs.count==38&&original.archiveHeightBytes==255512&&seek.archiveHeightBytes==0&&seek.seekReads==38,"cold projection or retained heights")
        try need(original.staticCount==seek.staticCount&&original.streetCount==seek.streetCount,"collider counts")
        func session(_ archive:CityTileArchive)throws->CityVehicleSession {
            // Same arguments as CityPracticeStage.makeSession at the
            // extended Orbital spawn. The Stage factory is unchanged.
            try CityVehicleSession(archive:archive,start:.orbital,tiles:CityTileGrid.scopeIDs,capacity:4,
                referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
                trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,
                checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock,trafficGround:npc,damageOrbitalWitness:true)
        }
        var maximum=0.0
        func check(_ actual:CitySessionSnapshot,_ expected:Pose)throws{
            let p=actual.pose,b=p.body
            let a=[b.x,b.z,b.altitude,b.mx,b.mz,b.v,b.azimuth,p.yawRate]
            try need(a.count==expected.pose.count&&p.gear==expected.gear&&b.airborne==expected.airborne&&actual.wallHistory.gameHits==expected.wall&&actual.streetHistory.total==expected.street&&actual.trafficHistory?.destroyed==expected.traffic,"original discrete state")
            for (x,y) in zip(a,expected.pose){let e=abs(x-y);try need(e.isFinite&&e<=1e-5,"original gameplay residual");maximum=max(maximum,e)}
        }
        for run in 1...2{
            let old=try session(original),new=try session(seek)
            let oldRun=UUID(),newRun=UUID()
            let oldAdmission=try CityHeliosSessionAdmission(session:old,archive:original,run:oldRun)
            let newAdmission=try CityHeliosSessionAdmission(session:new,archive:seek,run:newRun)
            func advance(_ s:CityVehicleSession,_ a:CityHeliosSessionAdmission<UUID>,_ r:UUID,_ command:PassAssistCommand)throws->(CitySessionSnapshot,UInt64,UInt64) {
                let begin=DispatchTime.now().uptimeNanoseconds
                _=try a.admit(request:r,liveRun:r,lease:s.lease)
                let admitted=DispatchTime.now().uptimeNanoseconds
                let snapshot=try s.step(command,lease:s.lease)
                return (snapshot,admitted-begin,DispatchTime.now().uptimeNanoseconds-begin)
            }
            let staleReads=seek.seekReads,initialState=new.snapshot
            do{_=try newAdmission.admit(request:UUID(),liveRun:newRun,lease:new.lease);throw Refusal(detail:"stale run admitted")}catch CityHeliosAdmissionError.staleRun{}
            try need(seek.seekReads==staleReads&&new.snapshot==initialState,"stale run changed state or read file")
            try need(old.snapshot==new.snapshot&&old.tileIDs==new.tileIDs,"initial exact state")
            try check(new.snapshot,route.initial)
            var owners=[189],windows=[Int](),before=new.tileIDs,oldNS=[UInt64](),newNS=[UInt64]()
            var reads=0,readTicks=0,peakBytes=0
            oldNS.reserveCapacity(route.rows.count);newNS.reserveCapacity(route.rows.count)
            for (i,row) in route.rows.enumerated(){
                let tick=i+1,r=seek.seekReads,t=seek.seekReadNS
                let a:CitySessionSnapshot,b:CitySessionSnapshot,oldAdmissionNS:UInt64,newAdmissionNS:UInt64
                // Reverse A/B execution order in the second fresh session.
                do {
                    if run==1{
                        let x=try advance(old,oldAdmission,oldRun,row.command),y=try advance(new,newAdmission,newRun,row.command)
                        a=x.0;b=y.0;oldAdmissionNS=x.1;newAdmissionNS=y.1;oldNS.append(x.2);newNS.append(y.2)
                    }else{
                        let y=try advance(new,newAdmission,newRun,row.command),x=try advance(old,oldAdmission,oldRun,row.command)
                        a=x.0;b=y.0;oldAdmissionNS=x.1;newAdmissionNS=y.1;oldNS.append(x.2);newNS.append(y.2)
                    }
                }catch{throw Refusal(detail:"real admission/step failed at run \(run) tick \(tick): \(error)")}
                try need(a==b&&old.tileIDs==new.tileIDs,"transport changed committed physics \(tick)")
                try check(b,row.expected)
                let ids=new.tileIDs,body=b.pose.body,owner=try CityTileGrid.owner(body.x,body.z)
                try need(ids.count<=4&&ids.contains(owner)&&new.residentHeightBytes<=26896,"bounded actual window")
                peakBytes=max(peakBytes,new.residentHeightBytes)
                if owners.last != owner{owners.append(owner)}
                let changed=ids != before,delta=seek.seekReads-r,readNS=seek.seekReadNS-t
                if delta>0{readTicks+=1;reads+=delta}
                if changed{windows.append(tick);print("ASHLEY_CITY_SEEK_SEAM run=\(run) tick=\(tick) prior=\(before) next=\(ids) reads=\(delta) verifiedReadMS=\(Double(readNS)/1e6) oldAdmissionMS=\(Double(oldAdmissionNS)/1e6) seekAdmissionMS=\(Double(newAdmissionNS)/1e6) oldStepMS=\(Double(oldNS.last!)/1e6) seekStepMS=\(Double(newNS.last!)/1e6)")}
                try need(changed || delta==0,"unexpected disk work on same final window \(tick)")
                before=ids
            }
            try need(owners==[189,188,170,169,168,167,149,148]&&windows==[1909,3961,5874,8938,10253],"original physical crossings")
            try need(reads>0&&readTicks<=windows.count&&peakBytes==26896,"bounded seek transactions")
            func p95(_ ns:[UInt64])->Double{Double(ns.sorted()[Int(ceil(Double(ns.count)*0.95))-1])/1e6}
            print("ASHLEY_CITY_SEEK_ROUTE_PASS run=\(run) ticks=11262 owners=8 windows=5 reads=\(reads) readTicks=\(readTicks) peakHeightBytes=\(peakBytes) archiveHeightBytes=0 exactSnapshot=true oldP95MS=\(p95(oldNS)) seekP95MS=\(p95(newNS)) maxOriginalPose=\(maximum) actualStageDrawable=false physicalDevice=false")
            let retiredA=try old.retire(lease:old.lease),retiredB=try new.retire(lease:new.lease)
            try need(retiredA&&retiredB&&old.residentHeightBytes==0&&new.residentHeightBytes==0,"retire physical residency")
        }
        // Negative: after opening a good archive, a corrupt future tile must
        // never publish a partial snapshot or extend the admitted domain.
        let fm=FileManager.default,tmp=fm.temporaryDirectory.appendingPathComponent("hwy-seek-"+UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:tmp,withIntermediateDirectories:false);defer{try? fm.removeItem(at:tmp)}
        for name in ["height.bin","height.json"]{try fm.copyItem(at:root.appendingPathComponent(name),to:tmp.appendingPathComponent(name))}
        let fault=try CityTileArchive(data:archiveData,scope:.qualifiedAsterionDamageX45,heightRoot:tmp)
        let cache=try CityTileCache(archive:fault,capacity:4),lease=cache.begin()
        guard let prior=try cache.admit([189],lease:lease)else{throw Refusal(detail:"missing old window")}
        let oldWord=try prior.tile(189).heightWord(i:0,j:0),count=fault.seekReads
        do{_=try cache.admit([0,189],lease:lease);throw Refusal(detail:"unadmitted full-world ID accepted")}catch CityTileError.invalidWindow{}
        try need(fault.seekReads==count&&cache.accepts(prior),"invalid scope touched disk or invalidated owner")
        let writer=try FileHandle(forUpdating:tmp.appendingPathComponent("height.bin"));defer{try? writer.close()}
        let offset=UInt64(16+188*6724);try writer.seek(toOffset:offset)
        guard let byte=try writer.read(upToCount:1),byte.count==1 else{throw Refusal(detail:"bad negative setup")}
        try writer.seek(toOffset:offset);try writer.write(contentsOf:Data([byte[byte.startIndex]^1]))
        do{_=try cache.admit([188,189],lease:lease);throw Refusal(detail:"corrupt tile was admitted")}catch CityFullHeightStore.Failure.tile{}
        try need(cache.accepts(prior)&&cache.residentTiles==1,"failed swap mutated current window")
        let retained=try cache.window(for:lease)?.tile(189).heightWord(i:0,j:0)
        try need(retained==oldWord,"failed swap changed old height")
        try need(cache.retire(lease)&&cache.residentHeightBytes==0,"retired negative cache")
        print("ASHLEY_CITY_SEEK_NEGATIVES_PASS coldValidationMS=\(coldMS) corruptAtomic=true unadmittedRefused=true noSecondCache=true noNewIPA=true")
    }
}
