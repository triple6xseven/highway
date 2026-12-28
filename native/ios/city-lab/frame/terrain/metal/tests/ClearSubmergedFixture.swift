import Foundation

/// Authenticated canonical Linux original source tape. This is a material
/// qualification fixture, not runtime authority or a new source texture.
struct ClearSubmergedFixture:Decodable {
    struct Row:Decodable {
        let trace:String,tick,width,height:Int,near:[Double],clip:[Float]
        let uniform:[[Float]],expected,clampBase,delta:[Float],shallow:Bool
    }
    let pin,tree,glslSHA256,metalSHA256,sourceDigest:String,total,legacyAccepted,distinct:Int,min,max:Float,maxRaw:Double,byTrace:[String:Int],rows:[Row]
    static let canonicalSHA256="ed0269c4d9d42cb015322e7b9b4f34ee89ec4509433cef6dbd59f8934e6ad81f"
    static let probeSHA256="179d919e9357bd3ac1e43611287f3ef06fce06db830fdd626dc1dd133f42137a"
    static func load(_ file:URL)throws->Self {
        let data=try Data(contentsOf:file)
        try StockTerrainFixture.require(try StockTerrainFixture.digest(data)==canonicalSHA256,"canonical original clear source tape SHA")
        return try JSONDecoder().decode(Self.self,from:data)
    }
    func validateHost()throws->[CityStockTerrainUniforms] {
        try StockTerrainFixture.require(pin==CityTileGrid.sourceRevision&&tree==CityTileGrid.sourceTree&&total==2712&&legacyAccepted==2587&&rows.count==125&&distinct==35&&byTrace.values.reduce(0,+)==125,"exact actual source atmosphere population")
        try StockTerrainFixture.require(glslSHA256=="122e6579da6b5916ec61925a127264346cc24ca43e945c4223b6e4d745b0201d"&&metalSHA256=="a2cd7f420783a390c9295fea3cf5fd5f1a32766059843ec735e224c8b97cdc11"&&sourceDigest=="bd4bad3a660afabfaa84bc419b681ab0f46ad122097700fb3adb59e1bdda428f","unchanged original GLSL and production MSL receipt")
        let upper=CityStockTerrainUniforms.maximumClearHeliosChaseSubmerged,lower:Float=0.01
        try StockTerrainFixture.require(upper.bitPattern==0x3c8f61fb&&upper==max&&Float(maxRaw)==max,"exact Float32 upper word, never round outward")
        let dry=SIMD3<Float>(0.096,0.071,0.172),wet=SIMD3<Float>(0.025,0.092,0.146)
        func blend(_ t:Float)->SIMD3<Float>{dry+(wet-dry)*t} // independent host arithmetic vs original extracted GLSL mix
        var accepted=[CityStockTerrainUniforms](),oldRefusal=0,maximum:Float=0,clampMinimum=Float.infinity,words=Set<UInt32>()
        for row in rows {
            do{_=try CityStockTerrainUniforms(row.uniform);throw StockTerrainFixture.Failure("implicit legacy expansion")}
            catch CityStockTerrainError.unsupported{oldRefusal+=1}
            let u=try CityStockTerrainUniforms.clearHeliosChase(row.uniform),v=u.vectors,t=v[12].z
            try StockTerrainFixture.require(v==row.uniform.map{SIMD4<Float>($0)}&&MemoryLayout<SIMD4<Float>>.stride==16&&v.count*16==CityStockTerrainUniforms.byteCount,"unchanged 256B actual uploaded uniform words")
            try StockTerrainFixture.require(t>lower&&t<=upper&&v[10] == .zero&&v[11] == .zero&&v[12].w==0&&v[13].w==0 && !row.shallow && !(t>0.15 && v[12].w<0.38),"actual clear source spectrum with dormant caustics")
            try StockTerrainFixture.require(row.clip.count==16&&row.near.count==2&&(128...16384).contains(row.width)&&(128...16384).contains(row.height),"actual original source camera row")
            words.insert(t.bitPattern)
            let actual=blend(t),clamped=blend(lower),expected=SIMD3<Float>(row.expected),oldExpected=SIMD3<Float>(row.clampBase),delta=SIMD3<Float>(row.delta)
            for i in 0..<3 {
                maximum=Swift.max(maximum,abs(actual[i]-expected[i]),abs(clamped[i]-oldExpected[i]),abs((actual[i]-clamped[i])-delta[i]))
                clampMinimum=Swift.min(clampMinimum,abs(actual[i]-clamped[i]))
            }
            try StockTerrainFixture.require(actual.x<clamped.x&&actual.y>clamped.y&&actual.z<clamped.z,"actual source asphalt mix differs from historical clamp")
            accepted.append(u)
        }
        try StockTerrainFixture.require(oldRefusal==125&&accepted.count==125&&words.count==distinct&&words.min()==min.bitPattern&&words.max()==max.bitPattern&&maximum<=2.0e-8&&clampMinimum>0,"all 125 genuine rows preserve exact source blend and legacy refusal")
        // Negative controls for actual adjacent Float32 word, new weather,
        // even tiny abyss, original caustic threshold, desktop and malformed
        // values; no upper bound relaxation and no rounding/clamping input.
        guard let last=rows.first(where:{$0.uniform[12][2]==upper})else{throw StockTerrainFixture.Failure("missing upper source witness")}
        var rejected=0
        func reject(_ reason:String,_ row:[[Float]],_ error:CityStockTerrainError = .unsupported)throws {
            do{_=try CityStockTerrainUniforms.clearHeliosChase(row);throw StockTerrainFixture.Failure("unexpected new lane admission: "+reason)}
            catch let e as CityStockTerrainError where e==error{rejected+=1}
        }
        for (i,j,value) in [(12,2,upper.nextUp),(12,2,Float(0.15).nextDown),(12,2,Float(0.15).nextUp),(12,2,-Float.leastNonzeroMagnitude),(12,3,Float.leastNonzeroMagnitude),(10,0,Float.leastNonzeroMagnitude),(10,1,0.8),(10,2,0.33),(10,3,0.1),(11,0,0.01),(13,3,1)] {
            var wrong=last.uniform;wrong[i][j]=value;try reject("outside original clear stock scope",wrong)
        }
        var bad=last.uniform;bad[12][2] = .nan;try reject("nonfinite",bad,.uniform)
        bad=last.uniform;bad.removeLast();try reject("short ABI",bad,.uniform)
        bad=last.uniform;bad[0].removeLast();try reject("short vector",bad,.uniform)
        var edge=last.uniform;edge[12][2]=lower
        let explicit=try CityStockTerrainUniforms.clearHeliosChase(edge),legacy=try CityStockTerrainUniforms(edge)
        try StockTerrainFixture.require(explicit.vectors==legacy.vectors,"legacy boundary still identical")
        edge[12][2]=0;try StockTerrainFixture.require(try CityStockTerrainUniforms.clearHeliosChase(edge).vectors==CityStockTerrainUniforms(edge).vectors,"legacy zero unchanged")
        // Original qualified wet/mist still work in legacy mode, but never
        // acquire the extended clear lane merely from their lower value.
        edge[10][1]=0.8;_=try CityStockTerrainUniforms(edge);try reject("wet even below legacy ceiling",edge)
        edge[10][1]=0;edge[10][2]=0.33;_=try CityStockTerrainUniforms(edge);try reject("mist even below legacy ceiling",edge)
        try StockTerrainFixture.require(rejected==16,"all deliberate new lane refusal controls")
        print("CITY_CLEAR_SUBMERGED_HOST_PASS actualSourceRows=125 distinct=\(words.count) legacyRefused=\(oldRefusal) maxBlendAbsolute=\(maximum) minClampDifference=\(clampMinimum) negative=\(rejected) exactUpperWord=0x\(String(upper.bitPattern,radix:16)) noLayoutChange=256; no Apple GPU claim")
        return accepted
    }
}
