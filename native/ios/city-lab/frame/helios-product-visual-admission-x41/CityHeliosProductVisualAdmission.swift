import Foundation

// Compiled only by the X41 disposable host graph, not by any live app.
// A sealed source witness is an expected-result oracle, never a camera,
// physical-state, appearance, encoder or render-authoritative receipt.
enum X41VisualError:Error,Equatable {case source,unmapped,stale,scope,coverage(String),missingGeometry,unsupportedMaterial,productBlocked}
private func requireX41(_ yes:Bool,_ what:String)throws {if !yes{throw X41VisualError.coverage(what)}}

struct X41DynamicWitness {
    struct State:Decodable {let owner:Int;let x,z,altitude:Double}
    struct Camera:Decodable {let permitted:Bool;let eye,target,view,glProjection,glClip:[Double];let planes:[[Double]];let boom,terrainHeight:Double}
    struct Pose:Decodable {let matrices:[[Double]];let direction,bearing,base,frontSpin,rearSpin,braking:Double}
    struct Terrain:Decodable {let reach:Double;let bins:[[[UInt32]]]}
    struct Population:Decodable {
        struct Instance:Decodable {let ids:[Int],matrixSHA256:String}
        struct Street:Decodable {let name:String,count:Int;init(from decoder:Decoder)throws{var c=try decoder.unkeyedContainer();name=try c.decode(String.self);count=try c.decode(Int.self);guard c.isAtEnd else{throw X41VisualError.source}}}
        let trace:String,tick,warp,glowPoints:Int
        let dynamicRanges:[[Double]],distant:[Int],ordered:[[String]],street:[Street],instances:[String:Instance]
        let palmHits,pineHits:[NativePalmVisualHit]
    }
    struct Row:Decodable {let trace:String,tick,warp:Int;let dt,time:Double;let reset:Bool;let state:State,camera:Camera,pose:Pose,terrain:Terrain;let material:[[Float]],population:Population}
    private struct Wire:Decodable {let schema:Int,pin,tree,tapeSHA,advancedSHA,populationSHA:String,rows:[Row]}
    private let rows:[Row]
    private init(rows:[Row]){self.rows=rows}
    static let sourceSHA="9ad1f429c852f72326f54656d15a36fbb688560a8e6c821718ef86f571ea83e7"
    static func load(_ data:Data)throws->Self {
        guard data.count==10_385_797,CityArchiveDigest.hex(data)==sourceSHA else{throw X41VisualError.source}
        let w=try JSONDecoder().decode(Wire.self,from:data)
        guard w.schema==1,w.pin==CityTileGrid.sourceRevision,w.tree==CityTileGrid.sourceTree,w.tapeSHA=="3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957",
              w.advancedSHA=="82f6313af2dd016914bd945c1f8cef2f7cfc51c9f21c426ee068755a77bcaa67",w.populationSHA=="8e3d1b425708eac64086b29c5c1b77ff943e31083b6dfb7131d7f37452603fae",w.rows.count==1202 else{throw X41VisualError.source}
        for (i,row) in w.rows.enumerated(){
            guard row.trace==(i<601 ? "helios134":"helios135"),row.tick==i%601,row.reset==(row.tick==0),row.dt==(row.tick==0 ? 0:1.0/120),row.warp==1,
                row.population.trace==row.trace,row.population.tick==row.tick,row.population.warp==row.warp,row.camera.permitted,
                row.camera.eye.count==3,row.camera.target.count==3,row.camera.glClip.count==16,row.camera.planes.count==6,
                row.pose.matrices.count==6,row.pose.matrices.allSatisfy({$0.count==16}),row.terrain.bins.count==8,
                row.material.count==16,row.material.allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)}),row.population.dynamicRanges.allSatisfy({$0.count==7}),row.population.ordered.allSatisfy({$0.count==2}) else{throw X41VisualError.source}
        }
        return .init(rows:w.rows)
    }
    func trace(_ name:String)throws->[Row] {
        guard name=="helios134" || name=="helios135" else{throw X41VisualError.unmapped}
        return rows.filter{$0.trace==name}
    }
}

/// The immutable authentic geometry owners are shared, loaded once. They
/// cannot be replaced by caller-supplied rows or by physical tile residency.
struct X41VisualResources {
    let terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld,facades:CityHeliosFacadeSupplement,skyline:CitySkylineVisualResources,palms:CityAdvancedPalmCatalogue
    init(composedRoot:URL,obstacle:URL,proofRoot:URL,skylineRoot:URL,palm:URL,westArchive:URL)throws {
        terrain=try CityTerrainVisualResource.load(contextRoot:composedRoot.appendingPathComponent("CityTerrainVisualContextV1"),cityAssetsRoot:composedRoot.appendingPathComponent("CityPracticeAssets"))
        world=try CityAdvancedChaseWorld.load(terrain:terrain,obstacleBytes:Data(contentsOf:obstacle))
        let base=try CityBuildingsVisualPack.load(root:proofRoot.appendingPathComponent("base"))
        facades=try CityHeliosFacadeSupplement.load(base:base,supplementRoot:proofRoot.appendingPathComponent("supplement"))
        skyline=try CitySkylineVisualResources.load(root:skylineRoot)
        // Static no-hit visual comparison only. Keep the old exact West
        // catalogue contract; no hit/physics ingress from a new archive.
        let west=try CityTileArchive(data:Data(contentsOf:westArchive),scope:.qualifiedWest)
        palms=try CityAdvancedPalmCatalogue.load(data:Data(contentsOf:palm),archive:west)
    }
}

/// Qualification gaps are explicit and cannot be supplied by a caller as
/// a boolean. No source witness, successful CPU preparation or positive
/// Metal test from a different cohort can mint product-frame authority.
enum X41VisualBlocker:String,CaseIterable,Hashable {
    case expandedTypedMaterial,appearanceBinding,sharedMetalFrame,wetRaster,buildingIndices,buildingGlow,streetScope,skyrail,relics,pines,landmarks,trafficAuthority
}

@MainActor final class CityHeliosProductVisualAdmission {
    struct Receipt {
        fileprivate let owner:UUID,identity:UUID,frame:CityAdvancedChaseFrame,readout:CityStageReadout
        let terrainRows,facadeRanges,skylineRows,palmRows:Int
        let wet:Float,facadeOmitted,glowPoints:Int
        let blocked:Set<X41VisualBlocker>
        let maxCamera,maxPose:Double,maxMaterial:Float,exactMaterialWords:Int
    }
    private weak var stage:CityPracticeStage?
    private let run:CityStageRun,resources:X41VisualResources,source:[X41DynamicWitness.Row],id=UUID(),binding:CityAdvancedVehiclePoseBinding,poseRun:CityAdvancedVehiclePoseBinding.Run,camera:CityAdvancedChaseCamera,skyline:CitySkylineSelector
    private var nextTick=0,clock=0.0,current:Receipt?
    init(stage:CityPracticeStage,run:CityStageRun,trace:String,witness:X41DynamicWitness,resources:X41VisualResources)throws {
        self.stage=stage;self.run=run;self.resources=resources;source=try witness.trace(trace)
        guard stage.readout.snapshot.ticks==0,stage.readout.phase == .running else{throw X41VisualError.stale}
        binding=try stage.x41VisualBindingForHost(run:run);poseRun=try binding.begin()
        camera=CityAdvancedChaseCamera(binding:binding,world:resources.world);skyline=CitySkylineSelector(resource:resources.skyline)
    }
    func isCurrent(_ r:Receipt)throws->Bool {
        guard let stage,r.owner==id,current?.identity==r.identity,stage.x41VisualCurrentForHost(run:run,wanted:r.readout) else{return false}
        return try camera.withAccepted(r.frame){_ in true}==true
    }
    /// A positive receipt means exact sealed SOURCE/CPU structural coverage
    /// for the one current source trace row. It is not a GPU draw admission.
    func prepare()throws->Receipt {
        guard let stage else{throw X41VisualError.stale}
        let before=stage.readout
        guard stage.x41VisualCurrentForHost(run:run,wanted:before) else{throw X41VisualError.stale}
        guard source.indices.contains(nextTick),before.snapshot.ticks==nextTick else{throw X41VisualError.unmapped}
        let expected=source[nextTick],s=before.snapshot,p=s.pose,b=p.body,dt=nextTick==0 ? 0:1.0/120
        let at=try CityTileGrid.owner(b.x,b.z)
        guard before.physicsTileIDs.contains(at),CityHeliosFacadeSupplement.expandedIDs.contains(at),at==expected.state.owner,
              s.recoveryWarp==expected.warp,s.pose.time==expected.time,s.trafficHistory != nil,
              abs(b.x-expected.state.x)<2e-8,abs(b.z-expected.state.z)<2e-8,abs(b.altitude-expected.state.altitude)<2e-8 else{throw X41VisualError.scope}
        // Sample actual typed current physical pose, not expected matrices.
        guard let f=try camera.sample(displaySeconds:dt,resetView:nextTick==0,width:896,height:414,reach:305.76,poseRun:poseRun,pose:{[binding,poseRun] a,reset in try binding.sample(run:poseRun,displaySeconds:a,resetView:reset)}) else{throw X41VisualError.stale}
        guard f.pose.pose.snapshot==s,f.resetView==expected.reset,f.displaySeconds==expected.dt else{throw X41VisualError.stale}
        let result=try camera.withAccepted(f){ actual -> Receipt in
            var maxCamera=0.0,maxPose=0.0,maxMaterial=Float(0),exactWords=0
            func compare(_ a:[Double],_ b:[Double],_ what:String,_ peak:inout Double)throws {
                try requireX41(a.count==b.count,what+" length")
                for (x,y) in zip(a,b){let d=abs(x-y);peak=max(peak,d);try requireX41(x.isFinite&&y.isFinite&&d<2e-8,what+" \(expected.trace)/\(expected.tick): \(x) != \(y)")}
            }
            let view=actual.view,input=actual.terrainInput,pose=actual.pose.pose,want=expected.camera
            func flat(_ a:[SIMD4<Double>])->[Double]{a.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
            try compare([view.eye.x,view.eye.y,view.eye.z,view.target.x,view.target.y,view.target.z,actual.boom,actual.terrainHeight],want.eye+want.target+[want.boom,want.terrainHeight],"camera",&maxCamera)
            try compare(flat(view.view),want.view,"view",&maxCamera);try compare(flat(view.projection),want.glProjection,"projection",&maxCamera);try compare(flat(view.clip),want.glClip,"clip",&maxCamera)
            for (a,b) in zip(view.planes,want.planes){try compare(a,b,"frustum",&maxCamera)}
            for (model,words) in zip([pose.chassis,pose.sprung,pose.frontLeft,pose.frontRight,pose.rearLeft,pose.rearRight],expected.pose.matrices){try compare(model.columns,words,"pose matrix",&maxPose)}
            try compare([pose.direction,pose.sceneBearing,pose.verticalBase,pose.frontSpin,pose.rearSpin,pose.braking],[expected.pose.direction,expected.pose.bearing,expected.pose.base,expected.pose.frontSpin,expected.pose.rearSpin,expected.pose.braking],"pose",&maxPose)
            // Exact X37 palette math, in a disposable host-only access seam.
            // Use current genuine sprung pose, source display/physics time,
            // not the old controlled stationary lamp or expected values.
            let v=try CityHeliosControlledSourceView.x41PaletteWordsForHost(x:b.x,z:b.z),m=pose.sprung,y=0.680/2+0.690/2,z=2.230/2+2.228/2
            let lamp=SIMD4(Float(m.position.x+y*m.up.x+z*m.back.x),Float(m.position.z+y*m.up.z+z*m.back.z),Float(m.right.x),Float(m.right.z))
            let next=clock+dt,tide=p.time*0.31,wet=v[12]
            let vectors:[SIMD4<Float>]=[SIMD4(Float(view.eye.x),Float(view.eye.y),Float(view.eye.z),0),SIMD4(v[0],v[1],v[2],0),SIMD4(v[3],v[4],v[5],0),SIMD4(v[6],v[7],v[8],0),.zero,SIMD4(v[9],v[10],v[11],0),lamp,SIMD4(Float(0.520/2+0.760/2),10.6,0,0),.zero,SIMD4(Float(pose.braking),0,0,0),.zero,.zero,SIMD4(Float(next),Float(tide),wet,v[13]),SIMD4(305.76,660.04,v[14],0),SIMD4(0,0,0,38),.zero]
            for (i,q) in vectors.enumerated(){for j in 0..<4{let x=q[j],w=expected.material[i][j],d=abs(x-w);if x.bitPattern==w.bitPattern{exactWords+=1};maxMaterial=max(maxMaterial,d);try requireX41(x.isFinite&&w.isFinite&&d<=max(2e-6,w.ulp*2),"material \(expected.trace)/\(expected.tick) \(i)/\(j) \(x) != \(w)")}}
            // Old typed material gate is deliberately exercised, not bypassed
            // to gain a product-ready material token at a new center.
            var blockers:Set<X41VisualBlocker>=[.appearanceBinding,.sharedMetalFrame,.trafficAuthority]
            do{_=try CityStockTerrainUniforms.clearHeliosFourTileChase(vectors.map{[$0.x,$0.y,$0.z,$0.w]},sourceX:b.x,sourceZ:b.z)}catch CityStockTerrainError.unsupported{blockers.insert(.expandedTypedMaterial)}
            if wet>CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged {blockers.insert(.wetRaster)}
            guard wet<=CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged else{throw X41VisualError.unsupportedMaterial}
            // Real authenticated original candidate buffers/LOD selection.
            let bins=try resources.terrain.selection.select(input)
            try requireX41(bins.map{$0.rows.map{[UInt32($0.patch),UInt32($0.owner),$0.worldXWord,$0.worldZWord]}}==expected.terrain.bins,"terrain exact ordered LOD/origins")
            let facades=try CityHeliosFacadeHostPlan(pack:resources.facades,input:input,clip:view.clip)
            let facadeRows=facades.rows.map{[Double($0.mesh.id),Double($0.start),Double($0.count),Double($0.omitted),$0.inner ? 1:0,$0.offsetX,$0.offsetZ]}
            try requireX41(facadeRows==expected.population.dynamicRanges,"facade exact original ordered ranges")
            let omitted=facades.rows.reduce(0){$0+$1.omitted}
            if omitted>0{blockers.insert(.buildingIndices)}
            let skylineRows=try skyline.select(.init(eye:view.eye,planes:view.planes,reach:305.76,horizon:660.04))
            try requireX41(skylineRows.map(\.serial)==expected.population.distant,"skyline exact original ordered IDs")
            // This old West catalogue may verify static Palm context, not
            // expanded hit ownership. Reject any active new source event.
            guard s.streetHistory.active.isEmpty,expected.population.palmHits.isEmpty,expected.population.pineHits.isEmpty else{throw X41VisualError.coverage("unmapped dynamic tree history")}
            let hits=try resources.palms.palmEvents(s.streetHistory,time:p.time),palm=try resources.palms.project(input,time:p.time,hits:hits),wantPalm=expected.population.instances["tree.palm"]
            try requireX41(palm.batch.siteIDs==(wantPalm?.ids ?? []),"exact original Palm IDs")
            if let wantPalm{var bytes=Data();for model in palm.batch.models{for word in model.elements{var n=word.bitPattern.littleEndian;withUnsafeBytes(of:&n){bytes.append(contentsOf:$0)}}};try requireX41(CityArchiveDigest.hex(bytes)==wantPalm.matrixSHA256,"exact original Palm matrices")}
            let pop=expected.population,layers=Set(pop.ordered.map{$0[0]})
            if pop.glowPoints>0{blockers.insert(.buildingGlow)}
            if !pop.street.isEmpty{blockers.insert(.streetScope)}
            if layers.contains("tree.pine"){blockers.insert(.pines)}
            if layers.contains("landmark.skyrail"){blockers.insert(.skyrail)}
            if layers.contains("landmark.relics"){blockers.insert(.relics)}
            if layers.contains(where:{$0.hasPrefix("keep.")||$0.hasPrefix("marker.")||$0=="landmark.ferries"}){blockers.insert(.landmarks)}
            return .init(owner:id,identity:UUID(),frame:actual,readout:before,terrainRows:bins.reduce(0){$0+$1.rows.count},facadeRanges:facades.rows.count,skylineRows:skylineRows.count,palmRows:palm.batch.count,wet:wet,facadeOmitted:omitted,glowPoints:pop.glowPoints,blocked:blockers,maxCamera:maxCamera,maxPose:maxPose,maxMaterial:maxMaterial,exactMaterialWords:exactWords)
        }
        guard let r=result,stage.x41VisualCurrentForHost(run:run,wanted:before) else{throw X41VisualError.stale}
        clock+=dt;nextTick+=1;current=r;return r
    }
    func requireProductFrame(_ r:Receipt)throws {
        guard try isCurrent(r) else{throw X41VisualError.stale}
        // No expanded product frame can yet have all real source owners and
        // Metal/appearance custody. Do not invent a successful live receipt.
        guard r.blocked.isEmpty else{throw X41VisualError.productBlocked}
        throw X41VisualError.productBlocked
    }
}
