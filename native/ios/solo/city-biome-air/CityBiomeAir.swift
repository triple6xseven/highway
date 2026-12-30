import Foundation

/// Exact original BiomeAir integration. Owns visual phase only. The source
/// frame owner supplies already authenticated masks and committed callback
/// clock. No simulation, emitter, random generator, or GPU ownership here.
struct CityBiomeAir {
    enum Failure:Error{case source}
    struct Sample:Equatable {
        let clock,phase,flicker,fade:Float
        let shade:SIMD3<Float>
        let count:Int
        var words:[Float]{[clock,phase,flicker,fade,shade.x,shade.y,shade.z]}
    }
    private var previous:Double?
    private var phase=0.0
    static let sourceVertexCount=384
    /// Original atlas.js hash using JS 32-bit wrapping imul and unsigned
    /// shifts. Generate 1,152 Float32s once; no frame-specific geometry.
    static let seeds:[Float] = (0..<(sourceVertexCount*3)).map{ i in
        var n=UInt32(i+7531)
        n=(n^(n>>16)) &* 0x7feb352d
        n=(n^(n>>15)) &* 0x846ca68b
        return Float(Double(n^(n>>16))/4294967296.0)
    }
    static let seedSHA="82df1289b5f4aa1f26e19d6179df2e047329b4e16f629cbdb5787bbc147a6f02"
    private static let colours:[UInt32]=[0xffab78,0x96fff1,0xffb665,0xec96ff]
    private static let drifts:[Double]=[0.34,0.95,1.92,0.95]
    private static func colour(_ c:UInt32)->SIMD3<Double>{
        .init(Double(c>>16)/255,Double(c>>8&255)/255,Double(c&255)/255)
    }
    mutating func update(z:Double,masks:[Double],clock:Double,eco:Bool)throws->Sample?{
        guard clock.isFinite,(0...1_000_000).contains(clock),z.isFinite,(-1080..<1080).contains(z),
              masks.count>=5,masks.prefix(5).allSatisfy({$0.isFinite && (0...1).contains($0)}) else{throw Failure.source}
        let was=previous;previous=clock
        var weight=0.0,fade=0.0,drift=0.0,flicker=0.0,color=SIMD3<Double>.zero
        func add(_ f:Double,_ c:SIMD3<Double>,_ speed:Double,_ blink:Double){
            guard f>0 else{return}
            weight+=f;fade=max(fade,f);color+=c*f;drift+=speed*f;flicker+=blink*f
        }
        let q=(Int(floor((z+660)/720+0.5))%3+3)%3
        if q==0{add(masks[0],.init(0.9,0.96,1),-2.2,0)}
        for i in 0..<4{add(masks[i+1],Self.colour(Self.colours[i]),Self.drifts[i],1)}
        // Original invisible frames still set the previous clock. An
        // invisible span never accumulates motion for a later re-entry.
        if weight>0{
            let scale=1/weight;color*=scale;drift*=scale;flicker*=scale
            let delta=was.map{max(0,min(0.1,clock-$0))} ?? clock
            phase=((phase+delta*drift).truncatingRemainder(dividingBy:24)+24).truncatingRemainder(dividingBy:24)
        }
        guard fade>0.01 else{return nil}
        return .init(clock:Float(clock),phase:Float(phase),flicker:Float(flicker),fade:Float(fade),shade:SIMD3<Float>(color),count:eco ? 128:384)
    }
}
/// Source-frame value, not an accepted compositor receipt. Keep the two
/// original camera matrices separate as GLSL does; Metal depth conversion
/// happens after projection. Uniform ABI eleven float4s, 176 bytes.
struct CityBiomeAirDrawPacket {
    let count:Int,words:[SIMD4<Float>]
    init(sample s:CityBiomeAir.Sample,view:CityAdvancedChaseProjection)throws{
        try self.init(sample:s,eye:SIMD3<Float>(view.eye),view:view.view.map{SIMD4<Float>($0)},projection:view.glProjection.map{SIMD4<Float>($0)})
    }
    init(sample s:CityBiomeAir.Sample,eye:SIMD3<Float>,view:[SIMD4<Float>],projection:[SIMD4<Float>])throws{
        guard [128,384].contains(s.count),view.count==4,projection.count==4,
              s.words.allSatisfy(\.isFinite),s.fade>=Float(0.01),s.fade<=1,s.flicker>=0,s.flicker<=1,s.phase>=0,s.phase<=24,
              s.clock>=0,s.clock<=1_000_000,(0..<3).allSatisfy({ (0...1).contains(s.shade[$0]) }), (0..<3).allSatisfy({eye[$0].isFinite&&abs(eye[$0])<10000}),
              (view+projection).allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite&&abs(v[$0])<1e8}}) else{throw CityBiomeAir.Failure.source}
        count=s.count
        words=view+projection+[SIMD4(eye.x,eye.y,eye.z,s.clock),SIMD4(s.phase,s.flicker,s.fade,0),SIMD4(s.shade.x,s.shade.y,s.shade.z,0)]
    }
}
