#if HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
import Foundation

/// Bind original stock Palm source selection to actual accepted Stage
/// snapshot, original GL frustum and same material; no raw caller clock,
/// positions, view-dependent LOD or street response injection in this seam.
struct CityAdvancedPalmPacket {
    let selection:CityAdvancedPalmCatalogue.Selection
    let metalClip:[SIMD4<Float>]
    let material:NativePalmMaterialParameters
    let width,height:Int
    private init(selection:CityAdvancedPalmCatalogue.Selection,metalClip:[SIMD4<Float>],material:NativePalmMaterialParameters,width:Int,height:Int){
        self.selection=selection;self.metalClip=metalClip;self.material=material;self.width=width;self.height=height
    }
    static func prepareAsterion(_ p:CityAsterionScenePacket)throws->Self {
        guard let selection=p.source.population?.palms else{throw CityAdvancedPalmError.invalidSource}
        let v=p.input,m=p.material.vectors,c=p.source.camera.view.glClip
        let clip=c.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}
        let parameters=try NativePalmMaterialParameters(eye:SIMD3(m[0].x,m[0].y,m[0].z),reach:m[13].x,
            hazeDisplay:SIMD3(m[2].x,m[2].y,m[2].z),framebufferHeight:v.height,submerged:m[12].z,abyss:m[12].w,stormDensity:m[10].z)
        return .init(selection:selection,metalClip:clip,material:parameters,width:v.width,height:v.height)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Exact current source-only qualification; no old visual gate changed.
    @MainActor static func prepareObserved91ReefSource(_ f:CityAsterionSourceFrame,archive:CityTileArchive,catalogue:CityAdvancedPalmCatalogue)throws->Self {
        let c=f.camera,t=c.terrainInput,s=f.sourceReadout.snapshot,b=s.pose.body
        let m=try CityStockTerrainUniforms.observed91ReefSourceCandidate(f).vectors
        guard f.matchesObserved91ReefArchive(archive),catalogue.matchesPhysicalArchive(archive),!f.productionAvailable,
              f.population==nil,s==c.pose.pose.snapshot,t.tick==s.ticks,t.x==b.x,t.z==b.z,t.reach==CityAdvancedPalmCatalogue.ecoReach,
              m.count==16,m[12].w>0,t.eye==[c.view.eye.x,c.view.eye.y,c.view.eye.z],m[0]==SIMD4(Float(c.view.eye.x),Float(c.view.eye.y),Float(c.view.eye.z),0)
        else{throw CityAdvancedPalmError.invalidSource}
        _=try CityTerrainContextClip.pack(c.view.glClip,planes:t.planes)
        let selection=try catalogue.project(t,time:s.pose.time,hits:catalogue.palmEvents(s.streetHistory,time:s.pose.time))
        let clip=c.view.glClip.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}
        let parameters=try NativePalmMaterialParameters(eye:SIMD3(m[0].x,m[0].y,m[0].z),reach:m[13].x,
            hazeDisplay:SIMD3(m[2].x,m[2].y,m[2].z),framebufferHeight:t.height,submerged:m[12].z,abyss:m[12].w,stormDensity:m[10].z)
        return .init(selection:selection,metalClip:clip,material:parameters,width:t.width,height:t.height)
    }
    #endif
    @MainActor static func prepare(catalogue:CityAdvancedPalmCatalogue,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool)throws->Self {
        guard current() else{throw CityAdvancedPalmError.stale}
        let f=accepted.frame,s=f.snapshot,v=f.terrain.input,p=s.pose.body,m=accepted.material.vectors
        guard f.eco,f.reduced,f.quiet,f.stamp.snapshot==s,s.trafficHistory != nil,s.recoveryWarp != nil,
              v.tick==s.ticks,v.x==p.x,v.z==p.z,f.street.tick==s.ticks,f.street.time==s.pose.time,
              f.street.states.count==140,f.street.tileIDs.allSatisfy(CityTileGrid.qualifiedWestIDs.contains),
              f.street.tileIDs.contains(try CityTileGrid.owner(p.x,p.z)),
              CityTileGrid.scopeIDs.contains(try CityTileGrid.owner(p.x,p.z)),
              v.reach==CityAdvancedPalmCatalogue.ecoReach,(128...4096).contains(v.width),(128...4096).contains(v.height),
              m.count==16,v.eye.count==3,m[0].x==Float(v.eye[0]),m[0].y==Float(v.eye[1]),m[0].z==Float(v.eye[2]),
              m[13].x==Float(v.reach),m[10] == .zero,m[11] == .zero,m[12].w==0,
              (0...CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged).contains(m[12].z),m[13].w==0,m[14].x==0 else{throw CityAdvancedPalmError.invalidSource}
        // Existing exact same-camera source verifier ensures centered GL
        // projection, rigid view, actual eye and independent material/reach.
        _=try CityStreetDrawUniforms(glClipColumns:accepted.glClipColumns,glViewColumns:accepted.glViewColumns,glProjectionColumns:accepted.glProjectionColumns,
             material:accepted.material,width:v.width,height:v.height,eye:.init(x:v.eye[0],y:v.eye[1],z:v.eye[2]),eco:true,sourceReach:v.reach)
        _=try CityTerrainContextClip.pack(accepted.glClipColumns,planes:v.planes)
        // The shared original Palm shader expects Metal 0...w depth; convert
        // the original GL clip once in Double before packing, not the planes.
        let clip=accepted.glClipColumns.map{SIMD4(Float($0.x),Float($0.y),Float(($0.z+$0.w)*0.5),Float($0.w))}
        let hits=try catalogue.palmEvents(s.streetHistory,time:s.pose.time),selection=try catalogue.project(v,time:s.pose.time,hits:hits)
        let parameters=try NativePalmMaterialParameters(eye:SIMD3(m[0].x,m[0].y,m[0].z),reach:m[13].x,
            hazeDisplay:SIMD3(m[2].x,m[2].y,m[2].z),framebufferHeight:v.height,submerged:m[12].z,abyss:m[12].w,stormDensity:m[10].z)
        guard current() else{throw CityAdvancedPalmError.stale}
        return .init(selection:selection,metalClip:clip,material:parameters,width:v.width,height:v.height)
    }
}
#endif
