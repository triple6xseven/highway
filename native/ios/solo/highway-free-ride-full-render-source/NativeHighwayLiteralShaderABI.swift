import Foundation

/// Ahead-of-time original GLSL -> static Metal ABI. The catalog is only
/// a shader/fetch contract; actual drawing uses one existing scoped visual
/// owner and the existing R4 physics/camera/stock owner. No frame clock,
/// alternative simulation, WebView, runtime shader source or offer authority.
struct NativeHighwayLiteralShaderABI {
    enum Fault:Error{case sourceIdentity,scope,uniform(String),attribute(String),texture(String),material}
    typealias Value=NativeHighwayFullVisualFrame.Value
    struct Program:Decodable {
        struct Stage:Decodable {
            struct Attr:Decodable{let name,semantic,type:String;let location:Int}
            struct Member:Decodable{let name,type:String;let offset:Int;let array:[Int]?,array_stride,matrix_stride:Int?}
            struct Block:Decodable{let name:String,size,binding:Int;let members:[Member]}
            struct Binding:Decodable{let name,kind:String;let index:Int}
            let path,sha256,entry:String;let attributes:[Attr],bindings:[Binding],uniformBlocks:[Block]
        }
        let id,sourceVertexSHA256,sourceFragmentSHA256:String;let stages:[String:Stage]
    }
    struct Wire:Decodable {let schema:Int,sourceRevision,sourceThree:String;let programs:[Program]}
    struct Material {let color:[Double]?;let transparent,depthWrite,depthTest:Bool;let order,side,blending,blendSrc,blendDst:Int}
    struct Extra:Decodable {
        struct Mesh:Decodable {
            struct Source:Decodable{let color:[Double]?;let transparent,depthWrite,depthTest:Bool;let side,blending,blendSrc,blendDst:Int}
            let id:String;let sourceMaterial:Source
        }
        let format,sourceRevision,sourceTree:String;let schema:Int;let meshes:[Mesh]
    }
    struct EncodedStage {let entry:String,bytes:Data?;let textures:[Int:TextureBinding],samplers:[Int:TextureBinding]}
    enum TextureBinding:Hashable {case rough,letters,plaza,stockPlate,empty}
    struct Draw {let id:String,model:[Double],instances:Int;let batch:NativeHighwayVisualDomain.Batch?;let wheels:[[Double]]?;let vertex,fragment:EncodedStage;let material:Material;let range:NativeHighwayHorizonVisual.Range?}
    static let sourceRevision="2bb35b1ea71b80acae63d5effbf8e616adc08274",catalogDigest="4b1d47171e7c3c3da8bb33c370120b0d17468211f1891040a8a9f9fde3cdd8e0",extraDigest="8b8863fe1ced665d86644678c1efb0bbc2e2357cc73078863b5dc6fcc96a23a0"
    static let stockIDs=["stock.body","stock.closeWheel","stock.optics","stock.shadow","stock.airShadow"],horizonIDs=["ridge0","ridge1","sky","sun","sea"]
    let programs:[String:Program],materials:[String:Material]
    init(shaderCatalog:Data,sceneryCatalog:Data,extraCatalog:Data,sha256:(Data)->String)throws {
        guard sha256(shaderCatalog)==Self.catalogDigest,sha256(extraCatalog)==Self.extraDigest else{throw Fault.sourceIdentity}
        let j=try JSONDecoder().decode(Wire.self,from:shaderCatalog),base=try SoloHighwaySceneryCatalog.checked(sceneryCatalog,sha256:sha256),extra=try JSONDecoder().decode(Extra.self,from:extraCatalog),ids=NativeHighwayVisualDomain.allIDs+Self.stockIDs+["road"]+Self.horizonIDs
        guard j.schema==1,j.sourceRevision==Self.sourceRevision,j.sourceThree=="187",j.programs.map(\.id)==ids,extra.schema==1,extra.sourceRevision==Self.sourceRevision,extra.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",extra.meshes.map(\.id)==Array(NativeHighwayVisualDomain.allIDs.suffix(6)) else{throw Fault.sourceIdentity}
        var materials=[String:Material]();for m in base.meshes{let s=m.material;materials[m.id] = .init(color:s.color,transparent:s.transparent,depthWrite:s.depthWrite,depthTest:s.depthTest,order:m.renderOrder,side:s.side,blending:s.blending,blendSrc:s.blendSrc,blendDst:s.blendDst)}
        for m in extra.meshes{let s=m.sourceMaterial;materials[m.id] = .init(color:s.color,transparent:s.transparent,depthWrite:s.depthWrite,depthTest:s.depthTest,order:m.id=="npc.shadow" ? -2:0,side:s.side,blending:s.blending,blendSrc:s.blendSrc,blendDst:s.blendDst)}
        func set(_ id:String,_ order:Int=0,_ side:Int=2,_ transparent:Bool=false,_ depthWrite:Bool=true,_ blend:Int=1){materials[id] = .init(color:nil,transparent:transparent,depthWrite:depthWrite,depthTest:true,order:order,side:side,blending:blend,blendSrc:blend==5 ? 201:204,blendDst:205)}
        set("stock.body",-2);set("stock.closeWheel",-1);set("stock.optics",0,0,true,false,5);set("stock.shadow",-2,0,true,false);set("stock.airShadow",-2,0,true,false);set("road");set("ridge0");set("ridge1");set("sky",90,1,false,false);set("sun",0,0);set("sea")
        for p in j.programs{guard Set(p.stages.keys)==Set(["V","F"]),SoloHighwaySceneryCatalog.isDigest(p.sourceVertexSHA256),SoloHighwaySceneryCatalog.isDigest(p.sourceFragmentSHA256),materials[p.id] != nil else{throw Fault.sourceIdentity};for (kind,s) in p.stages{guard SoloHighwaySceneryCatalog.isDigest(s.sha256),s.entry.hasPrefix("hwOriginal_"),s.path.hasSuffix(".metal"),s.uniformBlocks.count<=1,s.uniformBlocks.allSatisfy({$0.binding==0 && $0.size>0 && $0.size<=576}),Set(s.attributes.map(\.location)).count==s.attributes.count,s.attributes.allSatisfy({kind=="V" && (0...16).contains($0.location)}) else{throw Fault.sourceIdentity};for b in s.bindings{guard ["buffer","texture","sampler"].contains(b.kind),b.index>=0,b.index<8 else{throw Fault.sourceIdentity}}}}
        self.programs=Dictionary(uniqueKeysWithValues:j.programs.map{($0.id,$0)});self.materials=materials
    }
    private static let identity:[Double]=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    private static func model(_ p:[Double],_ scale:Double=1)->[Double]{[scale,0,0,0,0,scale,0,0,0,0,scale,0,p[0],p[1],p[2],1]}
    static func originalValues(_ frame:NativeHighwayFullVisualFrame,id:String,material:Material)throws->[String:Value] {
        let v=frame.visual,s=v.station,u=frame.road,wet=v.atmosphere.sea,magic=v.atmosphere.magic;var m=Self.identity,values=[String:Value]()
        switch id {
        case "stock.body","stock.optics":m=frame.stock.shell
        case "stock.closeWheel":m=frame.stock.chassis
        case "stock.shadow":m=frame.stock.shadow.matrix
        case "stock.airShadow":m=frame.stock.airShadow.matrix
        case "ridge0":m=Self.model(frame.horizon.ridges[0])
        case "ridge1":m=Self.model(frame.horizon.ridges[1])
        case "sky":m=Self.model(frame.horizon.sky)
        case "sun":m=Self.model(frame.horizon.sunPosition,frame.horizon.sunRadius)
        default:break
        }
        values=["modelMatrix":.vector(m),"modelViewMatrix":.vector(NativeHighwayStockVisual.multiply(frame.camera.viewInverse,m)),"projectionMatrix":.vector(frame.camera.projection),"viewMatrix":.vector(frame.camera.viewInverse),"cameraPosition":.vector(frame.camera.position),"isOrthographic":.bool(false),"hwRenderHeight":.number(Double(frame.height)),"diffuse":.vector(material.color ?? [1,1,1]),"opacity":.number(1),"clock":.number(v.presentation.clock)]
        func add(_ x:[String:Value]){values.merge(x){_,new in new}}
        if id=="road" || Self.horizonIDs.contains(id){
            add(["submerged":.number(wet),"magic":.number(magic),"dusk":.number(u.atmos[2]),"nitro":.number(u.atmos[3]),"dream":.number(frame.dream),"finishIn":.number(-200),"detail":.number(v.presentation.detail),"lift":.number(frame.camera.cameraAir),"wide":.number(1),"fullMirror":.number(1),"storm":.vector([0,0,0,0]),"horizon":.number(frame.camera.sourceHorizon),"sun":.number(frame.camera.sun),"scale":.number(frame.camera.scale),"aspect":.number(v.presentation.aspect),"distanceM":.number(u.route[0]),"run":.number(u.route[1]),"flow":.number(v.presentation.flow),"resolution":.vector([Double(frame.width),Double(frame.height)]),"tail":.vector(Array(u.tail.prefix(3))),"lampOrigin":.vector(u.lampOrigin),"lampSpread":.vector(Array(u.lampSpread.prefix(3))),"horizonColor":.vector(Array(u.horizonColor.prefix(3))),"roadRange":.number(u.quality[1]),"valleyRange":.number(335),"circuit":.number(0),"lapPosition":.number(s.truncatingRemainder(dividingBy:1680)),"direction":.number(1),"passRoad":.number(0),"plaza":.number(u.route[2]),"eclipseStation":.number(0),"eclipseDirection":.number(1),"passPaint":.number(0),"musicPulse":.number(0),"pcAerialFx":.number(0),"pcVisualSun":.vector(frame.horizon.solarDirection),"pcCloudTravel":.number(s),"rough":.texture(NativeHighwayFullVisualFrame.Textures.rough)])
        }else if Self.stockIDs.contains(id){
            add(["paintColor":.vector(frame.stockPaint),"rimColor":.vector(frame.stockRim),"stripe":.number(0),"signs":.vector(frame.glyphs),"plateLength":.number(Double(frame.plateLength)),"plateFont":.texture("originalSourceFleetPlateAlpha"),"paneRain":.number(0),"inked":.number(0),"printMap":Value.none,"braking":.number(frame.brake),"coverage":.vector([0,1]),"passRoad":.number(0),"abyss":.number(0),"tideTime":.number(0),"tideMap":Value.none,"submerged":.number(wet),"distanceM":.number(u.route[0]),"detail":.number(v.presentation.detail),"fogColor":.vector(frame.fogColor),"fogNear":.number(frame.fogNear),"fogFar":.number(frame.fogFar),"echo":.number(0),"shade":.number(frame.stock.airShadow.shade)])
        }else{
            add(try frame.sourceMaterialInputs(for:id));if id.hasPrefix("npc.shape"){values["tideMap"] = Value.none}
        };return values
    }
    static func pack(_ stage:Program.Stage,_ values:[String:Value],textures:NativeHighwayFullVisualFrame.Textures)throws->EncodedStage {
        var bytes:Data?;if let block=stage.uniformBlocks.first{
            var data=Data(count:(block.size+15)&(~15));for m in block.members{guard let x=values[m.name]else{throw Fault.uniform(m.name)};let v:[Double];switch x{case .number(let n):v=[n];case .vector(let a):v=a;default:throw Fault.uniform(m.name)}
                let components:Int;switch m.type{case "float":components=1;case "vec2":components=2;case "vec3":components=3;case "vec4":components=4;case "mat4":components=16;default:throw Fault.uniform(m.name)}
                let count=m.array?.first ?? 1,stride=m.array_stride ?? components*4;guard (m.array == nil || m.array==[8] && m.name=="signs" && m.array_stride==16),m.type != "mat4" || m.matrix_stride==16,v.count==count*components,v.allSatisfy(\.isFinite),m.offset>=0,m.offset+(count-1)*stride+components*4<=data.count else{throw Fault.uniform(m.name)}
                for i in 0..<count{let f=Array(v[(i*components)..<((i+1)*components)]).map(Float.init);guard f.allSatisfy(\.isFinite) else{throw Fault.uniform(m.name)};f.withUnsafeBytes{b in data.replaceSubrange((m.offset+i*stride)..<(m.offset+i*stride+components*4),with:b)}}
            };bytes=data
        }
        var bound=[String:TextureBinding](),tex=[Int:TextureBinding](),samplers=[Int:TextureBinding]();for b in stage.bindings where b.kind=="texture"{guard let value=values[b.name] else{throw Fault.texture(b.name)};let q:TextureBinding;switch value{case .none:q = .empty;case .texture(let id):if id==NativeHighwayFullVisualFrame.Textures.rough{q = .rough}else if id==NativeHighwayFullVisualFrame.Textures.letters{q = .letters}else if id==textures.plaza{q = .plaza}else if id=="originalSourceFleetPlateAlpha"{q = .stockPlate}else{throw Fault.texture(id)};default:throw Fault.texture(b.name)};guard tex[b.index]==nil else{throw Fault.texture(b.name)};bound[b.name]=q;tex[b.index]=q}
        for b in stage.bindings where b.kind=="sampler"{guard b.name.hasSuffix("Smplr"),let q=bound[String(b.name.dropLast(5))],samplers[b.index]==nil else{throw Fault.texture(b.name)};samplers[b.index]=q};return .init(entry:stage.entry,bytes:bytes,textures:tex,samplers:samplers)
    }
    func draws(owner:NativeHighwayVisualDomain,frame:NativeHighwayFullVisualFrame)throws->[Draw] {
        try owner.validateForEncoding(frame.visual);let s=frame.stock;var ids=[String]();if s.heroVisible{ids += ["stock.body","stock.closeWheel"]};ids += ["ridge0","ridge1"];if frame.horizon.sunVisible{ids.append("sun")};ids += ["sea","road"]
        let active=NativeHighwayVisualDomain.allIDs.filter{(frame.visual.batches[$0]?.count ?? 0)>0};ids += active.filter{!materials[$0]!.transparent};ids.append("sky")
        var transparent=active.filter{materials[$0]!.transparent};if s.shadow.visible{transparent.append("stock.shadow")};if s.airShadow.visible{transparent.append("stock.airShadow")};if s.heroVisible{transparent.append("stock.optics")};let ranked=transparent.enumerated().sorted{let a=materials[$0.element]!.order,b=materials[$1.element]!.order;return a==b ? $0.offset<$1.offset:a<b};ids += ranked.map(\.element)
        return try ids.map{id in guard let program=programs[id],let material=materials[id],let vs=program.stages["V"],let fs=program.stages["F"]else{throw Fault.sourceIdentity};let values=try Self.originalValues(frame,id:id,material:material),batch=frame.visual.batches[id],wheels=id=="stock.closeWheel" ? s.wheels:nil,n=batch?.count ?? (wheels?.count ?? 1);guard n>0,case .vector(let model)=values["modelMatrix"] else{throw Fault.scope};return .init(id:id,model:model,instances:n,batch:batch,wheels:wheels,vertex:try Self.pack(vs,values,textures:frame.textures),fragment:try Self.pack(fs,values,textures:frame.textures),material:material,range:id=="sea" ? frame.horizon.seaRange:nil)}
    }
}
