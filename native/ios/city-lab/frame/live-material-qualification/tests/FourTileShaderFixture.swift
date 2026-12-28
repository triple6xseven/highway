import Foundation

/// Authenticated canonical original source material fields. Frames retain
/// genuine current source car/camera evidence. Lattice and envelope rows
/// are strictly numeric component probes, never live drawing authority.
struct FourTileShaderFixture:Decodable {
    struct Sample:Decodable {let near:[Double],uniform:[[Float]],expected:[Float]}
    struct Frame:Decodable {
        let trace:String,tick,width,height:Int,near:[Double],clip:[Float]
        let uniform:[[Float]],expected,clampBase:[Float]
        var probe:Sample {.init(near:near,uniform:uniform,expected:expected)}
    }
    let pin,tree,sourceDigest,glslSHA256,metalSHA256:String,maxGrid,cap,old:Float,continuousUpper:Double
    let frames:[Frame],lattice:[Sample],envelope:Sample
    static let canonicalSHA256="e0379cd2d624b8dd5d1c85b882d03700243d09ff1a754c4e5b1fe688358095f1"
    static let probeSHA256="6300951ceb32b9a8b5fec26bc972b58dc0685f974ad84f849aae51263c9c5731"
    static func load(_ file:URL)throws->Self {
        let data=try Data(contentsOf:file)
        try StockTerrainFixture.require(try StockTerrainFixture.digest(data)==canonicalSHA256,"exact canonical original four tile shader material source tape")
        return try JSONDecoder().decode(Self.self,from:data)
    }
    var probes:[Sample]{frames.map(\.probe)+lattice+[envelope]}
    func validateHost()throws->[CityStockTerrainUniforms] {
        try StockTerrainFixture.require(pin==CityTileGrid.sourceRevision&&tree==CityTileGrid.sourceTree&&sourceDigest=="b0062f1443f6eec46116e150405ae6ea66ee69177a7bcb777a096be224e59096"&&glslSHA256=="122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d"&&metalSHA256=="a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11","original actual source identity and unchanged stock GLSL/Metal")
        try StockTerrainFixture.require(frames.count==723&&lattice.count==6425&&maxGrid==Float(0.08878211540717831)&&continuousUpper==0.1217&&cap==CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged&&old==CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged&&Double(cap)>continuousUpper&&cap<0.15,"exact source spectrum and proved bounded envelope")
        let dry=SIMD3<Float>(0.096,0.071,0.172),wet=SIMD3<Float>(0.025,0.092,0.146)
        func blend(_ t:Float)->SIMD3<Float>{dry+(wet-dry)*t}
        var maximum:Float=0,accepted=[CityStockTerrainUniforms](),oldRefusal=0,latticeRefusal=0
        for (i,p) in probes.enumerated(){
            try StockTerrainFixture.require(p.near.count==2&&p.expected.count==3,"source material probe shape")
            let u=try CityStockTerrainUniforms.clearHeliosFourTileChase(p.uniform,sourceX:p.near[0],sourceZ:p.near[1]),v=u.vectors,t=v[12].z
            try StockTerrainFixture.require(v==p.uniform.map{SIMD4<Float>($0)}&&MemoryLayout<SIMD4<Float>>.stride==16&&v.count*16==CityStockTerrainUniforms.byteCount&&v[10] == .zero&&v[11] == .zero&&v[12].w==0&&t<0.15,"unchanged 256B stock shader; dormant caustic predicate")
            if i<frames.count {
                let f=frames[i];try StockTerrainFixture.require(t>old&&f.trace.hasPrefix("east-seam-four-tile/")&&f.clip.count==16&&(128...16384).contains(f.width)&&(128...16384).contains(f.height)&&f.clampBase.count==3,"actual source continuation perspective row")
                do{_=try CityStockTerrainUniforms.clearHeliosChase(p.uniform);throw StockTerrainFixture.Failure("implicit sampled-lane wide source admission")}
                catch CityStockTerrainError.unsupported{oldRefusal+=1}
                for k in 0..<3{maximum=max(maximum,abs(blend(old)[k]-f.clampBase[k]))}
            }else if i<frames.count+lattice.count&&t>old{latticeRefusal+=1}
            for k in 0..<3 {maximum=max(maximum,abs(blend(t)[k]-p.expected[k]))}
            accepted.append(u)
        }
        try StockTerrainFixture.require(oldRefusal==723&&latticeRefusal==1528&&accepted.count==7149&&accepted.last?.vectors[12].z==cap&&lattice.map{$0.uniform[12][2]}.max()==maxGrid&&maximum<=2e-8,"all original source material component probes, distinct sampled refusal, one labelled synthetic envelope control")
        print("CITY_FOUR_TILE_SHADER_HOST_PASS actualSourceRows=723 lattice=6425 syntheticEnvelope=1 oldRefused=\(oldRefusal) latticeOldRefused=\(latticeRefusal) maxBlendAbsolute=\(maximum) layout=256; no Apple GPU claim")
        return accepted
    }
}
