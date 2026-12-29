import Foundation

/// Exact X30 original perspective source rows, adapted without pulling an
/// executable @main from the separate Mac SDK/GPU test. Does not authorize
/// native presentation; the actual logical owner and coordinator do that.
struct CityX31PerspectiveFixture:Decodable {
    struct State:Decodable {let ticks,warp,owner,destroyed:Int,time,x,z:Double}
    struct Traffic:Decodable {let id:Int,truck:Bool,words:[UInt32]?}
    struct Street:Decodable {let id:Int,batch:String,matrix,palette,event:[UInt32]}
    let pin,tree,corpusSHA256:String,start:CitySessionStart,state:State
    let eye:[Double],planes:[[Double]],clip,view,projection:[Double]
    let width,height:Int,reach:Double,eco,reduced,quiet:Bool
    let bins:[[[UInt32]]],streetRows:[Street],trafficRows:[Traffic]
    static func load(_ bytes:Data)throws->Self {
        guard bytes.count==38_654,CityArchiveDigest.hex(bytes)==CityX31ProofPolicy.sourceSHA256
        else{throw CityX31ProofFault.invalidFixture}
        let s=try JSONDecoder().decode(Self.self,from:bytes)
        guard s.pin==CityTileGrid.sourceRevision,s.tree==CityTileGrid.sourceTree,
              s.corpusSHA256=="6e003d43ce970f87fef0b0a42cef0b5c6d0131a0b18298bfbed2d6a4ee9dec33",
              s.start == .orbital,s.width==CityX31ProofPolicy.width,s.height==CityX31ProofPolicy.height,
              s.state.ticks==0,s.state.x==0,s.state.z==127,
              s.eye==[0,140,127],s.reach==400,s.eco==false,s.reduced==true,s.quiet==false,
              s.planes.count==6,s.planes.allSatisfy({$0.count==4 && $0.allSatisfy(\.isFinite)}),
              [s.clip,s.view,s.projection].allSatisfy({$0.count==16 && $0.allSatisfy(\.isFinite)}),
              s.bins.count==8,s.bins.flatMap({$0}).count==32,s.streetRows.count==132,s.trafficRows.count==49
        else{throw CityX31ProofFault.invalidFixture}
        return s
    }
    func columns(_ words:[Double])throws->[SIMD4<Double>] {
        guard words.count==16,words.allSatisfy(\.isFinite) else{throw CityX31ProofFault.invalidFixture}
        return stride(from:0,to:16,by:4).map{.init(words[$0],words[$0+1],words[$0+2],words[$0+3])}
    }
    func input(_ snapshot:CitySessionSnapshot)throws->CityTerrainVisualInput {
        let p=snapshot.pose
        guard snapshot.ticks==state.ticks,snapshot.recoveryWarp==state.warp,p.time==state.time,
              snapshot.trafficHistory?.destroyed==state.destroyed,p.body.x==state.x,p.body.z==state.z,
              try CityTileGrid.owner(p.body.x,p.body.z)==state.owner
        else{throw CityX31ProofFault.sourceMismatch}
        return .init(x:p.body.x,z:p.body.z,eye:eye,planes:planes,reach:reach,width:width,height:height,tick:state.ticks)
    }
    func material()throws->CityStockTerrainUniforms {
        // Exact fixed clear-material ABI probe already used in X30, not
        // source full-scene lighting or a live Chase camera.
        var lanes=[[Float]](repeating:[0,0,0,0],count:16)
        lanes[0]=[Float(eye[0]),Float(eye[1]),Float(eye[2]),0]
        lanes[1]=[0.07,0.1,0.17,0];lanes[2]=[0.3,0.2,0.43,0]
        lanes[3]=[0.8,0.3,0.9,0];lanes[5]=[0.4,0.29,0.55,0];lanes[13]=[Float(reach),900,0.45,0]
        return try CityStockTerrainUniforms(lanes)
    }
}

/// Opaque test-look observer only. The real original physical/visual owners
/// enforce this token's currentness. No player appearance renderer is present,
/// and this does not stand in for Ashley resources or live appearance assets.
@MainActor final class CityX31ProofLook {
    private(set) var current=UUID()
    func capture()->UUID? {current}
    func accepts(_ value:UUID)->Bool {value==current}
    func change() {current=UUID()}
}

@MainActor struct CityX31PerspectiveProof {
    typealias Owner=CityLogicalFrameAdmission<UUID>
    let fixture:CityX31PerspectiveFixture
    let clip,view,projection:[SIMD4<Double>]
    let material:CityStockTerrainUniforms
    init(bytes:Data)throws {
        fixture=try .load(bytes)
        clip=try fixture.columns(fixture.clip)
        view=try fixture.columns(fixture.view)
        projection=try fixture.columns(fixture.projection)
        material=try fixture.material()
    }
    func frame(from source:Owner,run:Owner.Run,input:CityTerrainVisualInput)throws->Owner.Frame {
        guard let camera=source.camera(run:run),
              let frame=try source.resolve(camera,input:input,eco:fixture.eco,reduced:fixture.reduced,quiet:fixture.quiet),
              source.current(frame) else{throw CityX31ProofFault.sourceMismatch}
        return frame
    }
    func verify(_ current:Owner.Frame,owner source:Owner,resources:CityComposedVisualResources)throws->CityX30SharedPassCounts {
        guard source.current(current) else{throw CityX31ProofFault.sourceMismatch}
        let bins=try current.terrain.bins.map { bin in
            try bin.rows.map { row -> [UInt32] in
                guard let patch=UInt32(exactly:row.patch),let owner=UInt32(exactly:row.owner)
                else{throw CityX31ProofFault.sourceMismatch}
                return [patch,owner,row.worldXWord,row.worldZWord]
            }
        }
        guard bins==fixture.bins,current.traffic.rows.map(\.id)==fixture.trafficRows.map(\.id),
              current.traffic.sedanIDs.count==5,current.traffic.truckIDs.count==2
        else{throw CityX31ProofFault.sourceMismatch}
        for (row,witness) in zip(current.traffic.rows,fixture.trafficRows) {
            guard row.truck==witness.truck,row.words==witness.words else{throw CityX31ProofFault.sourceMismatch}
        }
        let states=current.street.states
        // Membership check precedes dictionary construction (no trapping
        // on a duplicate from the actual source).
        guard states.count==140,Set(states.map(\.key.id)).count==140 else{throw CityX31ProofFault.sourceMismatch}
        let props=Dictionary(uniqueKeysWithValues:states.map{($0.key.id,$0)})
        for witness in fixture.streetRows {
            guard let row=props[witness.id]?.row,row.batch==witness.batch,row.matrix.words.map(\.bitPattern)==witness.matrix,
                  [row.palette.x,row.palette.y,row.palette.z].map(\.bitPattern)==witness.palette,
                  [row.event.x,row.event.y,row.event.z,row.event.w].map(\.bitPattern)==witness.event
            else{throw CityX31ProofFault.sourceMismatch}
        }
        let uniforms=try CityStreetDrawUniforms(glClipColumns:clip,glViewColumns:view,glProjectionColumns:projection,
            material:material,width:fixture.width,height:fixture.height,
            eye:.init(x:fixture.eye[0],y:fixture.eye[1],z:fixture.eye[2]),eco:fixture.eco,sourceReach:fixture.reach)
        guard let street=try source.withAcceptedStreet(current,{try CityStreetDrawPlan(mesh:resources.street,
                  catalogue:resources.streetCatalogue,states:$0.states,uniforms:uniforms)})
        else{throw CityX31ProofFault.sourceMismatch}
        let expected=Dictionary(grouping:fixture.streetRows,by:{$0.batch}).mapValues{$0.map(\.id)}
        guard Set(street.batches.map(\.model.kind)).count==street.batches.count else{throw CityX31ProofFault.sourceMismatch}
        let actual=Dictionary(uniqueKeysWithValues:street.batches.map{($0.model.kind,$0.keys.map(\.id))})
        guard actual==expected,street.glowKeys.count==40 else{throw CityX31ProofFault.sourceMismatch}
        guard let traffic=try source.withAcceptedTraffic(current,{authority,run,row in
            try CityTrafficComposedPlan(authority:authority,run:run,query:row.query,frame:row,glClipColumns:clip,
                material:material,width:fixture.width,height:fixture.height,archive:resources.traffic)
        }),traffic.isCurrent() else{throw CityX31ProofFault.sourceMismatch}
        _=try CityTerrainContextClip.pack(clip,planes:fixture.planes)
        let counts=CityX30SharedPassCounts(terrain:bins.filter{ !$0.isEmpty }.count,
            movingTraffic:2,streetOpaque:expected.values.reduce(0){$0+($1.count+41)/42},streetGlow:1)
        try CityX31ProofPolicy.requireDrawCounts(Self.countsArray(counts))
        return counts
    }
    static func countsArray(_ counts:CityX30SharedPassCounts)->[Int] {
        [counts.terrain,counts.movingTraffic,counts.streetOpaque,counts.streetGlow]
    }
}
