import Foundation
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fail(what)}}
private func need<T>(_ x:T?,_ what:String)throws->T {guard let x else{throw Fail(what)};return x}
private struct Source:Decodable {
    struct Case:Decodable {struct Row:Decodable{let id:Int,words:[UInt32]};struct Mark:Decodable{let id:Int,value:Double}
        let label,trace,phase:String?,tick,warp:Int,clock,x,z:Double,eco:Bool,glClip:[Double],planes:[CityTrafficVisualPlane],parkedUntil:[Mark],batches:[[Row]]
        var query:CityTrafficVisualQuery {.init(reach:292+172*0.08,eco:eco,quiet:true,planes:planes)}
        var matrix:[SIMD4<Double>] {(0..<4).map{let i=$0*4;return SIMD4(glClip[i],glClip[i+1],glClip[i+2],glClip[i+3])}}
        var until:[Double] {var h=[Double](repeating:0,count:63);for m in parkedUntil{h[m.id]=m.value};return h}
    };let cases:[Case]
}
private struct Order:Decodable {
    struct Seed:Decodable {let color:Int,ids:[Int],matrixSHA:String,center:[Double],radius:Double}
    struct Row:Decodable {struct Key:Decodable{let color:Int,z:Double};let trace,phase:String,tick,warp:Int,depths:[Key],order:[Int]}
    let sourceSHA,populationSHA:String,seed:[Seed],rows:[Row]
}
private struct Physics:Decodable {
    struct Expected:Decodable {let ticks:Int,pose:CityMotionPose,recoveryWarp:Int}
    struct Row:Decodable{let command:PassAssistCommand,expected:Expected}
    struct Recover:Decodable {let tick:Int,before,after:Expected}
    struct Trace:Decodable {let name:String,start:CitySessionStart,initial:Expected,rows:[Row],recoveries:[Recover]}
    let traces:[Trace]
}
private struct Advanced:Decodable {
    struct Row:Decodable {let tick,warp:Int,phase:String,dt:Double?,width,height:Int?,supported:Bool}
    struct Trace:Decodable {let name:String,rows:[Row]}
    let traces:[Trace]
}
@main private enum Checks {
    @MainActor static func main(){do{try run()}catch{print("X34_ORDER_FAIL \(error)");exit(1)}}
    @MainActor static func run()throws {
        let a=CommandLine.arguments,d=JSONDecoder();try require(a.count==10,"source, order, pack, advanced physical root, raw physical, advanced source, legacy visual root, terrain context, obstacle pack")
        func bytes(_ i:Int)throws->Data{try Data(contentsOf:URL(fileURLWithPath:a[i]))}
        let sourceData=try bytes(1),orderData=try bytes(2),source=try d.decode(Source.self,from:sourceData),orig=try d.decode(Order.self,from:orderData),root=URL(fileURLWithPath:a[4])
        try require(CityArchiveDigest.hex(orderData)==CityParkedTrafficSortSource.witnessSHA&&CityArchiveDigest.hex(sourceData)==orig.sourceSHA,"sealed source opaque ordering witness")
        let r=try CityTrafficRegistry(data:Data(contentsOf:root.appendingPathComponent("traffic-registry.json"))),archive=try CityParkedTrafficArchive(data:bytes(3),registry:r),west=try CityTileArchive(data:Data(contentsOf:root.appendingPathComponent("terrain-west.json")),scope:.qualifiedWest)
        for (actual,expected) in zip(CityParkedTrafficSortSource.initial,orig.seed){try require(actual.color==expected.color&&actual.ids==expected.ids&&actual.matrixSHA==expected.matrixSHA&&[actual.center.x,actual.center.y,actual.center.z]==expected.center&&actual.radius==expected.radius,"exact genuine first-visible sphere seed")}
        let chase=source.cases.filter{$0.label=="chase"};try require(chase.count==orig.rows.count&&chase.count==3080,"all source sort cases")
        var draws=0,keys=0,exact=0,maxError=0.0,orders=Set<[Int]>()
        for (c,o) in zip(chase,orig.rows){
            try require(c.trace==o.trace&&c.phase==o.phase&&c.tick==o.tick&&c.warp==o.warp,"source order trace identity")
            let selection=try CityParkedTrafficSelection.select(registry:r,archive:archive,x:c.x,z:c.z,clock:c.clock,parkedUntil:c.until,query:c.query),z=try CityParkedTrafficSortSource.keys(glClipColumns:c.matrix,selection:selection),order=CityParkedTrafficSortSource.sorted(z)
            try require(order==o.order&&z.count==o.depths.count,"actual Three opaque order \(o.trace) \(o.tick) \(order) != \(o.order)")
            for (a,e) in zip(z,o.depths){let err=abs(a.z-e.z);try require(a.color==e.color&&err<1e-10,"actual homogeneous GL projected-Z key");keys+=1;if a.z.bitPattern==e.z.bitPattern{exact+=1};maxError=max(maxError,err)}
            draws+=order.count;orders.insert(order)
        }
        try require(draws==1903&&orders.count==13&&orig.rows[0].order==[0,2,1,3],"actual complete source draw-order corpus")
        print("X34_ORDER_SOURCE_PASS frames=3080 draws=\(draws) orderSequences=\(orders.count) homogeneousKeys=\(keys) exact=\(exact) max=\(maxError)")
        let raw=try d.decode(Physics.self,from:bytes(5)).traces[0],advanced=try d.decode(Advanced.self,from:bytes(6)).traces[0]
        try require(raw.name==advanced.name&&raw.name=="recover-orbital-stopped","actual original first-source trace")
        let cases=chase.filter{$0.trace==raw.name},ordersExpected=orig.rows.filter{$0.trace==raw.name}
        let terrain=try CityTerrainVisualResource.load(contextRoot:URL(fileURLWithPath:a[8]),cityAssetsRoot:URL(fileURLWithPath:a[7])),world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:bytes(9))
        let session=try CityVehicleSession(archive:west,start:.orbital,tiles:CityTileGrid.scopeIDs,referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,trafficPolicy:.qualifiedLocal(r),greenStartPolicy:.qualifiedLocalStock,checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        let pose=try CityAdvancedVehiclePoseBinding(session:session,lease:session.lease),camera=CityAdvancedChaseCamera(binding:pose,world:world),stock=try NativeBodyAppearanceDescriptor(vehicleID:31,equipped:.stock),store=ZxcAccessoryKitStore("x34-order-existing-real-selection-host-asset-fixture"),look=try ZxcAppearanceSelectionOwner(store:store,initial:stock,projectedPixels:200),material=CityAdvancedClearMaterialOwner(camera:camera,appearance:look),foreignMaterial=CityAdvancedClearMaterialOwner(camera:camera,appearance:look)
        let parked=try CityParkedTrafficAuthority(session:session,registry:r,archive:archive),foreignParked=try CityParkedTrafficAuthority(session:session,registry:r,archive:archive);let foreignRun=try foreignParked.begin()
        var poseRun=try pose.begin(),parkRun=try parked.begin(),index=0,actionIndex=0,negative=0,live=0,warps=0
        var orderOwner:CityParkedTrafficOrderOwner?,old:CityParkedTrafficOrderOwner.Prepared?,firstParked:CityParkedTrafficAuthority.Frame?,firstMaterial:CityAdvancedClearMaterialFrame?
        func query(_ cam:CityAdvancedChaseFrame)->CityTrafficVisualQuery {.init(reach:292+172*0.08,eco:true,quiet:true,planes:cam.view.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})}
        func sample(_ dt:Double,_ reset:Bool,_ width:Int,_ height:Int)throws->(CityAdvancedClearMaterialFrame,CityParkedTrafficAuthority.Frame){
            let c=try need(camera.sample(displaySeconds:dt,resetView:reset,width:width,height:height,reach:292+172*0.08,poseRun:poseRun){d,r in try pose.sample(run:poseRun,displaySeconds:d,resetView:r)},"genuine current source camera")
            let m=try need(material.sample(c),"genuine current stock material"),f=try parked.capture(query(c),run:parkRun);return (m,f)
        }
        func accept(_ m:CityAdvancedClearMaterialFrame,_ f:CityParkedTrafficAuthority.Frame,_ expected:[Int])throws {
            let o=try need(orderOwner,"actual primed order owner"),p=try need(o.prepare(authority:parked,run:parkRun,frame:f,materialOwner:material,materialFrame:m),"actual accepted ordered parked plan")
            try require(p.colors==expected&&o.matches(p),"actual native stock source order \(p.colors) != \(expected)")
            if let old{try require(!o.matches(old),"retired camera/parked source order accepted");negative+=1}
            old=p;live+=1
        }
        func consume()throws {
            while index<cases.count {
                let c=cases[index],row=advanced.rows[index],snapshot=session.snapshot
                if c.tick != snapshot.ticks || c.warp != snapshot.recoveryWarp{break}
                let (m,f)=try sample(try need(row.dt,"actual source dt"),index==0,try need(row.width,"source width"),try need(row.height,"source height"))
                if index==0 {
                    firstParked=f;firstMaterial=m
                    try require(try CityParkedTrafficOrderOwner.prime(authority:foreignParked,run:foreignRun,frame:f,materialOwner:material,first:m)==nil,"foreign parked first accepted");negative+=1
                    let other=try need(foreignMaterial.sample(m.camera),"actual foreign material token")
                    try require(try CityParkedTrafficOrderOwner.prime(authority:parked,run:parkRun,frame:f,materialOwner:foreignMaterial,first:m)==nil,"foreign material first accepted");negative+=1
                    try require(try CityParkedTrafficOrderOwner.prime(authority:parked,run:parkRun,frame:f,materialOwner:material,first:other)==nil,"other first material frame accepted");negative+=1
                    let plane=CityTrafficVisualPlane(x:0,y:0,z:1,c:-10000),wrong=CityTrafficVisualQuery(reach:f.query.reach,eco:true,quiet:true,planes:[plane,plane,plane,plane,plane,plane])
                    let unknown=try foreignParked.capture(wrong,run:foreignRun)
                    try require(try CityParkedTrafficOrderOwner.prime(authority:foreignParked,run:foreignRun,frame:unknown,materialOwner:material,first:m)==nil,"unknown actual first visible prefix accepted");negative+=1
                    orderOwner=try need(CityParkedTrafficOrderOwner.prime(authority:parked,run:parkRun,frame:f,materialOwner:material,first:m),"exact genuine index0 initial prefix prime")
                    try require(try orderOwner!.prepare(authority:parked,run:parkRun,frame:f,materialOwner:foreignMaterial,materialFrame:other)==nil,"duplicate genuine material owner borrowed original seed");negative+=1
                    try accept(m,f,ordersExpected[index].order)
                    // Stage actually warms index0, then first presented index1
                    // at dt0. No new physics or pretend re-seed is allowed.
                    let (next,nf)=try sample(0,false,m.camera.width,m.camera.height);try require(next.camera.presentationIndex==1&&next.camera.displaySeconds==0,"actual initial preview index1")
                    try require(try CityParkedTrafficOrderOwner.prime(authority:parked,run:parkRun,frame:nf,materialOwner:material,first:next)==nil,"nonfirst source re-seeded");negative+=1
                    try require(try CityParkedTrafficOrderOwner.prime(authority:parked,run:parkRun,frame:try need(firstParked,"first frame"),materialOwner:material,first:try need(firstMaterial,"first material"))==nil,"stale initial seed accepted");negative+=1
                    try accept(next,nf,ordersExpected[index].order)
                }else{try accept(m,f,ordersExpected[index].order)}
                try require(session.snapshot==snapshot,"draw order changed physical source");index+=1
            }
        }
        func actions()throws {
            while actionIndex<raw.recoveries.count&&raw.recoveries[actionIndex].tick==session.snapshot.ticks{
                try consume();let action=raw.recoveries[actionIndex],prior=old,o=try need(orderOwner,"persistent scene order owner")
                let receipt=try need(session.recoveryPoint(lease:session.lease),"actual same-clock Recover selection");_=try session.recover(receipt,lease:session.lease)
                try require(session.snapshot.ticks==action.tick&&session.snapshot.recoveryWarp==action.after.recoveryWarp&&session.snapshot.pose.time==action.after.pose.time,"actual same-clock Recover")
                if let prior{try require(!o.matches(prior),"Recover retained stale ordered draw");negative+=1}
                try camera.invalidateFrame();try pose.invalidate();poseRun=try pose.begin();try material.invalidateFrame();parked.invalidate();parkRun=try parked.begin();actionIndex+=1;warps+=1;try consume()
            }
        }
        try consume();try actions();for row in raw.rows{_=try session.step(row.command,lease:session.lease);try require(session.snapshot.ticks==row.expected.ticks,"actual source step");try consume();try actions()}
        try require(index==cases.count&&actionIndex==raw.recoveries.count&&warps==1&&live==248,"same seeded scene full actual source plus preview")
        let snapshot=session.snapshot,o=try need(orderOwner,"actual seeded scene"),p=try need(old,"last prepared")
        try session.pause(lease:session.lease);try require(!o.matches(p),"pause retained ordered frame");negative+=1
        parked.invalidate();try camera.invalidateFrame();try pose.invalidate();try material.invalidateFrame();try session.resume(lease:session.lease);parkRun=try parked.begin();poseRun=try pose.begin()
        let (m,f)=try sample(0,true,mWidth(p),mHeight(p)),fresh=try need(o.prepare(authority:parked,run:parkRun,frame:f,materialOwner:material,materialFrame:m),"same scene seed survives valid pause cut")
        try require(o.matches(fresh) && !o.matches(p),"same clock resume fresh order only");negative+=1
        o.retire();try require(!o.matches(fresh),"terminated scene seed accepted");negative+=1
        try require(session.snapshot==snapshot,"order retirement changed physics")
        parked.retire();foreignParked.retire();try material.retire();try foreignMaterial.retire();try camera.retire();try pose.retire();try look.retire();_=try session.retire(lease:session.lease)
        print("X34_ORDER_LIVE_PASS first0ThenPreview1=1 actualFrames=\(live) Recover=\(warps) pauseFresh=1 sourceRefusals=\(negative), same scene seed, no GPU")
    }
    @MainActor static func mWidth(_ p:CityParkedTrafficOrderOwner.Prepared)->Int {p.source.width}
    @MainActor static func mHeight(_ p:CityParkedTrafficOrderOwner.Prepared)->Int {p.source.height}
}
