#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
import Foundation

/// Source-only original whale draw, no product/drawable admission. The current
/// privately minted Stage wrapper must own this frame throughout preparation.
/// A future compositor must additionally prove ordering and current ownership.
struct CityReefWhaleUniform {
    let v0,v1,v2,v3,p0,p1,p2,p3,clockDepth:SIMD4<Float>
    static let byteCount=144
}
struct CityReefWhaleDrawPlan {
    let sourceID,cameraID:UUID
    let tick,owner,width,height:Int
    let source:CityReefWhaleSourceFrame
    let uniform:CityReefWhaleUniform?
    static let renderOrder = -5
    private init(sourceID:UUID,cameraID:UUID,tick:Int,owner:Int,width:Int,height:Int,
                 source:CityReefWhaleSourceFrame,uniform:CityReefWhaleUniform?){
        self.sourceID=sourceID;self.cameraID=cameraID;self.tick=tick;self.owner=owner
        self.width=width;self.height=height;self.source=source;self.uniform=uniform
    }
    @MainActor static func prepare(_ f:CityAsterionSourceFrame)throws->Self{
        let r=f.sourceReadout,s=r.snapshot,b=s.pose.body,c=f.camera,v=c.view,i=c.terrainInput,m=f.materialWords,p=f.palette.words
        guard f.observed91ReefSourceQualified,!f.productionAvailable,f.population==nil,
              r.phase == .running,s==c.pose.pose.snapshot,i.tick==s.ticks,i.x==b.x,i.z==b.z,
              i.width==c.width,i.height==c.height,i.reach==305.76,
              v.view.count==4,v.glProjection.count==4,v.glClip.count==4,
              v.planes==i.planes,i.eye==[v.eye.x,v.eye.y,v.eye.z],
              m.count==16,p.count==16,m[0]==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0),
              m[12].y==Float(s.pose.time*0.31),m[12].z==p[12],m[12].w==p[13],
              (0...1).contains(p[13]),p[12]>=p[13],r.physicsTileIDs.contains(f.palette.owner),
              f.palette.owner==(try CityTileGrid.owner(b.x,b.z))
        else{throw CityReefWhaleSourceError.invalidInput}
        guard let rawDepth=f.palette.masks.last,(0...1).contains(rawDepth),Float(rawDepth)==p[13] else{throw CityReefWhaleSourceError.invalidInput}
        let source=try CityReefWhaleSource.sample(x:b.x,z:b.z,tideTime:s.pose.time*0.31,depth:rawDepth)
        guard source.instances<=6,source.words.count==source.instances*16 else{throw CityReefWhaleSourceError.invalidInput}
        var uniform:CityReefWhaleUniform?
        if source.instances>0 {
            let g=source.groupTranslation
            guard source.shoalVisible,g.count==3,g[1]==0,
                  MemoryLayout<CityReefWhaleUniform>.stride==CityReefWhaleUniform.byteCount,
                  MemoryLayout<CityReefWhaleUniform>.size==CityReefWhaleUniform.byteCount
            else{throw CityReefWhaleSourceError.invalidInput}
            // Model-view multiplication in Double, then original Float32 uniform.
            let view=v.view,projection=v.glProjection
            let t=view[0]*g[0]+view[1]*g[1]+view[2]*g[2]+view[3]
            func packed(_ a:SIMD4<Double>)->SIMD4<Float>{SIMD4(Float(a.x),Float(a.y),Float(a.z),Float(a.w))}
            func metal(_ a:SIMD4<Double>)->SIMD4<Float>{packed(SIMD4(a.x,a.y,(a.z+a.w)*0.5,a.w))}
            uniform = .init(v0:packed(view[0]),v1:packed(view[1]),v2:packed(view[2]),v3:packed(t),
                            p0:metal(projection[0]),p1:metal(projection[1]),p2:metal(projection[2]),p3:metal(projection[3]),
                            clockDepth:SIMD4(m[12].y,Float(rawDepth*0.88),0,0))
        }
        return .init(sourceID:f.sourceID,cameraID:c.id,tick:f.tick,owner:f.palette.owner,width:i.width,height:i.height,
                     source:source,uniform:uniform)
    }
}
#endif
