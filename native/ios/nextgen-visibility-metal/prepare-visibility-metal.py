#!/usr/bin/env python3
"""Generate isolated test builds from the exact qualified source, fail on drift.

No edits to app source, renderer replacement, shader or original index stream.
Only one camera world draw is split; shadow draws retain the original call.
"""
from pathlib import Path
import hashlib,sys
ios,dst=map(Path,sys.argv[1:])
def load(rel,sha):
    p=ios/rel
    b=p.read_bytes()
    if hashlib.sha256(b).hexdigest()!=sha:
        raise RuntimeError(f"qualification source drift: {p}")
    return b.decode()
def change(s,a,b):
    if s.count(a)!=1:
        raise RuntimeError(f"expected exactly one anchor: {a}")
    return s.replace(a,b)
r=load("nextgen-live/TidalLiveMetal.swift","372fff56d68847986a520ab9bf5d2834bfd9c7a5aff08d529e788d2dffebd57e")
rt=load("nextgen-live/RouteChecks.swift.txt","e2c75288b1ef2bbd4c6e85d3fd270772318c2613083d54d6b3a80f7e37c1734e")
_ = load("nextgen-visibility/TidalVisibilityPlan.swift","ea84e687e1b19dc094cbb9cf4b0f1d337dfb7b55b9b7ba317373072ba074781b")
r=change(r,"#if canImport(Metal) && canImport(QuartzCore)","#if canImport(Metal) && canImport(QuartzCore) && HIGHWAY_TIDAL_VISIBILITY_TEST")
r=change(r,"    init(device: MTLDevice","""    struct VisibilityTiming {
        let serial: UInt64
        let worldIndices, drawRanges, shadowPagesRendered: Int
        let cpuEncodeMS, gpuStartSeconds, gpuEndSeconds: Double
        var gpuMS: Double? {
            guard gpuStartSeconds.isFinite, gpuEndSeconds.isFinite,
                  gpuStartSeconds > 0, gpuEndSeconds > gpuStartSeconds else{return nil}
            return (gpuEndSeconds-gpuStartSeconds)*1000
        }
    }
    @MainActor private var qualificationPlan: TidalVisibilityPlan?
    @MainActor private var qualificationRanges: [TidalVisibilityPlan.Range] = []
    @MainActor func installQualificationPlan(_ mesh:TidalDistrictMesh, triangles:Int) throws {
        guard pending==0, qualificationPlan==nil, mesh.indices.count==indexCount else{throw Failure.world}
        let plan=try TidalVisibilityPlan(mesh:mesh,maxTriangles:triangles)
        qualificationRanges.reserveCapacity(plan.chunkCount)
        qualificationPlan=plan
    }
    @MainActor func qualifyVisibility(descriptor:MTLRenderPassDescriptor,frame:TidalLiveFrame,
                                      culled:Bool,forceShadowRefresh:Bool,
                                      result:@escaping @MainActor (Result<VisibilityTiming,Error>)->Void)throws->Submission?{
        guard pending==0,qualificationPlan != nil else{throw Failure.unavailable}
        if forceShadowRefresh{lastNear=nil;lastFar=nil}
        return try encode(descriptor:descriptor,drawable:nil,frame:frame,brake:frame.pose.braking,includeCar:true,
                          visibilityCull:culled,visibilityResult:result,event:{_ in})
    }

    init(device: MTLDevice""")
r=change(r,"brake: Double, includeCar: Bool, event: @escaping @MainActor (Event)->Void) throws -> Submission? {\n        guard !closed","""brake: Double, includeCar: Bool, visibilityCull: Bool = false,
                                    visibilityResult: (@MainActor (Result<VisibilityTiming,Error>)->Void)? = nil,
                                    event: @escaping @MainActor (Event)->Void) throws -> Submission? {
        let qualificationStart=CACurrentMediaTime()
        guard !closed""")
# Exact anchor: the first occurrence of this draw is the unchanged shadow
# caster; the second is the only camera-world draw we may split.
r=change(r,"""        e.setFragmentTexture(atlas,index: 0)
        e.drawIndexedPrimitives(type: .triangle,indexCount: indexCount,indexType: .uint32,indexBuffer: terrainIndices,indexBufferOffset: 0)
        if includeCar {""","""        e.setFragmentTexture(atlas,index: 0)
        var qualificationIndices=indexCount,qualificationDraws=1
        if visibilityCull,let visibility=qualificationPlan {
            qualificationIndices=visibility.ranges(clip:.init(c0:c.clip0,c1:c.clip1,c2:c.clip2,c3:c.clip3),into:&qualificationRanges)
            qualificationDraws=qualificationRanges.count
            for range in qualificationRanges {
                e.drawIndexedPrimitives(type:.triangle,indexCount:range.count,indexType:.uint32,indexBuffer:terrainIndices,indexBufferOffset:range.start*4)
            }
        }else{
            e.drawIndexedPrimitives(type: .triangle,indexCount: indexCount,indexType: .uint32,indexBuffer: terrainIndices,indexBufferOffset: 0)
        }
        if includeCar {""")
r=change(r,"""        e.endEncoding()
        if let drawable {""","""        e.endEncoding()
        let qualificationCPU=(CACurrentMediaTime()-qualificationStart)*1000
        let measuredIndices=qualificationIndices,measuredDraws=qualificationDraws
        let measuredPages=(nearDirty ? 1 : 0)+(farDirty ? 1 : 0)
        if let drawable {""")
r=change(r,"""            let success = finished.status == .completed
            let message""","""            let success = finished.status == .completed
            let gpuStart=finished.gpuStartTime,gpuEnd=finished.gpuEndTime
            let message""")
r=change(r,"""                event(success ? .completed(serial) : .failed(serial,message))
                if self.pending""","""                event(success ? .completed(serial) : .failed(serial,message))
                if let visibilityResult {
                    if success {
                        visibilityResult(.success(.init(serial:serial,worldIndices:measuredIndices,
                            drawRanges:measuredDraws,shadowPagesRendered:measuredPages,cpuEncodeMS:qualificationCPU,
                            gpuStartSeconds:gpuStart,gpuEndSeconds:gpuEnd)))
                    }else{visibilityResult(.failure(Failure.resource(message)))}
                }
                if self.pending""")
# Prove the shadow function (including whole-mesh caster draw) is byte-identical.
original=(ios/"nextgen-live/TidalLiveMetal.swift").read_text()
def shadow(s):return s[s.index("        func shadow("):s.index("        if nearDirty")]
assert shadow(original)==shadow(r)
(dst/"QualifiedTidalLiveMetal.swift").write_text(r)
# Preserve the existing strict route checks. Add only a read-only observation
# of the real owner before input; reuse the single immutable prepared district.
rt=change(rt,"@main struct TidalRouteChecks","struct TidalRouteChecks")
rt=change(rt,"static func run(_ spec:Spec, cruise:Double, corner:Double)throws->Replay","static func run(_ spec:Spec, cruise:Double, corner:Double, prepared:TidalPreparedDistrict, observe:(TidalSportSession)throws->Void)throws->Replay")
rt=change(rt,"let drive=try TidalSportSession(road:arcs[0].road,fraction:0.0)","let drive=try TidalSportSession(prepared:prepared,road:arcs[0].road,fraction:0.0)")
rt=change(rt,"            let frame=drive.snapshot, p=HAPlanPoint(frame.x,frame.z)","            try observe(drive)\n            let frame=drive.snapshot, p=HAPlanPoint(frame.x,frame.z)")
rt=rt[:rt.index("    @MainActor static func main()")]+"}\n"
(dst/"QualifiedTidalRoutes.swift").write_text(rt)
print("TIDAL_VISIBILITY_PATCH_PASS actualRenderer=true shadowFunctionUnchanged=true exactRouteChecks=true productGraphUntouched=true")
