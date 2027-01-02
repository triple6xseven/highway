#if HIGHWAY_NATIVE_BASSLINE_ROUTE && HIGHWAY_PRIVATE_BASSLINE_QUIET_VISUAL_WITNESS
import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
/// Authenticated, local-only, schema4 visual resource component. There is no
/// audio provider, analyser, playlist, recording, model or public route owner.
/// Source material tags are not wetness or physical/flight authority.
struct BasslineQuietVisualResources {
    enum Fault:Error{case refused(String)}
    struct Span:Decodable{let offset,byteLength,count,stride:Int;let sha256:String;let arrayType:String?,itemSize:Int?,normalized:Bool?}
    struct Body:Decodable{let vertices,signal,indices,windows:Span}
    struct Halo:Decodable{let points,windows:Span}
    struct Section:Decodable{let index,first,end:Int;let center:[Double];let body:Body;let halos:Halo}
    struct Far:Decodable{struct Material:Decodable{let sourceAnchorCount,foldNonzeroVertices,mixedTagTriangles:Int;let sourceTagHistogram:[String:Int];let depthWrite,depthTest,transparent,forceSinglePass,actualAudioInput:Bool;let renderOrder:Int;let alphaFade:[Double]};let vertices,fold,indices:Span;let material:Material;let vertexLayout,sourceAnchorKind:String}
    struct Scene:Decodable{struct Route:Decodable{let id:String;let index,direction,layout:Int;let halfWidth,length:Double;let lapTranslation:[Double]};struct Binary:Decodable{let filename,magic,sha256:String;let byteLength,headerBytes:Int};struct Skyline:Decodable{let sourceVisible,packed:Bool};let schemaVersion:Int;let sourceRevision,sourceTree:String;let route:Route;let binary:Binary;let sections:[Section];let bodySignalHistogram:[String:Int];let skyline:Skyline;let far:Far;let visualOnly,actualAudioInput:Bool}
    struct Pack:Decodable{let headerVersion,byteLength,vertices,indices,triangles:Int;let file,sha256:String;let order:[String];let attributes:[String:Span];let index:Span}
    struct CityObservation:Decodable{let i,id,lod,cycle:Int;let visible:Bool;let worldAnchor:[Double];let matrix:[Double]?}
    struct CityView:Decodable{let station,detail,nearReach:Double;let observed:[CityObservation]}
    struct City:Decodable{let sourceVisualAssetSHA:String;let sourceSites:[[Double]];let sourceViews:[CityView];let sourceLoadLocalOnly:Bool}
    struct AtelierAnchor:Decodable{let kind:String;let s,x,side,scale,radius:Double;let i:Int}
    struct AtelierPose:Decodable,Equatable{let seat,basis:[Float]}
    struct AtelierRow:Decodable{let kind:String;let instances:Int;let expected:[AtelierPose]}
    struct AtelierView:Decodable{let station,detail,reach:Double;let rows:[AtelierRow]}
    struct Kinetic:Decodable{let anchors:[AtelierAnchor];let sourceInstanceViews:[AtelierView];let sourceVertices,sourceTriangles:Int;let minimumHorizontalEnvelopeClearance:Double}
    struct Meter:Decodable{struct Display:Decodable{let s,x,y,z,w,h,d:Double;let first,bins,palette:Int;let kind:String};let displays:[Display];let sourceVertices,sourceTriangles:Int}
    struct Soundfield:Decodable{let sourceVertices,sourceTriangles:Int;let sourceMinClearance:Double;let mutedCreatesMesh,syntheticVisualActiveCreatesMesh,mutedHidesMesh,sourceOwnerReleaseRetiresMesh:Bool}
    struct Layers:Decodable{let visualOnly,actualAudioInput,audioGenerated,externalAudioFetch,allSpectralUniformsZero,visualToggleOnly:Bool;let geometryPacks:[String:Pack];let city:City;let kinetic:Kinetic;let meters:Meter;let soundfield:Soundfield}
    struct ShaderPin:Decodable{let vertex,fragment,vertexSHA,fragmentSHA:String}
    struct Appearance:Decodable{let visualOnly,actualAudioInput,nativeGPU:Bool;let sourceVisualShaderFiles:[String:ShaderPin]}
    struct Counts:Equatable,Codable{let sections,bodyVertices,bodyTriangles,bodyTagged,bodyTagKinds,halos,farVertices,farTriangles,farAnchors,farTagKinds,farNonzeroFold,sceneSpans,auxiliaryPacks,auxiliarySpans,auxiliaryVertices,auxiliaryTriangles:Int}
    let scene:Scene,layers:Layers,counts:Counts
    /// Bytes are immutable, and only the validated source descriptor is exposed
    /// to a future Metal pipeline; it is not an alternate game runtime.
    let payload:Data,auxiliary:[String:Data]
    static let visualPin="fa15a3d0530049443a1667fddce7a576ebaed0537d0501361ad81f126f27dea2"
    static let cityOriginalPin="ef59eda7294819d4bf665c4b9f5885192163aa7d34557968136bcfdc9f4358e7"
    static let expectedPacks:[String:(Int,Int)]=["BasslineMeters":(512,256),"BasslineKinetic":(4780,4800),"BasslineAtelier-tower":(3336,5264),"BasslineAtelier-ribbon":(2892,4992),"BasslineAtelier-crystal":(4524,5764),"BasslineVisualSoundfield":(7200,4800),"BasslineDistrict-0-0":(2590,1438),"BasslineDistrict-0-1":(7652,4508),"BasslineDistrict-1-0":(2740,1622),"BasslineDistrict-1-1":(8838,5146),"BasslineDistrict-2-0":(1109,589),"BasslineDistrict-2-1":(3925,2149)]
    static func require(_ yes:@autoclosure ()->Bool,_ message:String)throws{if !yes(){throw Fault.refused(message)}}
    static func digest(_ d:Data)throws->String {
        #if canImport(CryptoKit)
        return SHA256.hash(data:d).map{String(format:"%02x",$0)}.joined()
        #elseif os(Linux)
        // Host-only independent SHA tool, never a product filesystem action.
        let p=Process(),inpipe=Pipe(),outpipe=Pipe();p.executableURL=URL(fileURLWithPath:"/usr/bin/sha256sum");p.standardInput=inpipe;p.standardOutput=outpipe;try p.run();inpipe.fileHandleForWriting.write(d);try inpipe.fileHandleForWriting.close();let b=outpipe.fileHandleForReading.readDataToEndOfFile();p.waitUntilExit();guard p.terminationStatus==0,let s=String(data:b,encoding:.utf8),s.count>=64 else{throw Fault.refused("host digest")};return String(s.prefix(64))
        #else
        throw Fault.refused("no authenticated SHA256 implementation")
        #endif
    }
    private static func u32(_ b:[UInt8],_ a:Int)->UInt32{UInt32(b[a])|UInt32(b[a+1])<<8|UInt32(b[a+2])<<16|UInt32(b[a+3])<<24}
    private static func u16(_ b:[UInt8],_ a:Int)->UInt16{UInt16(b[a])|UInt16(b[a+1])<<8}
    private static func f32(_ b:[UInt8],_ a:Int)->Float{Float(bitPattern:u32(b,a))}
    private static func header(_ b:[UInt8],magic:String)throws{try require(b.count>=16 && String(bytes:b[0..<8],encoding:.ascii)==magic && u32(b,8)==4 && Int(u32(b,12))==b.count,"schema4 exact header")}
    private struct Cursor {var next=16,spans=0;let bytes:[UInt8];mutating func take(_ s:Span,stride:Int,count:Int?=nil)throws->[UInt8]{
        guard s.offset>=next,s.offset%4==0,s.offset-next<4,s.offset<=bytes.count,s.stride==stride,s.count>=0,s.count<=500_000,s.byteLength==s.count*stride,s.byteLength<=bytes.count-s.offset,(count==nil || s.count==count),bytes[next..<s.offset].allSatisfy({$0==0}) else{throw Fault.refused("descriptor layout")}
        let end=s.offset+s.byteLength,v=Array(bytes[s.offset..<end]);guard try digest(Data(v))==s.sha256 else{throw Fault.refused("descriptor SHA")};next=end;spans+=1;return v
    }}
    private static func indices(_ b:[UInt8],vertices:Int)throws{try require(b.count%6==0 && stride(from:0,to:b.count,by:2).allSatisfy{Int(u16(b,$0))<vertices},"triangle index range")}
    private static func finiteFloats(_ b:[UInt8],stride:Int,components:Int)throws{try require(b.count%stride==0 && Swift.stride(from:0,to:b.count,by:stride).allSatisfy{i in (0..<components).allSatisfy{f32(b,i+4*$0).isFinite}},"finite Float32 source")}
    static func load(root:URL)throws->Self {
        let m=try Data(contentsOf:root.appendingPathComponent("BasslineFullScenery.json")),b=try Data(contentsOf:root.appendingPathComponent("BasslineFullScenery.bin")),visual=try Data(contentsOf:root.appendingPathComponent("BasslineVisualLayers.json")),appearance=try Data(contentsOf:root.appendingPathComponent("BasslineSourceAppearance.json"));guard try digest(m)==BasslineRouteData.manifestPin,try digest(b)==BasslineRouteData.binaryPin,try digest(visual)==visualPin,try digest(appearance)==BasslineRouteData.appearancePin else{throw Fault.refused("exact source manifest / binary / appearance / layer pins")}
        let dec=JSONDecoder(),scene=try dec.decode(Scene.self,from:m),layer=try dec.decode(Layers.self,from:visual),a=try dec.decode(Appearance.self,from:appearance)
        try require(scene.schemaVersion==4 && scene.sourceRevision==BasslineRouteData.sourceRevision && scene.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf" && scene.route.id=="ridge16" && scene.route.index==16 && scene.route.layout==2 && scene.route.direction==1 && scene.route.halfWidth==12.4 && scene.route.length==2400 && scene.binary.magic=="HWBASS04" && scene.binary.filename=="BasslineFullScenery.bin" && scene.binary.byteLength==3419432 && scene.binary.headerBytes==16 && scene.binary.sha256==BasslineRouteData.binaryPin && scene.visualOnly && !scene.actualAudioInput && !scene.skyline.sourceVisible && !scene.skyline.packed,"schema4 exact concrete route")
        try require(layer.visualOnly && !layer.actualAudioInput && !layer.audioGenerated && !layer.externalAudioFetch && layer.allSpectralUniformsZero && layer.visualToggleOnly && a.visualOnly && !a.actualAudioInput && !a.nativeGPU && a.sourceVisualShaderFiles.count==10,"immutable quiet source identity")
        for (n,p) in a.sourceVisualShaderFiles{try require(p.vertex==n+".vertex.glsl" && p.fragment==n+".fragment.glsl","shader identity");for (f,h) in [(p.vertex,p.vertexSHA),(p.fragment,p.fragmentSHA)] {guard try digest(Data(contentsOf:root.appendingPathComponent(f)))==h else{throw Fault.refused("source visual shader pin")}}}
        let bytes=[UInt8](b);try header(bytes,magic:"HWBASS04");var cur=Cursor(bytes:bytes),bv=0,bt=0,halo=0,bodyHist:[String:Int]=[:]
        try require(scene.sections.map(\.index)==Array(0..<20),"source sections")
        for s in scene.sections {try require(s.first==s.index*120 && s.end==s.first+120 && s.center.count==3 && s.center.allSatisfy{$0.isFinite},"section bounds")
            let vertices=try cur.take(s.body.vertices,stride:24),signal=try cur.take(s.body.signal,stride:1,count:s.body.vertices.count),ix=try cur.take(s.body.indices,stride:2),win=try cur.take(s.body.windows,stride:24),hp=try cur.take(s.halos.points,stride:28),hw=try cur.take(s.halos.windows,stride:24)
            try require(s.body.signal.arrayType=="Uint8Array" && s.body.signal.itemSize==1 && s.body.signal.normalized==false,"typed body visual signal")
            try finiteFloats(vertices,stride:24,components:6);try finiteFloats(win,stride:24,components:6);try finiteFloats(hp,stride:28,components:7);try finiteFloats(hw,stride:24,components:6);try indices(ix,vertices:s.body.vertices.count);for x in signal {bodyHist[String(x),default:0]+=1};bv+=s.body.vertices.count;bt+=ix.count/6;halo+=s.halos.points.count
        }
        let f=scene.far,fv=try cur.take(f.vertices,stride:40),fold=try cur.take(f.fold,stride:3,count:f.vertices.count),fix=try cur.take(f.indices,stride:2);try finiteFloats(fv,stride:40,components:10);try indices(fix,vertices:f.vertices.count)
        try require(f.fold.arrayType=="Int8Array" && f.fold.itemSize==3 && f.fold.normalized==true && f.vertexLayout=="10 float32: x,y,z,linearR,linearG,linearB,anchorX,anchorY,anchorZ,packedRegisterBinStationTag" && f.sourceAnchorKind=="anchor xyz per district; fourth word is NOT water, it carries material/register/bin plus station fraction" && f.material.transparent && f.material.forceSinglePass && f.material.depthWrite && f.material.depthTest && f.material.renderOrder == -100 && f.material.alphaFade==[392,505] && !f.material.actualAudioInput,"schema4 typed transparent far")
        var anchors=Set<[UInt32]>(),tags:[String:Int]=[:],foldNonzero=0
        for i in 0..<f.vertices.count{let o=i*40,w=Double(f32(fv,o+36)),kind=Int(floor((w+0.01)*0.0625)),bin=Int(floor(w+0.5))%16;try require((0...3).contains(kind)&&(0...15).contains(bin),"visual register tag");tags["\(kind):\(bin)",default:0]+=1;anchors.insert([u32(fv,o+24),u32(fv,o+28),u32(fv,o+32)]);if fold[(i*3)..<(i*3+3)].contains(where:{$0 != 0}){foldNonzero+=1}}
        for i in stride(from:0,to:fix.count,by:6){let v=(0..<3).map{j->[UInt32] in let o=Int(u16(fix,i+2*j))*40;return [u32(fv,o+24),u32(fv,o+28),u32(fv,o+32),u32(fv,o+36)]};try require(v[0]==v[1] && v[1]==v[2],"far authored per-triangle exact anchor and register")}
        try require(cur.next==b.count && cur.spans==123 && bv==108424&&bt==104340&&halo==64&&bodyHist==scene.bodySignalHistogram&&anchors.count==12&&tags==f.material.sourceTagHistogram&&foldNonzero==144&&f.material.mixedTagTriangles==0&&f.vertices.count==819&&f.indices.count==2970,"source schema4 exact scene counts")
        try require(Set(layer.geometryPacks.keys)==Set(expectedPacks.keys)&&layer.city.sourceLoadLocalOnly&&layer.city.sourceSites.count==12&&layer.city.sourceViews.count==6&&layer.kinetic.anchors.count==30&&layer.kinetic.sourceInstanceViews.count==5&&layer.meters.displays.map(\.s)==[64,664,1364,2012] && !layer.soundfield.mutedCreatesMesh&&layer.soundfield.syntheticVisualActiveCreatesMesh&&layer.soundfield.mutedHidesMesh&&layer.soundfield.sourceOwnerReleaseRetiresMesh,"exact authored auxiliary identities")
        let cityOriginal=try Data(contentsOf:root.appendingPathComponent("BasslineDistricts.original.bin"));guard try digest(cityOriginal)==cityOriginalPin,layer.city.sourceVisualAssetSHA==cityOriginalPin else{throw Fault.refused("local original city visual binary")}
        var data:[String:Data]=[:],spans=0,vertices=0,triangles=0
        for n in expectedPacks.keys.sorted(){let p=layer.geometryPacks[n]!,e=expectedPacks[n]!,d=try Data(contentsOf:root.appendingPathComponent(n+".bin"));guard try digest(d)==p.sha256,p.file==n+".bin",p.headerVersion==4,p.byteLength==d.count,p.vertices==e.0,p.triangles==e.1,p.indices==e.1*3,Set(p.order)==Set(p.attributes.keys),p.order.count==p.attributes.count else{throw Fault.refused("auxiliary immutable file")};var c=Cursor(bytes:[UInt8](d));try header(c.bytes,magic:"HWBVIS04")
            for k in p.order{let s=p.attributes[k]!,item=s.itemSize ?? 0;let base:Int;switch s.arrayType{case "Float32Array":base=4;case "Int16Array","Uint16Array":base=2;case "Int8Array","Uint8Array":base=1;default:throw Fault.refused("typed auxiliary attribute")};try require((1...4).contains(item)&&s.normalized != nil,"attribute descriptor");let v=try c.take(s,stride:base*item,count:p.vertices);if s.arrayType=="Float32Array"{try finiteFloats(v,stride:base*item,components:item)}}
            let ix=try c.take(p.index,stride:2,count:p.indices);try require(p.index.arrayType=="Uint16Array" && p.index.itemSize==1 && p.index.normalized==false && c.next==d.count,"auxiliary complete index") ;try indices(ix,vertices:p.vertices);spans+=c.spans;vertices+=p.vertices;triangles+=p.triangles;data[n]=d
        }
        try require(spans==53,"exact independent auxiliary spans")
        return .init(scene:scene,layers:layer,counts:.init(sections:20,bodyVertices:bv,bodyTriangles:bt,bodyTagged:bv-bodyHist["0",default:0],bodyTagKinds:bodyHist.count,halos:halo,farVertices:f.vertices.count,farTriangles:f.indices.count/3,farAnchors:anchors.count,farTagKinds:tags.count,farNonzeroFold:foldNonzero,sceneSpans:cur.spans,auxiliaryPacks:data.count,auxiliarySpans:spans,auxiliaryVertices:vertices,auxiliaryTriangles:triangles),payload:b,auxiliary:data)
    }
    /// A closed quiet context has no setter or input from an analyser. The
    /// visual-only switch is a separate test material visibility control.
    struct QuietContext:Equatable {let spectralBands=Array(repeating:Float(0),count:16);let energy=SIMD3<Float>.zero,phase=SIMD3<Float>.zero,accent=SIMD3<Float>.zero;let pulse:Float=0,level:Float=0,bass:Float=0;let actualAudio=false;let defaultSoundfieldVisible=false}
    struct CityPlacement:Equatable {let id,index,lod,cycle:Int;let visible:Bool;let world:[Double];let model:[Double]?}
    struct CityPlacementOwner {
        private var near=Array(repeating:false,count:12)
        mutating func update(data:City,route:BasslinePassRoute,eye:SIMD3<Double>,detail:Double)throws->[CityPlacement]{
            let endpoint=try route.point(at:2400,lateral:0),lap=SIMD3(endpoint.x,endpoint.y,endpoint.z),l2=dot(lap,lap),threshold=detail<0.5 ? 112.0:detail<1.5 ? 145.0:164.0
            try require(l2>0 && [eye.x,eye.y,eye.z,detail].allSatisfy{$0.isFinite},"city source eye")
            return try data.sourceSites.enumerated().map{i,m in
                try require(m.count==5 && m.allSatisfy{$0.isFinite},"city site");let p=try route.point(at:m[0],lateral:m[1]),a=SIMD3(p.x,p.y-17,p.z),k=floor(dot(eye-a,lap)/l2+0.5),w=a+lap*k,dx=w.x-eye.x,dz=w.z-eye.z,dd=dx*dx+dz*dz,visible=dd<450*450,angle = -(try route.heading(at:m[0]))+m[3],c=cos(angle)*m[4],s=sin(angle)*m[4]
                if visible{near[i]=dd<pow(threshold+(near[i] ? 24:0),2)}
                let model:[Double]?=visible ? [c,0,-s,0,0,m[4],0,0,s,0,c,0,w.x,w.y,w.z,1]:nil
                return .init(id:Int(m[2]),index:i,lod:near[i] ? 1:0,cycle:Int(k),visible:visible,world:[w.x,w.y,w.z],model:model)
            }
        }
    }
    static func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
    static func atelier(data:Kinetic,route:BasslinePassRoute,eye:SIMD3<Double>,detail:Double)throws->[String:[AtelierPose]] {
        let endpoint=try route.point(at:2400,lateral:0),lap=SIMD3(endpoint.x,endpoint.y,endpoint.z),l2=dot(lap,lap),reach=detail<0.5 ? 102.0:detail<1.5 ? 162.0:196.0
        var result:[String:[AtelierPose]]=["tower":[],"ribbon":[],"crystal":[]]
        for m in data.anchors {let p=try route.point(at:m.s,lateral:m.x),a=SIMD3(p.x,p.y,p.z),delta=eye-a,l=floor(dot(delta,lap)/l2+0.5),q=delta-l*lap;if dot(q,q)>reach*reach{continue};let yaw=try route.heading(at:m.s)+m.side*(m.kind=="tower" ? 0.28:0.49),w=a+l*lap;guard result[m.kind] != nil else{throw Fault.refused("atelier type")};result[m.kind]!.append(.init(seat:[Float(w.x),Float(w.y),Float(w.z),Float(m.scale)],basis:[Float(cos(yaw)),Float(sin(yaw))]))}
        return result
    }
}
#endif
