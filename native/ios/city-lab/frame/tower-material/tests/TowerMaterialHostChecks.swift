import Foundation

private func fail(_ s:String)->Never{FileHandle.standardError.write(Data("FAIL: \(s)\n".utf8));exit(1)}
private func require(_ pass:@autoclosure ()->Bool,_ message:String){if !pass(){fail(message)}}
private func refusing(_ name:String,_ block:()throws->Void){do{try block();fail("accepted \(name)")}catch{}}
private func digest(_ data:Data)throws->String {
    let url=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString);try data.write(to:url);defer{try? FileManager.default.removeItem(at:url)}
    let p=Process(),out=Pipe();p.executableURL=URL(fileURLWithPath:"/usr/bin/env");p.arguments=["sha256sum",url.path];p.standardOutput=out;try p.run();p.waitUntilExit()
    guard p.terminationStatus==0,let line=String(data:out.fileHandleForReading.readDataToEndOfFile(),encoding:.utf8),let hash=line.split(separator:" ").first else{throw CityTowerMaterialError.invalidPayload};return String(hash)
}
private struct Witness:Decodable {
    struct Env:Decodable{let clock,reach,horizonRange,abyss:Float,storm,squall,zenith,haze,accent:[Float]}
    struct Row:Decodable{let serial,ordinal,kind:Int,pixel:[Int],position,normal,tile,wall,wallAA,inkAA,paint,camera,textureRGBA,textureUV,expected:[Float],distance,rim:Float}
    let sourceShader:String,uniforms:Env,rows:[Row]
}
private func v3(_ a:[Float])->SIMD3<Float>{require(a.count==3,"vec3");return .init(a[0],a[1],a[2])}
private func v2(_ a:[Float])->SIMD2<Float>{require(a.count==2,"vec2");return .init(a[0],a[1])}
private func v4(_ a:[Float])->SIMD4<Float>{require(a.count==4,"vec4");return .init(a[0],a[1],a[2],a[3])}
private func delta(_ a:SIMD4<Float>,_ b:SIMD4<Float>)->Float{let x=a-b;return max(abs(x.x),abs(x.y),abs(x.z),abs(x.w))}
private func delta2(_ a:SIMD2<Float>,_ b:SIMD2<Float>)->Float{let x=a-b;return max(abs(x.x),abs(x.y))}
private func input(_ r:Witness.Row,_ u:Witness.Env,kind:Int?=nil,abyss:Float?=nil,rain:Float?=nil,mist:Float?=nil,squall:Float?=nil,distance:Float?=nil,tile:SIMD2<Float>?=nil,paint:SIMD3<Float>?=nil)->CityTowerStockMaterialInput {
    .init(kind:kind ?? r.kind,position:v3(r.position),normal:v3(r.normal),paint:paint ?? v3(r.paint),camera:v3(r.camera),tile:tile ?? v2(r.tile),wall:v2(r.wall),wallAA:v2(r.wallAA),inkAA:v2(r.inkAA),distance:distance ?? r.distance,rim:r.rim,zenith:v3(u.zenith),haze:v3(u.haze),accent:v3(u.accent),clock:u.clock,reach:u.reach,abyss:abyss ?? u.abyss,rain:rain ?? u.storm[1],mist:mist ?? u.storm[2],squall:squall ?? u.squall[0])
}
@main struct Check {
    static func main()throws {
        require(CommandLine.arguments.count==3,"arguments: receipt, generated folder")
        let receipt=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])),dir=URL(fileURLWithPath:CommandLine.arguments[2],isDirectory:true)
        func bytes(_ name:String)throws->Data{try Data(contentsOf:dir.appendingPathComponent(name))}
        let rough=try bytes("rough.rgba"),ads=try bytes("adverts.rgba"),stores=try bytes("stores.rgba")
        let pack=try CityTowerMaterialTextureSet.decodeForHost(receipt:receipt,rough:rough,adverts:ads,stores:stores,digest:digest)
        require(pack.payloadByteCount==CityTowerMaterialTextureSet.totalBytes,"bounded payload")
        let witness=try JSONDecoder().decode(Witness.self,from:bytes("gles-probes.json"));require(witness.sourceShader==pack.receipt.fragmentShaderSHA256,"oracle source mismatch")
        let u=witness.uniforms;require(witness.rows.count==3234,"all source triangles")
        var counts=[Int:Int](),maximum=[Int:Float](),textureMax:Float=0,quantizedMax:Float=0,addressMax:Float=0,orientationWrong=0,plainPaintWrong=0,door=0,upper=0,roof=0,seen=Set<String>()
        for r in witness.rows {
            require([428,477].contains(r.serial)&&r.ordinal%3==0&&r.pixel.count==2,"source triangle identity")
            require(seen.insert("\(r.serial):\(r.ordinal):\(r.pixel)").inserted,"unique actual probe")
            let v=input(r,u),binding=try CityTowerStockMaterial.address(v,purpose:.sourceWitness)
            if r.kind==1 {if abs(v.normal.y)>=0.5{roof += 1}else if v.position.y>=0.16 && v.position.y<4.32{door += 1}else{upper += 1}}
            let tex:SIMD4<Float>?
            if let b=binding {
                let uvError=delta2(b.uv,v2(r.textureUV));addressMax=max(addressMax,uvError)
                require(uvError<=0.000002,"source UV mismatch \(r.serial)/\(r.ordinal)/\(r.kind)")
                let raw=v4(r.textureRGBA),sample=try pack.sampleLOD0(b.texture,uv:v2(r.textureUV),purpose:.sourceWitness)
                let distance=delta(sample,raw);textureMax=max(textureMax,distance)
                // Named GLES's RGBA8 bilinear interpolation: independently
                // quantize the sample fractions to an eight-bit grid; allow
                // one raw channel level for the two filtering rounds. The
                // unquantized ideal is separately compared via a per-sample
                // triangular bound, not a loosened generic color tolerance.
                let quantized=try pack.sampleQuantizedFractionsForHost(b.texture,uv:v2(r.textureUV)),qd=delta(quantized,raw)
                quantizedMax=max(quantizedMax,qd)
                require(qd<=1/255+0.000002 && distance<=delta(sample,quantized)+1/255+0.000002,"source payload sample mismatch \(r.kind) ideal=\(distance) quantized=\(qd)")
                tex=raw
                if b.texture != .rough {
                    let flipped=try pack.sampleLOD0(b.texture,uv:SIMD2(b.uv.x,1-b.uv.y),purpose:.sourceWitness)
                    if delta(flipped,raw)>0.05{orientationWrong += 1}
                    if delta(SIMD4(v.paint.x,v.paint.y,v.paint.z,1),raw)>0.05{plainPaintWrong += 1}
                }
            }else {require(r.textureRGBA==[0,0,0,0]&&r.textureUV==[0,0],"nontexture source lane sampled texture");tex=nil}
            let actual=try CityTowerStockMaterial.evaluate(v,sourceSample:tex,purpose:.sourceWitness),expected=v4(r.expected)
            let d=delta(actual,expected);maximum[r.kind]=max(maximum[r.kind] ?? 0,d);counts[r.kind,default:0]+=1
            // Near dry scalar only: all hardware sampling inputs above are
            // measured and independent; no room for a different facade.
            if d>0.000002 {fail("source color \(r.serial)/\(r.ordinal)/\(r.pixel) kind \(r.kind) delta=\(d) actual=\(actual) expected=\(expected)")}
            refusing("native draw kind \(r.kind)"){_ = try CityTowerStockMaterial.address(v,purpose:.nativeDraw)}
        }
        require(counts==[0:1512,1:180,2:1080,4:432,15:12,19:6,22:12]&&door>0&&upper>0&&roof>0&&orientationWrong>10&&plainPaintWrong>10,"all real material branches and wrong-profile counterexamples")
        // Bounded immutable data and semantic metadata negative controls.
        var rejected=0
        func reject(_ name:String,_ fn:()throws->Void){refusing(name,fn);rejected += 1}
        func load(_ r:Data,_ a:Data=ads,_ s:Data=stores,_ n:Data=rough,structure:Bool=false)throws {
            if structure{_ = try CityTowerMaterialTextureSet.structureForHost(receipt:r,rough:n,adverts:a,stores:s,digest:digest)}
            else{_ = try CityTowerMaterialTextureSet.decodeForHost(receipt:r,rough:n,adverts:a,stores:s,digest:digest)}
        }
        func changed(_ fn:(inout [String:Any])->Void)throws->Data{var o=try JSONSerialization.jsonObject(with:receipt) as! [String:Any];fn(&o);return try JSONSerialization.data(withJSONObject:o,options:[.sortedKeys])}
        reject("truncated adverts"){try load(receipt,ads.dropLast())}
        var damaged=ads;damaged[17]^=1;reject("same-size advert corruption"){try load(receipt,damaged)}
        var wrongRough=rough;wrongRough[100]^=1;reject("different shared rough"){try load(receipt,ads,stores,wrongRough)}
        var wrongRows=Data();for y in (0..<1024).reversed(){wrongRows.append(ads[(y*512*4)..<((y+1)*512*4)])};reject("double-flipped canvas"){try load(receipt,wrongRows)}
        let forged=try changed {o in var t=o["textures"] as! [[String:Any]];t[1]["canonicalSHA256"]=try! digest(damaged);o["textures"]=t}
        reject("forged self hash"){try load(forged,damaged,structure:true)}
        for name in ["sourceRevision","sourceTree","vertexShaderSHA256","fragmentShaderSHA256","colorChunkSHA256","threeWebGLProgramSHA256","threePrefixSHA256","canonicalRows"] {
            let data=try changed{$0[name]="wrong"};reject("wrong \(name)"){try load(data,structure:true)}
        }
        for (field,val) in [("sourceFlipY",false as Any),("wrap","repeat" as Any),("encoding","rgba8-srgb" as Any),("anisotropy",1 as Any),("commandCount",287 as Any),("commandSHA256","wrong" as Any),("width",256 as Any)] {
            let data=try changed{o in var t=o["textures"] as! [[String:Any]];t[1][field]=val;o["textures"]=t};reject("metadata \(field)"){try load(data,structure:true)}
        }
        let noProfile=try changed{o in var p=o["profile"] as! [String:Any];p["qualification"]="browser-exact";o["profile"]=p};reject("forged browser claim"){try load(noProfile,structure:true)}
        let noTexture=try changed{o in var t=o["textures"] as! [[String:Any]];t.removeLast();o["textures"]=t};reject("missing source texture"){try load(noTexture,structure:true)}
        let badKind=try changed{$0["kinds"]=[0,1,2,4,15,19,22,33]};reject("unported kind admitted"){try load(badKind,structure:true)}
        let a=witness.rows.first(where:{$0.kind==15})!,plain=witness.rows.first(where:{$0.kind==0})!
        reject("wet/abyss"){_ = try CityTowerStockMaterial.address(input(a,u,abyss:0.1),purpose:.sourceWitness)}
        reject("rain"){_ = try CityTowerStockMaterial.address(input(a,u,rain:0.1),purpose:.sourceWitness)}
        reject("mist"){_ = try CityTowerStockMaterial.address(input(a,u,mist:0.1),purpose:.sourceWitness)}
        reject("squall"){_ = try CityTowerStockMaterial.address(input(a,u,squall:0.1),purpose:.sourceWitness)}
        reject("distance blend/dissolve"){_ = try CityTowerStockMaterial.address(input(a,u,distance:u.reach*0.23),purpose:.sourceWitness)}
        reject("PC facade relief"){_ = try CityTowerStockMaterial.address(input(a,u,kind:33),purpose:.sourceWitness)}
        reject("unported atlas pass"){_ = try CityTowerStockMaterial.address(input(a,u,kind:40),purpose:.sourceWitness)}
        reject("missing atlas sample"){_ = try CityTowerStockMaterial.evaluate(input(a,u),sourceSample:nil,purpose:.sourceWitness)}
        reject("unexpected atlas sample"){_ = try CityTowerStockMaterial.evaluate(input(plain,u),sourceSample:SIMD4(repeating:1),purpose:.sourceWitness)}
        reject("paint alpha treated as opacity/invalid tint"){_ = try CityTowerStockMaterial.address(input(a,u,paint:SIMD3(1,1,15)),purpose:.sourceWitness)}
        reject("nonfinite position/UV"){_ = try CityTowerStockMaterial.address(input(a,u,tile:SIMD2(.nan,0)),purpose:.sourceWitness)}
        reject("native texture admission"){_ = try pack.sampleLOD0(.adverts,uv:.zero,purpose:.nativeDraw)}
        reject("unbounded sample"){_ = try pack.sampleLOD0(.rough,uv:SIMD2(2000,0),purpose:.sourceWitness)}
        print("CITY_TOWER_MATERIAL_HOST_PASS samples=\(seen.count) kinds=\(counts.sorted{$0.key<$1.key}) maxScalar=\(maximum.sorted{$0.key<$1.key}) maxUV=\(addressMax) maxLOD0Ideal=\(textureMax) maxLOD0Quantized=\(quantizedMax) windows=door:\(door),upper:\(upper),roof:\(roof) flipCounterexamples=\(orientationWrong) plainTintCounterexamples=\(plainPaintWrong) rejected=\(rejected) drawRefusals=\(seen.count) payloadBytes=\(pack.payloadByteCount) browserPixels=false metal=false")
    }
}
