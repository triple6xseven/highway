import Foundation
@main enum HighwayLiteralABIHostChecks {
    typealias D=HighwayFullSceneFixtureDriver;typealias A=NativeHighwayLiteralShaderABI;typealias Value=NativeHighwayFullVisualFrame.Value
    struct StockExpected:Decodable{struct Shadow:Decodable{let visible:Bool,matrix:[Double],shade:Double?};let chassis,shell,optics:[Double],wheels:[[Double]],heroVisible:Bool;let shadow,airShadow:Shadow}
    struct SourceFrame:Decodable{let id:String,roadUniforms:[String:Value],stockUniforms:[String:[String:Value]],stock:StockExpected;let camera: D.ExpectedCamera;let clock,station:Double;let packets:[D.ExpectedBatch]}
    struct Source:Decodable{let frames:[SourceFrame]}
    struct Horizon:Decodable{struct Frame:Decodable{struct Sun:Decodable{let visible:Bool,position:[Double],radius:Double};let id:String,sky,solarDirection:[Double],ridges:[[Double]],sun:Sun};let frames:[Frame]}
    struct SourceMaterials:Decodable{struct Mesh:Decodable{struct Material:Decodable{let color:[Double]?};let id:String,material:Material};let meshes:[Mesh]}
    static let I:[Double]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    static func matrix(_ p:[Double],_ scale:Double=1)->[Double]{[scale,0,0,0,0,scale,0,0,0,0,scale,0,p[0],p[1],p[2],1]}
    static func multiply(_ a:[Double],_ b:[Double])->[Double]{var result=[Double]();for col in 0..<4{for row in 0..<4{let x=a[row]*b[col*4];let y=a[row+4]*b[col*4+1];let z=a[row+8]*b[col*4+2];let w=a[row+12]*b[col*4+3];result.append(((x+y)+z)+w)}};return result}
    static func sourceValues(_ f:SourceFrame,_ e:D.Frame,_ h:Horizon.Frame,_ id:String,_ material:[Double]?)throws->[String:Value] {
        var model=I,u=[String:Value]();switch id{case "stock.body":model=f.stock.shell;case "stock.optics":model=f.stock.optics;case "stock.closeWheel":model=f.stock.chassis;case "stock.shadow":model=f.stock.shadow.matrix;case "stock.airShadow":model=f.stock.airShadow.matrix;case "ridge0":model=matrix(h.ridges[0]);case "ridge1":model=matrix(h.ridges[1]);case "sky":model=matrix(h.sky);case "sun":model=matrix(h.sun.position,h.sun.radius);default:break}
        u=["modelMatrix":.vector(model),"modelViewMatrix":.vector(multiply(f.camera.viewInverse,model)),"projectionMatrix":.vector(f.camera.projection),"viewMatrix":.vector(f.camera.viewInverse),"cameraPosition":.vector(f.camera.position),"hwRenderHeight":.number(Double(e.height)),"diffuse":.vector(material ?? [1,1,1]),"opacity":.number(1),"clock":.number(f.clock)]
        if id=="road" || A.horizonIDs.contains(id){u.merge(f.roadUniforms){_,v in v};u.merge(["storm":.vector([0,0,0,0]),"pcAerialFx":.number(0),"pcVisualSun":.vector(h.solarDirection),"pcCloudTravel":.number(f.station)]){_,v in v}}
        else if id=="stock.body" || id=="stock.closeWheel" || id=="stock.optics"{u.merge(f.stockUniforms[id=="stock.body" ? "body":id=="stock.closeWheel" ? "wheel":"optics"]!){_,v in v}}
        else if id=="stock.airShadow"{u["shade"] = .number(f.stock.airShadow.shade!)}
        else if let p=f.packets.first(where:{$0.id==id}){u.merge(p.uniforms){_,v in v}}
        return u
    }
    static func main()throws {
        let a=CommandLine.arguments,root=URL(fileURLWithPath:a[1]),stock=URL(fileURLWithPath:a[2]),camera=URL(fileURLWithPath:a[3]),tape=URL(fileURLWithPath:a[4]),plaza=URL(fileURLWithPath:a[5]),shader=try Data(contentsOf:URL(fileURLWithPath:a[9])),scenery=try Data(contentsOf:URL(fileURLWithPath:a[10])),extra=try Data(contentsOf:URL(fileURLWithPath:a[11])),horizon=URL(fileURLWithPath:a[12]),decoder=JSONDecoder()
        let raw=try decoder.decode(Source.self,from:Data(contentsOf:root.appendingPathComponent("FRAMES.json"))),h=try decoder.decode(Horizon.self,from:Data(contentsOf:horizon)),materials=try decoder.decode(SourceMaterials.self,from:Data(contentsOf:root.appendingPathComponent("MANIFEST.json"))),expected=Dictionary(uniqueKeysWithValues:raw.frames.map{($0.id,$0)}),horizonBy=Dictionary(uniqueKeysWithValues:h.frames.map{($0.id,$0)}),materialBy=Dictionary(uniqueKeysWithValues:materials.meshes.map{($0.id,$0.material)})
        let catalog=try A(shaderCatalog:shader,sceneryCatalog:scenery,extraCatalog:extra,sha256:{ $0==shader ? a[13]:$0==scenery ? a[14]:$0==extra ? a[15]:"" });do{_=try A(shaderCatalog:shader+Data([0]),sceneryCatalog:scenery,extraCatalog:extra,sha256:{ _ in "bad" });throw D.Failure(description:"wrong shader catalog admitted")}catch A.Fault.sourceIdentity{}
        let desc=try Data(contentsOf:plaza),shell=try Data(contentsOf:stock.appendingPathComponent("data/eb96fa8630d0899131b116bbf49363eab1f24f532a3f4648f946607f39755378.bin")),wheel=try Data(contentsOf:stock.appendingPathComponent("data/e93fe5294141ddfd5897f3c0577561f9d06b7a940619a35523168e7b72ffb3ae.bin"));var frames=0,draws=0,numerics=0,maxDelta=0.0,bitExact=0,textureReceipts=0,actualIDs=Set<String>(),oldOwner:NativeHighwayVisualDomain?,oldFrame:NativeHighwayFullVisualFrame?
        try D.run(sceneRoot:root,stockRoot:stock,cameraFile:camera,source:tape,plazaFile:plaza,sha256:{ $0==shell ? a[6]:$0==wheel ? a[7]:$0==desc ? a[8]:"" }){ owner,p,e in
            let x=expected[e.id]!,h=horizonBy[e.id]!,list=try catalog.draws(owner:owner,frame:p);oldOwner=owner;oldFrame=p;frames+=1;draws+=list.count
            let expectedIDs=Set(x.packets.filter{$0.count>0}.map(\.id)).union(["road","ridge0","ridge1","sky","sea"]).union(h.sun.visible ? ["sun"]:[]).union(x.stock.heroVisible ? ["stock.body","stock.closeWheel","stock.optics"]:[]).union(x.stock.shadow.visible ? ["stock.shadow"]:[]).union(x.stock.airShadow.visible ? ["stock.airShadow"]:[])
            try D.require(Set(list.map(\.id))==expectedIDs && list.count==expectedIDs.count,e.id+" actual source draw identity")
            for d in list{
                actualIDs.insert(d.id);let program=catalog.programs[d.id]!,w=try sourceValues(x,e,h,d.id,materialBy[d.id]?.color)
                for (encoded,stage) in [(d.vertex,program.stages["V"]!),(d.fragment,program.stages["F"]!)]{
                    if let block=stage.uniformBlocks.first{let bytes=encoded.bytes!;try D.require(bytes.count==(block.size+15)&(~15),e.id+" original std140 size")
                        for m in block.members{guard let x=w[m.name]else{throw D.Failure(description:e.id+" \(d.id) missing actual source member \(m.name)")};let expected:[Double];switch x{case .number(let n):expected=[n];case .vector(let a):expected=a;default:throw D.Failure(description:e.id+" actual numeric source member \(m.name)")};let components=m.type=="mat4" ? 16:m.type=="vec4" ? 4:m.type=="vec3" ? 3:m.type=="vec2" ? 2:1,stride=m.array_stride ?? components*4,count=m.array?.first ?? 1;try D.require(expected.count==count*components,e.id+" source member shape")
                            for i in 0..<count{for k in 0..<components{let offset=m.offset+i*stride+k*4,actual=bytes.withUnsafeBytes{Float(bitPattern:UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:offset,as:UInt32.self)))},want=Float(expected[i*components+k]),delta=abs(Double(actual)-Double(want));try D.require(delta<=max(2e-5,abs(Double(want))*2e-7),e.id+" \(d.id).\(m.name) actual \(actual) source \(want)");maxDelta=max(maxDelta,delta);numerics+=1;if actual.bitPattern==want.bitPattern{bitExact+=1}}}
                        }
                    }else{try D.require(encoded.bytes==nil,e.id+" no original block")}
                    for b in stage.bindings where b.kind=="texture"{guard let v=w[b.name],let t=encoded.textures[b.index]else{throw D.Failure(description:e.id+" missing source texture \(b.name)")};switch v{case .none:try D.require(t == .empty,e.id+" source empty texture");case .texture(let id):if b.name=="plateFont"{try D.require(t == .stockPlate && id.hasPrefix("texture-"),e.id+" common earlier authentic original source plate, explicit font difference")}else{try D.require(t==(id==NativeHighwayFullVisualFrame.Textures.rough ? .rough:id==NativeHighwayFullVisualFrame.Textures.letters ? .letters:.plaza),e.id+" original texture identity")};default:throw D.Failure(description:"bad actual texture")};textureReceipts+=1}
                }
            }
        }
        guard let oldOwner,let oldFrame else{throw D.Failure(description:"missing old actual packet")};do{_=try catalog.draws(owner:oldOwner,frame:oldFrame);throw D.Failure(description:"stale packet admitted")}catch NativeHighwayVisualDomain.Fault.staleFrame{}
        try D.require(frames==54 && actualIDs.count==46 && numerics>0 && textureReceipts>0,"actual original static MSL input ABI scope")
        print("FREE_RIDE_ACTUAL_NATIVE_LITERAL_MSL_ABI_HOST_PASS",frames,"draws",draws,"active",actualIDs.count,"numeric",numerics,"bitExact",bitExact,"max",maxDelta,"texture receipts",textureReceipts,"stale packet refused","Metal=false actualStage=false productActivation=false")
    }
}
