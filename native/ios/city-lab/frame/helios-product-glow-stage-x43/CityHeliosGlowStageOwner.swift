#if HIGHWAY_X43_GLOW_STAGE_HOST_ONLY
import Foundation
#if canImport(Metal)
import Metal
#endif

enum X43GlowStageFailure:Error,Equatable {case stale,foreign,duplicate,scope,order,partial,drawCount,nested,retired}
enum X43GlowLayer:String,CaseIterable,Hashable {
    case street = "street.glow", building = "building.glow", optics = "player.optics"
}

/// Original Three's full geometry boundingSphere centers, NOT selected point
/// ranges, nearest wrapped image, or player position. Street and optics must
/// remain in the already qualified no-hit original-stock X41 cohort.
private struct X43GlowSourceOrder {
    let buildingCenter:SIMD3<Double>
    init(pack:CityBuildingGlowPack)throws{
        var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating: -.infinity)
        for id in 0..<CityBuildingGlowPack.count{
            let p=try pack.point(at:id),q=SIMD3(Double(p.x),Double(p.y),Double(p.z))
            for j in 0..<3{lo[j]=min(lo[j],q[j]);hi[j]=max(hi[j],q[j])}
        }
        let c=(lo+hi)*0.5
        guard c == SIMD3(2.1668701171875,73.0714168548584,-3.95416259765625) else{throw X43GlowStageFailure.scope}
        buildingCenter=c
    }
    func project(_ f:CityAdvancedChaseFrame)throws->(layers:[X43GlowLayer],minimumSeparation:Double){
        let s=f.pose.pose.snapshot.streetHistory
        guard s.active.isEmpty,s.total==0,s.revision==0 else{throw X43GlowStageFailure.scope}
        let clip=f.view.glClip,m=f.pose.pose.sprung
        let cols=[SIMD4(m.right.x,m.right.y,m.right.z,0),SIMD4(m.up.x,m.up.y,m.up.z,0),SIMD4(m.back.x,m.back.y,m.back.z,0),SIMD4(m.position.x,m.position.y,m.position.z,1)]
        func mul(_ a:[SIMD4<Double>],_ x:SIMD4<Double>)->SIMD4<Double>{a[0]*x.x+a[1]*x.y+a[2]*x.z+a[3]*x.w}
        func p(_ x:SIMD3<Double>)->SIMD4<Double>{.init(x.x,x.y,x.z,1)}
        // Both actual Points and the grouped optics are transparent with
        // groupOrder/renderOrder 0. Three r187 sorts using un-divided clip Z.
        let z:[(X43GlowLayer,Double)]=[
            (.street,mul(clip,p(CityX33StockPlayerSource.glowCenter)).z),
            (.building,mul(clip,p(buildingCenter)).z),
            (.optics,mul(clip,mul(cols,p(CityX33StockPlayerSource.opticalCenter))).z)]
        guard z.allSatisfy({$0.1.isFinite}) else{throw X43GlowStageFailure.scope}
        let sorted=z.sorted{$0.1>$1.1}
        var separation=Double.infinity
        for i in 1..<sorted.count{
            let a=sorted[i-1].1,b=sorted[i].1,d=abs(a-b)
            separation=min(separation,d/max(1,max(abs(a),abs(b))))
        }
        // Do not guess source object creation IDs around a tie.
        guard separation>1e-8 else{throw X43GlowStageFailure.order}
        return (sorted.map(\.0),separation)
    }
}

/// Host-only implementation for the current X41 structurally accepted Stage
/// frame. That owner is *not* full-material, look or render admission. No
/// clock, camera input, physical snapshot injection, view sampling, drawable,
/// submission, playback or production activation is provided here.
@MainActor final class CityHeliosGlowStageOwner {
    struct Receipt {
        fileprivate let owner:UUID,identity:UUID,source:CityHeliosProductVisualAdmission.Receipt
        fileprivate let selection:CityBuildingGlowSelection,uniforms:CityBuildingGlowUniforms
        let frameID:UUID,presentationIndex:UInt64,continuity:UUID
        let ids:[UInt16],order:[X43GlowLayer],minimumSeparation:Double
        var uniformWords:[SIMD4<Float>]{uniforms.words}
    }
    /// Proof-only packet retained through the enclosing command completion.
    /// A callback cannot convert this into a neighbor's real render permit.
    /// In particular it cannot imply street/optics/appearance readiness.
    struct LayerPacket<E> {
        fileprivate let owner:UUID,receipt:UUID,layer:X43GlowLayer,expectedCount:Int,draw:@MainActor (E)throws->Int
    }
    struct Counts:Equatable{
        let order:[X43GlowLayer],streetDraws,buildingPoints,opticsDraws:Int
    }
    private weak var source:CityHeliosProductVisualAdmission?
    private let selector:CityBuildingGlowSelector,sort:X43GlowSourceOrder,id=UUID()
    private var next:UInt64=0,continuity:UUID?,current:Receipt?,used=false,busy=false,retired=false
    var sourceTrimUpdates:Int{selector.updates}
    init(source:CityHeliosProductVisualAdmission,pack:CityBuildingGlowPack)throws{
        self.source=source;selector=CityBuildingGlowSelector(pack:pack);sort=try X43GlowSourceOrder(pack:pack)
    }
    func isCurrent(_ r:Receipt)throws->Bool{
        guard !retired,r.owner==id,current?.identity==r.identity,let source else{return false}
        return try source.isCurrent(r.source)
    }
    private func check(_ r:Receipt)throws{
        guard !retired else{throw X43GlowStageFailure.retired}
        guard r.owner==id else{throw X43GlowStageFailure.foreign}
        guard try isCurrent(r) else{throw X43GlowStageFailure.stale}
    }
    func prepare(_ receipt:CityHeliosProductVisualAdmission.Receipt)throws->Receipt{
        guard !busy else{throw X43GlowStageFailure.nested}
        guard !retired else{throw X43GlowStageFailure.retired}
        guard let source else{throw X43GlowStageFailure.stale}
        var advancedTrim=false,completed=false
        busy=true;defer{busy=false;if advancedTrim && !completed{retired=true;current=nil;self.source=nil}}
        let prepared=try source.x43WithCurrentFrameForQualification(receipt){f -> Receipt in
            guard f.presentationIndex==next else{
                throw f.presentationIndex<next ? X43GlowStageFailure.duplicate:.stale
            }
            guard continuity.map({$0==f.sourceContinuity}) ?? (next==0),
                  f.width==896,f.height==414,f.terrainInput.reach==305.76,f.resetView==(next==0),
                  f.pose.pose.snapshot.ticks==Int(next) else{throw X43GlowStageFailure.scope}
            // Sort BEFORE advancing mutable trim state. Only the exact
            // current source camera and actual stock sprung model enter.
            let order=try sort.project(f),eye=f.view.eye,reach=f.terrainInput.reach
            let flat:([SIMD4<Double>])->[Double]={$0.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
            let uniforms=try CityBuildingGlowUniforms(eye:eye,reach:reach,view:flat(f.view.view),glProjection:flat(f.view.glProjection),resolution:.init(f.width,f.height))
            advancedTrim=true
            let selection=try selector.select(eye:eye,reach:reach)
            guard !selection.ids.isEmpty,selection.ids.count==receipt.glowPoints else{throw X43GlowStageFailure.partial}
            return .init(owner:id,identity:UUID(),source:receipt,selection:selection,uniforms:uniforms,frameID:f.id,presentationIndex:f.presentationIndex,continuity:f.sourceContinuity,ids:selection.ids,order:order.layers,minimumSeparation:order.minimumSeparation)
        }
        // No mutable trim retry after failed source admission. Every
        // committed new receipt advances exactly one presentation.
        guard let r=prepared else{throw X43GlowStageFailure.stale}
        guard try source.isCurrent(receipt),next<UInt64.max else{throw X43GlowStageFailure.stale}
        current=r;continuity=r.continuity;next+=1;used=false;completed=true
        return r
    }
    private func packet<E>(_ r:Receipt,layer:X43GlowLayer,count:Int,make:@MainActor ()throws->(@MainActor (E)throws->Int))throws->LayerPacket<E>{
        guard !busy else{throw X43GlowStageFailure.nested}
        try check(r);guard !used else{throw X43GlowStageFailure.duplicate}
        busy=true;defer{busy=false}
        let draw=try make();try check(r)
        return .init(owner:id,receipt:r.identity,layer:layer,expectedCount:count,draw:draw)
    }
    // Required explicit neighboring preflight packets, but only the
    // building packet is the real owned leaf. Neighbor probes are not
    // a substitute for the unavailable X41 product material/street/optics.
    func prepareNeighborForQualification<E>(_ r:Receipt,layer:X43GlowLayer,make:@MainActor ()throws->(@MainActor (E)throws->Int))throws->LayerPacket<E>{
        guard layer != .building else{throw X43GlowStageFailure.foreign}
        return try packet(r,layer:layer,count:1,make:make)
    }
    func prepareBuildingForQualification<E>(_ r:Receipt,make:@MainActor (CityBuildingGlowSelection,CityBuildingGlowUniforms)throws->(@MainActor (E)throws->Int))throws->LayerPacket<E>{
        try packet(r,layer:.building,count:r.ids.count){try make(r.selection,r.uniforms)}
    }
    #if canImport(Metal)
    func prepareMetalBuilding(_ r:Receipt,metal:CityBuildingGlowMetal)throws->LayerPacket<MTLRenderCommandEncoder>{
        try prepareBuildingForQualification(r){selection,uniforms in
            let p=try metal.prepare(selection:selection,uniforms:uniforms)
            return {try metal.encode(p,on:$0)}
        }
    }
    #endif
    /// Caller holds *all* prepared packets through GPU completion. Relative
    /// order must already match the original; don't silently reorder failed
    /// caller input. Preflight every packet before opening the single shared
    /// encoder. Close exactly once after open, even on a failed layer. Any
    /// failure after opening consumes the attempt and returns no counts.
    /// Never commit/present; even all three green cannot mint full product
    /// authority while the other X41 owners remain blocked.
    func qualifyRelativePass<E>(_ r:Receipt,packets:[LayerPacket<E>],
        open:@MainActor ()throws->E,close:@MainActor (E)->Void,opaquePrefixForQualification:@MainActor (E)throws->Void)throws->Counts{
        guard !busy else{throw X43GlowStageFailure.nested}
        try check(r);guard !used else{throw X43GlowStageFailure.duplicate}
        guard packets.count==3,Set(packets.map(\.layer)).count==3 else{throw X43GlowStageFailure.partial}
        guard packets.allSatisfy({$0.owner==id && $0.receipt==r.identity}) else{throw X43GlowStageFailure.foreign}
        guard packets.map(\.layer)==r.order else{throw X43GlowStageFailure.order}
        guard packets.allSatisfy({$0.expectedCount==($0.layer == .building ? r.ids.count:1)}) else{throw X43GlowStageFailure.partial}
        busy=true;used=true;defer{busy=false}
        let encoder=try open()
        var closed=false
        defer{if !closed{close(encoder)}}
        try check(r);try opaquePrefixForQualification(encoder);try check(r)
        var counts=[X43GlowLayer:Int]()
        for p in packets{
            try check(r)
            let n=try p.draw(encoder)
            guard n==p.expectedCount else{throw X43GlowStageFailure.drawCount}
            try check(r);counts[p.layer]=n
        }
        close(encoder);closed=true
        try check(r)
        return .init(order:r.order,streetDraws:counts[.street]!,buildingPoints:counts[.building]!,opticsDraws:counts[.optics]!)
    }
    func retire()throws{
        guard !busy else{throw X43GlowStageFailure.nested}
        retired=true;current=nil;source=nil
    }
}
#endif
