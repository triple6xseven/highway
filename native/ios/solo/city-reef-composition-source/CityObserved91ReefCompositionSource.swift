#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE && HIGHWAY_CITY_REEF_BOUNDARY_SOURCE_QUALIFICATION
import Foundation

#if HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION
typealias CityReefWraithCompositionPart=CityReefWraithDrawPlan
#else
/// No actual source wraith proof is wired without the exact independent flag.
struct CityReefWraithCompositionPart {private init(){}}
#endif

/// Source-only combined CPU value. Does not conform to any drawable/encoder
/// API. Nil core reef packets mean the existing dry policy is left intact,
/// not that arbitrary source palms/parked/sky have no draw.
struct CityObserved91ReefCompositionSource {
    let sourceID,cameraID:UUID
    let tick,owner,width,height:Int
    let material:CityStockTerrainUniforms
    let terrain:CityTerrainContextDrawPlan
    let sky:CityAdvancedSkyPacket?
    let palms:CityAdvancedPalmPacket?
    let parked:CityParkedReefSourcePacket?
    let pressureWall:CityReefBoundaryDrawPlan
    let whale:CityReefWhaleDrawPlan
    let wraith:CityReefWraithCompositionPart?
    let plan:CityReefSourceOrderPlan
    var productionAvailable:Bool{false}
    fileprivate init(sourceID:UUID,cameraID:UUID,tick:Int,owner:Int,width:Int,height:Int,
                     material:CityStockTerrainUniforms,terrain:CityTerrainContextDrawPlan,
                     sky:CityAdvancedSkyPacket?,palms:CityAdvancedPalmPacket?,parked:CityParkedReefSourcePacket?,
                     pressureWall:CityReefBoundaryDrawPlan,whale:CityReefWhaleDrawPlan,wraith:CityReefWraithCompositionPart?,plan:CityReefSourceOrderPlan){
        self.sourceID=sourceID;self.cameraID=cameraID;self.tick=tick;self.owner=owner;self.width=width;self.height=height
        self.material=material;self.terrain=terrain;self.sky=sky;self.palms=palms;self.parked=parked
        self.pressureWall=pressureWall;self.whale=whale;self.wraith=wraith;self.plan=plan
    }
}

/// One existing source texture asset and immutable visual resource owner.
/// The public source entry asks the genuine private Stage to validate
/// current frame before/after; a stale frame/foreign archive cannot be
/// treated as a reusable grant. Nothing here owns Metal or a draw pass.
@MainActor final class CityObserved91ReefCompositionOwner {
    private let mesh:CityTerrainVisualResource,registry:CityTrafficRegistry,parkedArchive:CityParkedTrafficArchive
    private let palmBytes:Data,tide:CityReefSourceOrderPlan.TideSeal
    private struct PalmBinding {
        let archiveOwner:ObjectIdentifier
        let catalogue:CityAdvancedPalmCatalogue
    }
    private var palms: PalmBinding?
    init(mesh:CityTerrainVisualResource,registry:CityTrafficRegistry,parkedArchive:CityParkedTrafficArchive,palmBytes:Data)throws{
        self.mesh=mesh;self.registry=registry;self.parkedArchive=parkedArchive;self.palmBytes=palmBytes
        let exact=mesh.textures.filter{$0.id==CityReefSourceOrderPlan.TideSeal.id}
        guard exact.count==1,let resource=exact.first else{throw CityReefSourceOrderPlan.Failure.texture}
        // Hash authenticated source bytes once in this immutable owner,
        // never per frame, never generate additional texture/mips.
        tide=try .verify(id:resource.id,digest:CityArchiveDigest.hex(resource.bytes),width:resource.width,height:resource.height,
            byteCount:resource.bytes.count,format:resource.format,wrap:resource.wrap,mag:resource.mag,min:resource.min,mipmaps:resource.mipmaps)
    }
    func prepare(session:CityHeliosProductSession,requested:CityAsterionSourceFrame)throws->CityObserved91ReefCompositionSource? {
        // Genuine current wrapper and exact archive owner from already
        // qualified source-only Stage. No caller-supplied "current" closure.
        let result=try session.withObserved91ReefArchive(requested){current,archive -> (CityObserved91ReefCompositionSource,PalmBinding) in
            guard current.observed91ReefSourceQualified,current.matchesObserved91ReefArchive(archive),!current.productionAvailable,current.population==nil
            else{throw CityReefSourceOrderPlan.Failure.source}
            let binding:PalmBinding
            if let existing=palms {
                guard existing.archiveOwner==ObjectIdentifier(archive),existing.catalogue.matchesPhysicalArchive(archive)
                else{throw CityReefSourceOrderPlan.Failure.source}
                binding=existing
            }else{
                binding = .init(archiveOwner:ObjectIdentifier(archive),catalogue:try CityAdvancedPalmCatalogue.load(data:palmBytes,archive:archive))
            }
            return (try assemble(current,archive:archive,binding:binding),binding)
        }
        guard let (packet,binding)=result else{return nil}
        // Retain only immutable source resource binding, not reusable
        // frame authority; each next prepare must enter the actual wrapper.
        palms=binding
        return packet
    }
    private func assemble(_ f:CityAsterionSourceFrame,archive:CityTileArchive,binding:PalmBinding)throws->CityObserved91ReefCompositionSource {
        let r=f.sourceReadout,s=r.snapshot,c=f.camera,i=c.terrainInput,v=c.view,p=f.palette.words
        let material=try CityStockTerrainUniforms.observed91ReefSourceCandidate(f),m=material.vectors
        guard f.matchesObserved91ReefArchive(archive),s==c.pose.pose.snapshot,r.phase == .running,
              i.tick==s.ticks,i.x==s.pose.body.x,i.z==s.pose.body.z,i.width==c.width,i.height==c.height,i.reach==305.76,
              v.planes==i.planes,i.eye==[v.eye.x,v.eye.y,v.eye.z],
              m.count==16,p.count==16,m==f.materialWords,
              m[0]==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0),
              m[12].y==Float(s.pose.time*0.31),m[12].w==p[13],m[12].z==p[12],
              let rawDepth=f.palette.masks.last,Float(rawDepth).bitPattern==p[13].bitPattern,
              binding.archiveOwner==ObjectIdentifier(archive),binding.catalogue.matchesPhysicalArchive(archive)
        else{throw CityReefSourceOrderPlan.Failure.source}
        let clip=try CityTerrainContextClip.pack(v.glClip,planes:i.planes)
        let terrain=try CityTerrainContextDrawPlan(f.terrain,mesh:mesh)
        let pressure=try CityReefBoundaryDrawPlan.prepare(f)
        let whale=try CityReefWhaleDrawPlan.prepare(f)
        guard pressure.sourceID==f.sourceID,pressure.cameraID==c.id,pressure.tick==f.tick,pressure.owner==f.palette.owner,
              pressure.width==i.width,pressure.height==i.height,pressure.sourceAbyss==p[13],
              pressure.drawCalls==(pressure.placement.visible ? 1:0),
              whale.sourceID==f.sourceID,whale.cameraID==c.id,whale.tick==f.tick,whale.owner==f.palette.owner,
              whale.width==i.width,whale.height==i.height,whale.source.shoalVisible==(rawDepth>0.002),
              (whale.uniform != nil)==(whale.source.instances>0)
        else{throw CityReefSourceOrderPlan.Failure.source}
        if let wall=pressure.uniform {
            guard wall.wordsForHost.prefix(4).elementsEqual(clip),
                  wall.eyeTide==SIMD4(m[0].x,m[0].y,m[0].z,m[12].y)
            else{throw CityReefSourceOrderPlan.Failure.source}
        }
        let sky:CityAdvancedSkyPacket?,palm:CityAdvancedPalmPacket?,parked:CityParkedReefSourcePacket?
        if p[13]>0 {
            let k=try CityAdvancedSkyPacket.prepareObserved91ReefSource(f)
            let a=try CityAdvancedPalmPacket.prepareObserved91ReefSource(f,archive:archive,catalogue:binding.catalogue)
            let b=try CityParkedReefSourcePacket.prepare(f,registry:registry,archive:parkedArchive)
            guard k.width==i.width,k.height==i.height,k.fragmentUniforms.count==8,k.fragmentUniforms[4]==m[12],
                  a.width==i.width,a.height==i.height,a.material.weather==SIMD4(m[12].z,m[12].w,0,0),
                  a.metalClip==v.metalClip,b.sourceID==f.sourceID,b.width==i.width,b.height==i.height,
                  b.uniforms.vectors.prefix(4).elementsEqual(clip),b.uniforms.vectors[9]==SIMD4(m[12].y,m[12].z,m[12].w,0)
            else{throw CityReefSourceOrderPlan.Failure.source}
            sky=k;palm=a;parked=b
        }else{sky=nil;palm=nil;parked=nil}
        let wraith:CityReefWraithCompositionPart?,wraithFacts:CityReefSourceOrderPlan.WraithFacts?
        #if HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION
        let w=try CityReefWraithDrawPlan.prepare(f)
        guard w.sourceID==f.sourceID,w.cameraID==c.id,w.tick==f.tick,w.owner==f.palette.owner,w.width==i.width,w.height==i.height,
              w.selection.depth==rawDepth,w.selection.tideTime==s.pose.time*0.31,w.selection.visible==(rawDepth>0.002),
              (w.uniform != nil)==w.selection.visible,w.selection.dustCount==(w.selection.visible ? 87:0)
        else{throw CityReefSourceOrderPlan.Failure.source}
        wraith=w;wraithFacts = .init(near:w.selection.near.count,far:w.selection.far.count,dust:w.selection.dustCount)
        #else
        wraith=nil;wraithFacts=nil
        #endif
        let facts=CityReefSourceOrderPlan.Facts(rawDepth:rawDepth,shaderDepth:p[13],wet:p[12],width:i.width,height:i.height,
            terrainOrigins:terrain.batches.reduce(0){$0+$1.origins.count},actualWallDistance:pressure.placement.signedDistance,
            actualWallVisible:pressure.placement.visible,actualWallDraws:pressure.drawCalls,
            skyPacket:sky.map{_ in true},palmInstances:palm?.selection.batch.count,
            parkedInstances:parked.map{$0.selection.batches.reduce(0){$0+$1.ids.count}},whaleInstances:whale.source.instances,
            eco:true,reduced:true,tide:tide,wraith:wraithFacts)
        let plan=try CityReefSourceOrderPlan.make(facts)
        guard !plan.canEncode,!plan.canPresent,!plan.productAvailable,plan.requiresOneExistingSharedPass
        else{throw CityReefSourceOrderPlan.Failure.source}
        return .init(sourceID:f.sourceID,cameraID:c.id,tick:f.tick,owner:f.palette.owner,width:i.width,height:i.height,
            material:material,terrain:terrain,sky:sky,palms:palm,parked:parked,pressureWall:pressure,whale:whale,wraith:wraith,plan:plan)
    }
}
#endif
