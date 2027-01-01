#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Foundation

/// Read-only source check. This depends on the independent exact current
/// withObserved91ReefSource wrapper and actual authenticated registry/mesh
/// archive; no old constructor change or full City drawable permission.
struct CityParkedReefSourcePacket {
    let sourceID:UUID
    let selection:CityParkedTrafficSelection
    let uniforms:CityParkedReefUniformWords
    let width,height:Int
    private init(sourceID:UUID,selection:CityParkedTrafficSelection,uniforms:CityParkedReefUniformWords,width:Int,height:Int) {
        self.sourceID=sourceID;self.selection=selection;self.uniforms=uniforms;self.width=width;self.height=height
    }
    @MainActor static func prepare(_ f:CityAsterionSourceFrame,registry:CityTrafficRegistry,archive:CityParkedTrafficArchive)throws->Self{
        let s=f.sourceReadout.snapshot,c=f.camera,i=c.terrainInput,p=s.pose.body
        let mat=try CityStockTerrainUniforms.observed91ReefSourceCandidate(f).vectors
        // Both immutable resource constructors independently pin exact
        // source digest, and archive's sealed rows correspond to registry.
        guard f.observed91ReefSourceQualified,!f.productionAvailable,
              f.population==nil,mat.count==16,mat[12].w>0,
              s==c.pose.pose.snapshot,i.tick==s.ticks,i.x==p.x,i.z==p.z,i.reach==305.76,
              i.eye==[c.view.eye.x,c.view.eye.y,c.view.eye.z],i.planes.count==6,
              mat[0]==SIMD4(Float(c.view.eye.x),Float(c.view.eye.y),Float(c.view.eye.z),0),
              mat[12].x==Float(s.pose.time),mat[12].y==Float(s.pose.time*0.31),
              let h=s.trafficHistory,h.clock==s.pose.time,h.parkedUntil.count==63,
              i.planes.allSatisfy({$0.count==4}) else{throw CityParkedTrafficError.source}
        let query=CityTrafficVisualQuery(reach:i.reach,eco:true,quiet:true,planes:i.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
        let selection=try CityParkedTrafficSelection.select(registry:registry,archive:archive,x:p.x,z:p.z,clock:h.clock,parkedUntil:h.parkedUntil,query:query)
        let clip=try CityTerrainContextClip.pack(c.view.glClip,planes:i.planes)
        let uniforms=try CityParkedReefUniformWords.pack(clip:clip,material:mat,width:i.width,height:i.height)
        return .init(sourceID:f.sourceID,selection:selection,uniforms:uniforms,width:i.width,height:i.height)
    }
}
#endif
