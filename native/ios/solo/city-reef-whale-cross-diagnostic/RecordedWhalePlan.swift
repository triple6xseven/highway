import Foundation

/// Deliberately standalone compact-record ABI fixture for the actual
/// source-only Metal owner. NOT a CityAsterionSourceFrame, and cannot mint
/// Stage/run/display resources or an input permit. Root scene plan untouched.
struct CityReefWhaleUniform {
    let v0,v1,v2,v3,p0,p1,p2,p3,clockDepth:SIMD4<Float>
    static let byteCount=144
}
enum WhaleRecordedFailure:Error {case source,layout}
struct ReefWhaleRecordedSample:Decodable {
    struct Marker:Decodable {let left,width:Int;let nearDepth,farDepth:Float}
    let label,control:String,tick,owner,width,height:Int,x,z,time,depth:Double
    let group,view,projection:[Double],sceneVisible:Bool,count:Int
    let originalInstanceWords:[UInt32]
    let originalModelView,originalGLProjection,metalProjection,clockDepth:[Float]
    let marker:Marker
    let sourceOnly:Bool
    var key:String{"\(label)-\(tick)"}
}
struct ReefWhaleRecordedCapsule:Decodable {
    static let sha="effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e"
    let assetSHA,stageSHA,witnessSHA:String
    let actualStagePackets:Int
    let samples:[ReefWhaleRecordedSample]
    static func decode(_ raw:Data)throws->Self{
        guard CityArchiveDigest.hex(raw)==sha else{throw WhaleRecordedFailure.source}
        let a=try JSONDecoder().decode(Self.self,from:raw)
        guard a.assetSHA==CityReefWhaleAsset.assetSHA,a.stageSHA=="d8b524c9788a8a687212f88040977a1916a7eacde11131224106bf3acda0e332",
              a.witnessSHA=="352fe274449afa34211c050f57e71b7b6eceb4662c98936749dbe1d22efd7909",
              a.actualStagePackets==46,a.samples.count==9,Set(a.samples.map(\.key)).count==9
        else{throw WhaleRecordedFailure.source}
        return a
    }
}
struct RecordedWhalePlan {
    let source:CityReefWhaleSourceFrame
    let uniform:CityReefWhaleUniform?
    let width,height:Int
    let exactInstanceWords,zeroRoundoffInstanceWords:Int
    let nativeViewWords,nativeProjectionWords:[UInt32]
    static func prepare(_ s:ReefWhaleRecordedSample)throws->Self{
        guard s.sourceOnly,s.width==986,s.height==455,s.count>=0,s.count<=6,
              s.group.count==3,s.view.count==16,s.projection.count==16,
              s.originalModelView.count==16,s.originalGLProjection.count==16,s.metalProjection.count==16,s.clockDepth.count==4,
              s.originalInstanceWords.count==s.count*16,s.marker.left>=0,s.marker.width==16,s.marker.left+s.marker.width<=s.width,s.marker.nearDepth==0.5,s.marker.farDepth>0.999
        else{throw WhaleRecordedFailure.layout}
        let native=try CityReefWhaleSource.sample(x:s.x,z:s.z,tideTime:s.time,depth:s.depth)
        guard native.shoalVisible==s.sceneVisible,native.groupTranslation==s.group,native.instances==s.count
        else{throw WhaleRecordedFailure.source}
        var equal=0,zeros=0
        for (x,y) in zip(native.words,s.originalInstanceWords){
            if x==y{equal+=1;continue}
            // Independently verified existing source matrix proof: only
            // tiny zero cancellation residues from separate V8/Swift libm;
            // this is not a shader/fragment/color/depth tolerance.
            let p=Float(bitPattern:x),q=Float(bitPattern:y)
            guard abs(p)<1e-15,abs(q)<1e-15,abs(p-q)<1e-15 else{throw WhaleRecordedFailure.source}
            zeros+=1
        }
        let v=s.view,p=s.projection
        func column(_ a:[Double],_ j:Int)->SIMD4<Double>{SIMD4(a[j*4],a[j*4+1],a[j*4+2],a[j*4+3])}
        func packed(_ a:SIMD4<Double>)->SIMD4<Float>{SIMD4(Float(a.x),Float(a.y),Float(a.z),Float(a.w))}
        func metal(_ a:SIMD4<Double>)->SIMD4<Float>{packed(SIMD4(a.x,a.y,(a.z+a.w)*0.5,a.w))}
        let g=s.group
        // Exact draft CityReefWhaleDrawPlan column arithmetic, not
        // independently reconstructed view/eye or flattened coast pose.
        let v3=column(v,0)*g[0]+column(v,1)*g[1]+column(v,2)*g[2]+column(v,3)
        let view=[packed(column(v,0)),packed(column(v,1)),packed(column(v,2)),packed(v3)]
        let proj=(0..<4).map{metal(column(p,$0))}
        func words(_ a:[SIMD4<Float>])->[UInt32]{a.flatMap{[$0.x.bitPattern,$0.y.bitPattern,$0.z.bitPattern,$0.w.bitPattern]}}
        let viewBits=words(view),projBits=words(proj)
        guard viewBits==s.originalModelView.map(\.bitPattern),projBits==s.metalProjection.map(\.bitPattern),
              (0..<4).flatMap({j->[UInt32] in let q=packed(column(p,j));return [q.x.bitPattern,q.y.bitPattern,q.z.bitPattern,q.w.bitPattern]})==s.originalGLProjection.map(\.bitPattern),
              [Float(s.time),Float(s.depth*0.88),0,0].map(\.bitPattern)==s.clockDepth.map(\.bitPattern),
              MemoryLayout<CityReefWhaleUniform>.stride==144,MemoryLayout<CityReefWhaleUniform>.size==144
        else {throw WhaleRecordedFailure.source}
        let uniform:CityReefWhaleUniform?=native.instances==0 ? nil:.init(v0:view[0],v1:view[1],v2:view[2],v3:view[3],p0:proj[0],p1:proj[1],p2:proj[2],p3:proj[3],clockDepth:SIMD4(Float(s.time),Float(s.depth*0.88),0,0))
        return .init(source:native,uniform:uniform,width:s.width,height:s.height,exactInstanceWords:equal,zeroRoundoffInstanceWords:zeros,nativeViewWords:viewBits,nativeProjectionWords:projBits)
    }
}
// Compile fixture only. No source owner ID, camera token, physical lease,
// callback, renderer admission or presentation authority is fabricated.
typealias CityReefWhaleDrawPlan = RecordedWhalePlan
#if canImport(Metal)
import Metal
enum CityDrawableAttachmentPolicy {
    // Exact read-only predicate used by the root original Metal owner.
    static func renderTarget(_ t:MTLTexture)->Bool {t.usage.contains(.renderTarget) || t.isFramebufferOnly}
}
#endif
