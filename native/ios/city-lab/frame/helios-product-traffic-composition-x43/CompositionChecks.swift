import Foundation
private struct Fail:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
private func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fail(what)}}
private struct Source:Decodable {
    struct Burst:Decodable {let id:Int,x,y,z,at,speed:Double;var native:CityTrafficBurst{.init(id:id,x:x,y:y,z:z,at:at,speed:speed)}}
    struct Row:Decodable {let id,paint:Int,truck,braking:Bool,disposition:String,words:[UInt32]?,centerY:Double?,axles:[Double]?}
    struct Chip:Decodable{let id,fragment:Int}
    struct View:Decodable{
        let query:CityTrafficVisualQuery,clip,projection,view,eye:[Double],rows:[Row],batches:[[Int]],chips:Int,fragmentWords,colors:[UInt32],fragments:[Chip]
    }
    struct Tick:Decodable{let tick,warp,owner:Int,x,z,time:Double,command:PassAssistCommand?,bursts:[Burst],views:[View]}
    struct Trace:Decodable{let start:CitySessionStart,rows:[Tick]}
    struct Stats:Decodable{let queryCount,candidateRows,poseRows,chipFrames,chips:Int}
    let pin,tree,oracleSHA,debrisSHA:String,stats:Stats,traces:[Trace]
}
private func cols(_ v:[Double])->[SIMD4<Double>]{stride(from:0,to:v.count,by:4).map{SIMD4(v[$0],v[$0+1],v[$0+2],v[$0+3])}}
private func camera(_ v:Source.View)throws->CityTrafficCompositionCameraX43{
    // Controlled source overhead camera, exact original source colors from
    // X41 source row 0; adjust only cameraPosition/reach to this projection.
    // This is NOT a qualified live dynamic City atmosphere or Chase owner.
    var m=Array(repeating:Array(repeating:Float(0),count:4),count:16)
    m[0]=[Float(v.eye[0]),Float(v.eye[1]),Float(v.eye[2]),0]
    m[1]=[0.08477356284856796,0.0486404113471508,0.20662404596805573,0]
    m[2]=[0.38972920179367065,0.18816834688186646,0.35973843932151794,0]
    m[3]=[0.5675634145736694,0.9677974581718445,0.8590459227561951,0]
    m[5]=[0.1914888620376587,0.12835365533828735,0.1981278359889984,0]
    m[13]=[Float(v.query.reach),660.04,0.4064343,0]
    return .init(query:v.query,clip:cols(v.clip),projection:cols(v.projection),view:cols(v.view),material:try CityStockTerrainUniforms(m),width:512,height:512)
}
private struct Counts{var views=0,bodies=0,bodyWords=0,candidateRows=0,chips=0,chipWords=0,active=0,stale=0,refusals=0,windowChanges=0,gpu=0,commits=0}
@main private struct CompositionChecks {
    @MainActor static func main(){do{try run()}catch{print("X43_COMPOSITION_FAIL \(error)");exit(1)}}
    @MainActor private static func run()throws{
        let a=CommandLine.arguments
        #if X43_APPLE_GPU
        try require(a.count==17,"source, legacy, expanded, registry, npc, placement, descriptor, pack, terrain, mesh, fragments, libraries")
        #else
        try require(a.count==13,"source, legacy, expanded, registry, npc, placement, descriptor, pack, terrain, mesh, fragments")
        #endif
        func data(_ p:String)throws->Data{try Data(contentsOf:URL(fileURLWithPath:p))}
        func terrain(_ name:String)throws->Data{try data(URL(fileURLWithPath:a[9]).appendingPathComponent(name).path)}
        let bytes=try data(a[1]);try require(CityArchiveDigest.hex(bytes)=="5bf7c979e242dcd7b2c607364859038e4706fd37e91df7348c8c7eaa070c9f07","source tape digest")
        let tape=try JSONDecoder().decode(Source.self,from:bytes)
        try require(tape.pin==CityTileGrid.sourceRevision&&tape.tree==CityTileGrid.sourceTree&&tape.traces.count==3,"source pin")
        let assets=try CityStageAssets(world:data(a[2]),placement:data(a[6]),palmDescriptor:data(a[7]),palmPackageRoot:URL(fileURLWithPath:a[8]),
            terrainManifest:terrain("TerrainManifest.json"),terrainVertices:terrain("TerrainVertices.bin"),terrainIndices:terrain("TerrainIndices.bin"),
            terrainVertexShader:terrain("TerrainVertex.glsl"),terrainFragmentShader:terrain("TerrainFragment.glsl"))
        let ground=try CityTrafficOnlyTerrain.load(from:URL(fileURLWithPath:a[5])),mesh=try CityTrafficMeshArchive(data:data(a[10])),chips=try CityTrafficDebrisArchiveX42(data:data(a[11]))
        let registry=try data(a[4]),expanded=try data(a[3]),west=try data(a[12])
        func digest(_ d:Data)throws->String{CityArchiveDigest.hex(d)}
        func stream(_ read:((Data)throws->Void)throws->Void)throws->String{var d=Data();try read{d.append($0)};return try digest(d)}
        #if X43_APPLE_GPU
        let gpu=try X43AppleCompositionChecks(mesh:mesh,fragments:chips,bodyLibrary:URL(fileURLWithPath:a[13]),debrisLibrary:URL(fileURLWithPath:a[14]),manifest:URL(fileURLWithPath:a[15]),raw:URL(fileURLWithPath:a[16]))
        #endif
        var n=Counts()
        for trace in tape.traces{
            let legacy=trace.start == .trafficWestTruck
            let stage:CityPracticeStage
            if legacy{stage=try CityPracticeStage.openQualifiedLocalRecoveryForHost(assets,recoveryAssets:.init(world:west,trafficRegistry:registry),start:trace.start,streamDigest:stream,digest:digest)}
            else{stage=try CityPracticeStage.openExpandedHeliosForHost(assets,helios:expanded,registry:registry,ground:ground,start:trace.start,streamDigest:stream,digest:digest)}
            var run=try stage.resume(),owner=try stage.installTrafficCompositionX43(run:run,ground:ground,mesh:mesh,fragments:chips),old:CityStageTrafficCompositionX43.Frame?
            do{_=try stage.installTrafficCompositionX43(run:run,ground:ground,mesh:mesh,fragments:chips);throw Fail("duplicate owner")}
            catch CityTrafficCompositionErrorX43.stale{n.stale+=1}
            for t in trace.rows{
                let label="\(trace.start)/\(t.tick)"
                if let raw=t.command{
                    let before=stage.readout,r=stage.advance(seconds:1/120,run:run){raw}
                    try require(r?.committed==1&&r?.due==1&&r?.discarded==0,label+" actual stage commit \(stage.readout.phase)")
                    if before.physicsTileIDs != stage.readout.physicsTileIDs{n.windowChanges+=1}
                    if let prev=old{try require(!owner.matches(prev),label+" old actual tick current");n.stale+=1;old=nil}
                    n.commits+=1
                }
                let s=stage.readout,p=s.snapshot.pose.body
                try require(s.snapshot.ticks==t.tick && s.snapshot.pose.time==t.time && s.snapshot.recoveryWarp==t.warp && abs(p.x-t.x)<1e-10 && abs(p.z-t.z)<1e-10 && s.physicsTileIDs.contains(t.owner),label+" actual source physics")
                try require(s.snapshot.trafficHistory?.bursts==t.bursts.map(\.native),label+" actual traffic ledger")
                for (viewIndex,v) in t.views.enumerated(){
                    let c=try camera(v),f=try owner.prepare(c)
                    try require(owner.matches(f)&&f.camera==c&&f.readout==s&&f.stamp.ticks==t.tick&&f.stamp.clock==t.time&&f.stamp.session==stage.physicalOwnerForHost,label+" stage ownership")
                    if let prev=old{try require(!owner.matches(prev),label+" earlier view current");n.stale+=1}
                    old=f
                    try require(f.bodyIDs==v.batches&&f.bodyRows.count==v.rows.count&&f.orderedGroups==[v.batches[0].count,v.batches[1].count,v.chips],label+" original ordered groups")
                    for (g,w) in zip(f.bodyRows,v.rows){
                        try require(g.id==w.id&&g.paint==w.paint&&g.truck==w.truck&&g.braking==w.braking&&String(describing:g.disposition)==w.disposition&&g.words==w.words&&g.centerY==w.centerY&&g.axles==w.axles,label+" original body row \(w.id)")
                        n.candidateRows+=1;if g.words != nil{n.bodies+=1;n.bodyWords+=16}
                    }
                    try require(f.debrisRows.count==v.chips&&f.debrisRows.map(\.id)==v.fragments.map(\.id)&&f.debrisRows.map(\.fragment)==v.fragments.map(\.fragment)&&f.debrisRows.flatMap(\.words)==v.fragmentWords&&f.debrisRows.flatMap(\.colors)==v.colors,label+" original debris FIFO")
                    n.chips+=v.chips;n.chipWords+=v.chips*19;n.active+=v.chips>0 ? 1:0;n.views+=1
                    if v.chips>0{
                        do{try stage.x43BodyOnlyForHost(v.query,run:run,ground:ground);throw Fail(label+" existing body-only guard relaxed")}
                        catch CityFullTrafficError.unavailableDebris{n.refusals+=1}
                    }else{try stage.x43BodyOnlyForHost(v.query,run:run,ground:ground)}
                    #if X43_APPLE_GPU
                    if try gpu.check(owner:owner,frame:f,start:trace.start.rawValue,tick:t.tick,index:viewIndex){n.gpu+=1}
                    #endif
                    try require(stage.readout==s,label+" render changed physical stage")
                }
                if t.tick==0,let f=old,let v=t.views.last{
                    let base=stage.readout.physicsTileIDs,next=legacy ? [169,170]:[base[0]-1,base[0]]
                    try stage.x43ProbeWindowForHost(base,run:run);try require(owner.matches(f),label+" no-op window revoked")
                    try stage.x43ProbeWindowForHost(next,run:run);try require(!owner.matches(f),label+" same-tick B stale")
                    try stage.x43ProbeWindowForHost(base,run:run);try require(!owner.matches(f),label+" same-tick A/B/A stale")
                    n.stale+=2
                    let fresh=try owner.prepare(camera(v))
                    try require(stage.pause(run:run),label+" real pause");try require(!owner.matches(fresh),label+" paused receipt")
                    run=try stage.resume();let prior=owner
                    owner=try stage.installTrafficCompositionX43(run:run,ground:ground,mesh:mesh,fragments:chips)
                    try require(!owner.matches(fresh) && !prior.matches(fresh),label+" old run revived")
                    n.stale+=2;old=nil
                }
                if t.tick==285 && legacy,let oldFrame=old,let v=t.views.first{
                    // Formerly valid active debris, now an unrelated view
                    // projection with incompatible far/clip combination.
                    let c=try camera(v);var proj=c.projection;proj[2].z = -2/1999.9;proj[3].z = -2000.1/1999.9
                    let bad=CityTrafficCompositionCameraX43(query:c.query,clip:c.clip,projection:proj,view:c.view,material:c.material,width:c.width,height:c.height)
                    do{_=try owner.prepare(bad);throw Fail(label+" incompatible second leaf accepted")}catch CityTrafficDebrisErrorX42.unsupportedFog{}
                    try require(!owner.matches(oldFrame),label+" partial failure retained older transaction")
                    let first=try owner.prepare(c),second=try owner.prepare(camera(t.views[1])),third=try owner.prepare(c)
                    try require(!owner.matches(first) && !owner.matches(second)&&owner.matches(third)&&third.orderedGroups==first.orderedGroups,label+" actual query A/B/A")
                    n.stale+=3;old=third
                }
            }
            if let f=old{try stage.retire();try require(!owner.matches(f),"retired stage current");n.stale+=1}else{try stage.retire()}
            print("X43_COMPOSITION_ROUTE \(trace.start) committed=\(trace.rows.count-1)")
        }
        try require(n.commits==1680&&n.views==tape.stats.queryCount&&n.candidateRows==tape.stats.candidateRows&&n.bodies==tape.stats.poseRows&&n.chips==tape.stats.chips&&n.active==tape.stats.chipFrames&&n.refusals==16&&n.windowChanges>=2,"complete original coverage")
        #if X43_APPLE_GPU
        try gpu.finish(expected:n.gpu)
        #endif
        print("X43_COMPOSITION_PASS commits=\(n.commits) views=\(n.views) candidateRows=\(n.candidateRows) bodyMatrices=\(n.bodies) bodyWords=\(n.bodyWords) chips=\(n.chips) chipWords=\(n.chipWords) active=\(n.active) bodyRefusals=\(n.refusals) stale=\(n.stale) windows=\(n.windowChanges) GPU=\(n.gpu)")
    }
}
