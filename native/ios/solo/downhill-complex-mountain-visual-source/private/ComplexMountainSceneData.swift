#if HIGHWAY_NATIVE_COMPLEX_MOUNTAIN_VISUAL && HIGHWAY_NATIVE_ORBITAL_GROUNDED && HIGHWAY_NATIVE_ECLIPSE_GROUNDED
import Foundation

/// Authenticated actual original r187 complex source packet. No alternate
/// terrain, guessed materials or fallback to a different course.
struct ComplexMountainSceneData {
    typealias Digest=(Data)throws->String
    struct Pins {
        let manifest,binary,appearance,magic,name:String;let bytes,bodyVertices,bodyTriangles,haloPoints,farVertices,farTriangles,descriptorCount,words:Int
        static func forRoute(_ route:ComplexMountainVisualRoute)->Self {route.banked ? .init(manifest:"a74f4e54a089828cc682aa1e4efbe3d2feaec1d95761e1c21b73e7ac54c86966",binary:"b31240fed15c186db47bb5684bc5ff9bde531b03143c18bab213e30970448875",appearance:"cddf5c785ee213e36fefbc542dc9b6f11a5d58cb3b8e1e44f5102ee5ad999509",magic:"HWORBT01",name:"Orbital",bytes:1_028_196,bodyVertices:25872,bodyTriangles:27748,haloPoints:68,farVertices:6234,farTriangles:3082,descriptorCount:190,words:315905):.init(manifest:"83b6d502c07123549adffa296f2f91d1d48465d88927400c5d14ef9bca5f2ed0",binary:"7b7aacf2fb1297b4f451435a77dad06729db9de3c761143e8c98bbb5f637f467",appearance:"abd7d9935dbff176b6cfa0ec805e31d8159818b93cd1d8382456bac1ca8d313a",magic:"HWECLP01",name:"Eclipse",bytes:5_757_400,bodyVertices:184697,bodyTriangles:161456,haloPoints:335,farVertices:872,farTriangles:732,descriptorCount:270,words:1824650)}
    }
    struct Span:Decodable,Equatable {let key,type,sha256:String;let offset,byteLength,count,itemSize:Int;let normalized:Bool?
        var scalarBytes:Int {switch type{case "Float32Array":return 4;case "Uint16Array","Int16Array":return 2;case "Uint8Array":return 1;default:return 0}}
        func valid(limit:Int)->Bool{let w=scalarBytes;return offset>=16 && offset<=limit && offset%4==0 && w>0 && itemSize>0 && itemSize<=6 && count>0 && count<=65_536 && count<=(limit-offset)/(w*itemSize) && byteLength==count*itemSize*w && normalized != true && sha256.count==64}
        var end:Int{offset+byteLength}
    }
    struct Geometry:Decodable {let attributes:[String:Span];let indices:Span?}
    struct Window:Decodable,Equatable {let sourceIndexCount:Int;let bounds:Span;let coarse,envelope:Span?}
    struct LOD:Decodable {struct Side:Decodable{let from:Int,window:Window};struct Both:Decodable{let from:Int,alias:String};let station,nearOnlyIndices,commonIndices,farOnlyIndices:Int;let close,distant:Side;let both:Both}
    struct Section:Decodable {let index,first,end:Int;let center:[Double];let body,halo:Geometry;let bodyWindow:Window;let haloBounds:Span;let lod:LOD?}
    struct Bounds:Equatable {let min,max:SIMD3<Float>
        var valid:Bool {min.x.isFinite && min.y.isFinite && min.z.isFinite && max.x.isFinite && max.y.isFinite && max.z.isFinite && min.x<=max.x && min.y<=max.y && min.z<=max.z}
        func union(_ b:Self)->Self{.init(min:SIMD3(Swift.min(min.x,b.min.x),Swift.min(min.y,b.min.y),Swift.min(min.z,b.min.z)),max:SIMD3(Swift.max(max.x,b.max.x),Swift.max(max.y,b.max.y),Swift.max(max.z,b.max.z)))}
    }
    struct Manifest:Decodable {
        struct Route:Decodable {let id:String,index,layout,direction:Int,length,halfWidth:Double,banked,divided:Bool,lapTranslation:[Double]}
        struct Binary:Decodable {let filename,magic,byteOrder,sha256:String,headerBytes,byteLength:Int}
        struct Sky:Decodable {let geometry:Geometry,sourceSphereVertices,sourceSphereIndices:Int,worldLocked:Bool,hiddenRidgeMeshes,visibleMeshCount:Int,nearCamera,farCamera:Double}
        struct Far:Decodable {let geometry:Geometry,kind:String}
        struct Totals:Decodable {let sections,bodyVertices,bodyTriangles,haloPoints,farVertices,farTriangles,skyVertices,skyTriangles,binaryBytes,decodedWords:Int}
        let schemaVersion:Int,sourceRevision,sourceTree,threeRevision:String,route:Route,binary:Binary,sections:[Section],sky:Sky,far:Far,totals:Totals,actualGPU,productActivation:Bool
    }
    struct Appearance:Decodable {struct Route:Decodable {let id:String,index,layout,direction:Int};struct Rough:Decodable{let sha256:String,width,height:Int,mips:Bool};let sourceRevision,sourceTree:String,route:Route,passPaint,passRoad:Int,pcEffectsDefault:Bool,sourceRough:Rough}
    let manifest:Manifest,appearance:Appearance,binary:Data,lap:SIMD3<Double>,digest: String
    let bounds:[String:[Bounds]]
    private static func littleWord(_ a:[UInt8],_ i:Int)->UInt32{UInt32(a[i])|UInt32(a[i+1])<<8|UInt32(a[i+2])<<16|UInt32(a[i+3])<<24}
    private static func littleHalf(_ a:[UInt8],_ i:Int)->UInt16{UInt16(a[i])|UInt16(a[i+1])<<8}
    private static func check(_ q:Bool)throws{if !q{throw ComplexMountainVisualError.invalidResource}}
    static func decode(route:ComplexMountainVisualRoute,manifest m:Data,binary b:Data,appearance a:Data,hash:Digest)throws->Self {
        let pin=Pins.forRoute(route),source="2bb35b1ea71b80acae63d5effbf8e616adc08274",tree="bdbde5d7dbbece7035d350a02891de8e59e17daf"
        try check(m.count<=256*1024 && b.count==pin.bytes && a.count<=16*1024);try check(hash(m)==pin.manifest && hash(b)==pin.binary && hash(a)==pin.appearance)
        let d=JSONDecoder(),x=try d.decode(Manifest.self,from:m),appearance=try d.decode(Appearance.self,from:a),lap=try route.lap(),r=x.route,y=x.binary,z=x.totals
        try check(x.schemaVersion==1 && x.sourceRevision==source && x.sourceTree==tree && x.threeRevision=="187" && !x.actualGPU && !x.productActivation && r.id==route.id && r.index==route.index && r.layout==route.layout && r.direction==1 && r.length==2400 && r.halfWidth==route.halfWidth && r.banked==route.banked && r.divided==route.divided && r.lapTranslation.count==3 && zip(r.lapTranslation,[lap.x,lap.y,lap.z]).allSatisfy{abs($0.0-$0.1)<1e-9})
        try check(y.filename==pin.name+"SourceScene.bin" && y.magic==pin.magic && y.byteOrder=="little-endian" && y.headerBytes==16 && y.byteLength==b.count && y.sha256==pin.binary)
        try check(z.sections==20 && z.bodyVertices==pin.bodyVertices && z.bodyTriangles==pin.bodyTriangles && z.haloPoints==pin.haloPoints && z.farVertices==pin.farVertices && z.farTriangles==pin.farTriangles && z.skyVertices==627 && z.skyTriangles==2176 && z.binaryBytes==pin.bytes && z.decodedWords==pin.words)
        try check(appearance.sourceRevision==source && appearance.sourceTree==tree && appearance.route.id==route.id && appearance.route.index==route.index && appearance.route.layout==route.layout && appearance.route.direction==1 && appearance.passPaint==route.index-10 && appearance.passRoad==1 && !appearance.pcEffectsDefault && appearance.sourceRough.sha256=="23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3" && appearance.sourceRough.width==512 && appearance.sourceRough.height==512 && appearance.sourceRough.mips)
        let bytes=[UInt8](b);try check(String(bytes:bytes[0..<8],encoding:.ascii)==pin.magic && littleWord(bytes,8)==1 && Int(littleWord(bytes,12))==b.count)
        var spans=[Span](),windows=[String:[Bounds]](),bodyVertices=0,bodyIndices=0,haloPoints=0
        func span(_ p:Span,_ type:String,_ items:Int,_ count:Int?=nil)throws {try check(p.type==type && p.itemSize==items && p.valid(limit:b.count) && (count==nil || p.count==count));spans.append(p)}
        func readBounds(_ p:Span)throws->[Bounds] {try span(p,"Float32Array",6);let v=(0..<p.count).map{i->Bounds in let j=p.offset+i*24;func f(_ k:Int)->Float{Float(bitPattern:littleWord(bytes,j+k*4))};return .init(min:.init(f(0),f(1),f(2)),max:.init(f(3),f(4),f(5)))};try check(v.allSatisfy(\.valid));windows[p.key]=v;return v}
        func window(_ w:Window,count:Int)throws{try check(w.sourceIndexCount==count && count>0 && count%3==0);let q=try readBounds(w.bounds);try check(q.count==(count+191)/192);let grouped=stride(from:0,to:q.count,by:8).map{k in q[k..<min(q.count,k+8)].reduce(q[k]){$0.union($1)}};let whole=q.reduce(q[0]){$0.union($1)};try check((w.coarse != nil)==(q.count>=16) && (w.envelope != nil)==(grouped.count>=4));if let d=w.coarse{let c=try readBounds(d);try check(c==grouped)};if let d=w.envelope{let e=try readBounds(d);try check(e.count==1 && e[0]==whole)}}
        func geom(_ g:Geometry,_ expected:[String:(String,Int)],indexed:Bool)throws->(Int,Int) {try check(Set(g.attributes.keys)==Set(expected.keys));guard let p=g.attributes["position"] else{throw ComplexMountainVisualError.invalidResource};for (n,v) in expected {guard let a=g.attributes[n]else{throw ComplexMountainVisualError.invalidResource};try span(a,v.0,v.1,p.count)}
            if indexed {guard let a=g.indices else{throw ComplexMountainVisualError.invalidResource};try span(a,"Uint16Array",1);try check(a.count%3==0);for i in 0..<a.count{try check(Int(littleHalf(bytes,a.offset+i*2))<p.count)};return(p.count,a.count)}else{try check(g.indices==nil);return(p.count,0)} }
        let position=["position":("Float32Array",3)],body=route.divided ? position.merging(["color":("Float32Array",3),"eclipseId":("Uint8Array",1)]){$1}:position.merging(["color":("Float32Array",3)]){$1},halo=route.divided ? position.merging(["extent":("Float32Array",1),"tint":("Float32Array",3),"eclipseId":("Uint8Array",1)]){$1}:position.merging(["extent":("Float32Array",1),"tint":("Float32Array",3)]){$1}
        try check(x.sections.map(\.index)==Array(0..<20));var lodStations=[Int]()
        for s in x.sections {let p=try route.point(Double(s.first+60),0);try check(s.first==s.index*120 && s.end==s.first+120 && s.center.count==3 && zip(s.center,[p.x,p.y,p.z]).allSatisfy{abs($0.0-$0.1)<1e-9});let a=try geom(s.body,body,indexed:true),h=try geom(s.halo,halo,indexed:false);bodyVertices+=a.0;bodyIndices+=a.1;haloPoints+=h.0;try window(s.bodyWindow,count:a.1);let hb=try readBounds(s.haloBounds);try check(hb.count==(h.0+7)/8)
            if let l=s.lod {lodStations.append(l.station);try check(route.divided && l.nearOnlyIndices+l.commonIndices+l.farOnlyIndices==a.1 && l.close.from==0 && l.distant.from==l.nearOnlyIndices && l.both.from==0 && l.both.alias=="bodyWindow");try window(l.close.window,count:l.nearOnlyIndices+l.commonIndices);try window(l.distant.window,count:l.commonIndices+l.farOnlyIndices)}
            if route.divided {for g in [s.body,s.halo] {guard let id=g.attributes["eclipseId"]else{throw ComplexMountainVisualError.invalidResource};for k in id.offset..<id.end{let i=Int(bytes[k]);try check(i%16<10 && i/16<=8)}}}
        }
        try check(lodStations==(route.divided ? [376,720,1282,1536]:[]) && bodyVertices==pin.bodyVertices && bodyIndices==pin.bodyTriangles*3 && haloPoints==pin.haloPoints)
        let sky=try geom(x.sky.geometry,position,indexed:true);try check(sky.0==627 && sky.1==6528 && x.sky.sourceSphereVertices==627 && x.sky.sourceSphereIndices==6528 && x.sky.worldLocked && x.sky.hiddenRidgeMeshes==3 && x.sky.visibleMeshCount==1 && x.sky.nearCamera==0.1 && x.sky.farCamera==route.far)
        let farAttrs=route.banked ? position.merging(["orbitalProfile":("Int16Array",3),"orbitalAnchor":("Float32Array",3)]){$1}:position.merging(["color":("Float32Array",3),"farAnchor":("Float32Array",4)]){$1},far=try geom(x.far.geometry,farAttrs,indexed:true);try check(x.far.kind==(route.banked ? "orbitalViaduct":"cathedralTwilight") && far.0==pin.farVertices && far.1==pin.farTriangles*3)
        try check(spans.count==pin.descriptorCount && Set(spans.map(\.key)).count==spans.count && spans.reduce(0){$0+$1.count*$1.itemSize}==pin.words)
        var cursor=16;for p in spans.sorted(by:{$0.offset<$1.offset}) {try check(p.offset>=cursor && p.offset-cursor<4 && bytes[cursor..<p.offset].allSatisfy{$0==0});try check(hash(b[p.offset..<p.end])==p.sha256);if p.type=="Float32Array"{for i in stride(from:p.offset,to:p.end,by:4){try check(Float(bitPattern:littleWord(bytes,i)).isFinite)}};cursor=p.end};try check(cursor==b.count)
        return .init(manifest:x,appearance:appearance,binary:b,lap:lap,digest:pin.binary,bounds:windows)
    }
    func nearestCycle(eye:SIMD3<Double>,center:SIMD3<Double>)->Double {let d=eye-center,k=lap;return floor((d.x*k.x+d.y*k.y+d.z*k.z)/(k.x*k.x+k.y*k.y+k.z*k.z)+0.5)}
    func translation(section:Section,eye:SIMD3<Double>)->SIMD3<Double>{let c=SIMD3(section.center[0],section.center[1],section.center[2]);return lap*nearestCycle(eye:eye,center:c)}
}
/// Exact source magical landmark transforms are presentation values, not time-
/// integrated game state. LOD uses camera radial distance (three real valleys).
struct ComplexEclipseDynamics:Equatable {
    enum LOD: String {case close,distant,both}
    let pose:[SIMD2<Float>],blend:SIMD4<Float>,distances:[Double]
    static let heavy=[376,720,1282,1536]
    static let places:[SIMD3<Double>]=[.init(-45.28084226201891,-27.34453626284484,-397.1001114683594),.init(84.75161921987294,-53.746870666513445,-722.7240794055126),.init(231.74150698837087,-79.52851350017858,-1242.3424420290803),.init(193.43132998909286,-89.40496671016007,-1479.2164583316396)]
    static let slots:[(station:Double,depth:Double,foot:Double)]=[(232,18.179,-15.328427938886142),(376,16.966,-27.59453626284484),(720,30.250000000000004,-53.996870666513445),(958,17.89,-66.28110194177131),(1088,26.17,-71.38378116520396),(1360,31.058799999999998,-82.91262358582688),(1536,32.175,-89.65496671016007),(1684,19.335,-98.666632432907),(1938,36.1436,-117.57837120252553)]
    static let inactive=Self(pose:Array(repeating:.zero,count:10),blend:.init(repeating:1),distances:[0,0,0,0])
    static func make(station:Double,eye:SIMD3<Double>,lap:SIMD3<Double>)throws->Self{guard [station,eye.x,eye.y,eye.z,lap.x,lap.y,lap.z].allSatisfy(\.isFinite) else{throw ComplexMountainVisualError.invalidView};func mod(_ x:Double)->Double{x.truncatingRemainder(dividingBy:2400)};var a:[SIMD2<Float>]=[.zero];for m in slots{let d=abs(mod(mod(station-m.station+1200)+2400)-1200),t=ComplexMountainVisualRoute.clamp((d-46)/120,0,1);a.append(.init(Float(t*t*(3-2*t)*m.depth),Float(m.foot)))};let len=lap.x*lap.x+lap.y*lap.y+lap.z*lap.z;guard len>1 else{throw ComplexMountainVisualError.invalidView};var v:[Double]=[],b:[Float]=[];for p in places{let k=eye-p,c=floor((k.x*lap.x+k.y*lap.y+k.z*lap.z)/len+0.5),d=k-lap*c,n=sqrt(d.x*d.x+d.y*d.y+d.z*d.z),t=ComplexMountainVisualRoute.clamp((n-100)/32,0,1);v.append(n);b.append(Float(1-t*t*(3-2*t)))};return .init(pose:a,blend:.init(b[0],b[1],b[2],b[3]),distances:v)}
    func lod(station:Int)->LOD? {guard let i=Self.heavy.firstIndex(of:station)else{return nil};let d=Float(distances[i]);return d<=100 ? .close:d>=132 ? .distant:.both}
}
/// Exact source clear pass fog envelope; source road paints in sRGB, source
/// near scenery carries linear fog. No hidden old-road material substitution.
struct ComplexMountainVisualFog {
    let near,far:Double,colorLinear,horizonSRGB:SIMD3<Double>
    static func make(route:ComplexMountainVisualRoute,aspect:Double,range:Double)throws->Self {guard (0.4...2.4).contains(aspect),(213...335).contains(range)else{throw ComplexMountainVisualError.invalidView};let wide=ComplexMountainVisualRoute.clamp((aspect-1.28)/0.56,0,1),compact=ComplexMountainVisualRoute.clamp((335-range)/95,0,1),gain=wide*(route.banked ? 1:0.96)*(0.35+0.65*compact);let lin:SIMD3<Double>=route.banked ? .init(0.05286064701616471,0.04373502925049377,0.11697066774917994):.init(0.031896033067374104,0.02028856305209031,0.06301001764564068);let rgb:SIMD3<Double>=route.banked ? .init(65,59,96):.init(50,39,71);return .init(near:23+32*gain,far:range*(0.84+0.145*gain),colorLinear:lin,horizonSRGB:rgb/255)}
}
#endif
