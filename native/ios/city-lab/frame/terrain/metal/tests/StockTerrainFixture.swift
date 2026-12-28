import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
struct StockTerrainFixture:Decodable {
    struct Probe:Decodable {let p,expected:[Float]}
    struct Frame:Decodable {let name:String,uniform:[[Float]],probes:[Probe]}
    let pin,tree,material:String,textureDigests:[[String]],frames:[Frame]
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    static func require(_ b:Bool,_ why:String)throws {if !b{throw Failure(why)}}
    static func digest(_ bytes:Data)throws->String {
        #if canImport(CryptoKit)
        return SHA256.hash(data:bytes).map{String(format:"%02x",$0)}.joined()
        #else
        let t=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try bytes.write(to:t);defer{try? FileManager.default.removeItem(at:t)}
        let p=Process(),out=Pipe();p.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");p.arguments=[t.path];p.standardOutput=out
        try p.run();let data=out.fileHandleForReading.readDataToEndOfFile();p.waitUntilExit()
        guard p.terminationStatus==0,let digest=String(data:data,encoding:.utf8)?.split(separator:" ").first else{throw Failure("host digest")};return String(digest)
        #endif
    }
    static func loadPack(_ dir:URL)throws->CityTerrainPack {
        func read(_ s:String)throws->Data{try Data(contentsOf:dir.appendingPathComponent(s))}
        #if canImport(CryptoKit)
        return try CityTerrainPack.decode(manifest:read("TerrainManifest.json"),vertices:read("TerrainVertices.bin"),indices:read("TerrainIndices.bin"),vertexShader:read("TerrainVertex.glsl"),fragmentShader:read("TerrainFragment.glsl"))
        #else
        return try CityTerrainPack.decodeForHost(manifest:read("TerrainManifest.json"),vertices:read("TerrainVertices.bin"),indices:read("TerrainIndices.bin"),vertexShader:read("TerrainVertex.glsl"),fragmentShader:read("TerrainFragment.glsl"),digest:digest)
        #endif
    }
    static func loadTextures(_ pack:CityTerrainPack,_ dir:URL)throws->CityStockTerrainTextures {
        #if canImport(CryptoKit)
        return try CityStockTerrainTextures.load(pack,folder:dir)
        #else
        return try CityStockTerrainTextures.loadForHost(pack,folder:dir,digest:digest)
        #endif
    }
    /// Overhead projection of the exact 240m x 240m source scope into Metal
    /// clip space, y-down world-z on screen, z depth in [0,1].
    static let projection:[[Float]]=[[1.0/120,0,0,0],[0,0,-0.01,0],[0,-1.0/120,0,0],[0,1,0.5,1]]
    func validate(_ pack:CityTerrainPack,_ textures:CityStockTerrainTextures)throws {
        try Self.require(pin==pack.manifest.sourceRevision && tree==pack.manifest.sourceTree && material==pack.manifest.material.id && frames.map(\.name)==["dry","wet","mist"],"source material/frame identities")
        try Self.require(textureDigests==textures.fields.map{[$0.descriptor.id,$0.descriptor.sha256]},"actual five shared source textures")
        try Self.require(MemoryLayout<SIMD4<Float>>.stride==16 && CityStockTerrainUniforms.byteCount==256,"exact buffer ABI")
        var maximum:Float=0,count=0
        for f in frames {
            let u=try CityStockTerrainUniforms(f.uniform)
            try Self.require(f.probes.count==23,"actual source numeric probe count")
            for probe in f.probes {
                try Self.require(probe.p.count==4 && probe.expected.count==16,"probe dimensions")
                let a=try CityStockTerrainProbe.evaluate(SIMD4<Float>(probe.p),uniform:u,textures:textures)
                for (got,expected) in zip(a,probe.expected){maximum=max(maximum,abs(got-expected));try Self.require(abs(got-expected)<=0.00015,"independent source/host numeric mismatch \(f.name) p=\(probe.p) got=\(a) expected=\(probe.expected)")}
                count+=1
            }
        }
        print("CITY_STOCK_HOST_PROBES frames=3 probes=\(count) maxAbsolute=\(maximum) actualSourceTextureBytes=\(CityStockTerrainTextures.payloadBytes)")
    }
}
