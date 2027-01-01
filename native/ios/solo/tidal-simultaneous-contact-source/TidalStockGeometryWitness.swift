import Foundation

/// Offline wheel/body witness using the exact sealed stock native ZXC
/// geometry. Caller must have verified the existing pinned resource files
/// before construction (host runner does so). Not an added production
/// duplicate decoder, a collision mesh or a new suspension law.
struct TidalStockGeometryWitness {
    typealias V=TidalAirborneBoxContact.V
    typealias C=TidalAirborneBoxContact
    enum Failure:Error,Equatable {case incompatible,missingGround,unsupportedRack}
    private struct Base:Decodable{let schemaVersion,vehicleId:Int,sourceRevision:String,vertices:[[Float]],indices:[UInt32]}
    private struct Side:Decodable{
        struct BaseIdentity:Decodable{let sha256:String,vertexCount,indexCount,opaqueVertexCount,opaqueIndexCount:Int}
        struct Part:Decodable{let name:String,firstVertex,vertexCount,firstIndex,indexCount:Int}
        struct Opaque:Decodable{let attributes:[[Float]],parts:[Part]}
        struct Optical:Decodable{let attributes:[[Float]],indices:[UInt32]}
        let schemaVersion,vehicleId:Int,sourceRevision:String,baseAsset:BaseIdentity,opaque:Opaque,optical:Optical
    }
    struct Vertex{let index:Int,local:V,trim:Bool}
    struct GroundHit:Equatable {
        enum Feature:Equatable {case body(Int),optical(Int),actualWheel(Int,Int),wheelProxy(Int),bodyProxy(Int)}
        let feature:Feature,point,normal:V,section:String,sourceHeight,gap,closing:Double
    }
    struct Sprung:Equatable{let pitch,roll,travel:Double}
    let body:[Vertex],optic:[Vertex],wheels:[[Vertex]]
    static let sourceRevision="2bb35b1ea71b80acae63d5effbf8e616adc08274"
    init(baseURL:URL,materialURL:URL)throws{
        let bytes=try Data(contentsOf:baseURL,options:.mappedIfSafe),sideBytes=try Data(contentsOf:materialURL,options:.mappedIfSafe)
        guard bytes.count==3_034_087,sideBytes.count==2_891_837 else{throw Failure.incompatible}
        let b=try JSONDecoder().decode(Base.self,from:bytes),s=try JSONDecoder().decode(Side.self,from:sideBytes)
        guard b.schemaVersion==1,s.schemaVersion==1,b.vehicleId==31,s.vehicleId==31,b.sourceRevision==Self.sourceRevision,s.sourceRevision==Self.sourceRevision,
              s.baseAsset.sha256=="3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca",b.vertices.count==24051,b.indices.count==59532,s.opaque.attributes.count==23484,s.optical.attributes.count==903,s.optical.indices.count==4392,s.opaque.parts.count==5,
              s.baseAsset.vertexCount==24051,s.baseAsset.indexCount==59532,s.baseAsset.opaqueVertexCount==23484,s.baseAsset.opaqueIndexCount==56796 else{throw Failure.incompatible}
        let parts=s.opaque.parts;guard parts[0].name=="body",parts[0].firstVertex==0,parts[0].vertexCount==19024,parts[0].firstIndex==0,parts[0].indexCount==45948 else{throw Failure.incompatible}
        for i in 0..<4{let p=parts[i+1];guard p.name=="wheel-\(i)",p.firstVertex==19024+1115*i,p.vertexCount==1115,p.firstIndex==45948+2712*i,p.indexCount==2712 else{throw Failure.incompatible};guard b.indices[p.firstIndex..<p.firstIndex+p.indexCount].allSatisfy({Int($0)>=p.firstVertex&&Int($0)<p.firstVertex+p.vertexCount})else{throw Failure.incompatible}}
        func point(_ a:[Float])throws->V{guard a.count>=3,a[0...2].allSatisfy({$0.isFinite&&abs($0)<=20})else{throw Failure.incompatible};return .init(Double(a[0]),Double(a[1]),Double(a[2]))}
        func v(_ i:Int)throws->Vertex{let a=s.opaque.attributes[i];guard a.count==7,a[6].isFinite else{throw Failure.incompatible};return .init(index:i,local:try point(b.vertices[i]),trim:(0...1).contains(a[6]))}
        body=try (0..<19024).map(v);optic=try s.optical.attributes.enumerated().map{.init(index:$0.offset,local:try point($0.element),trim:false)}
        wheels=try (0..<4).map{i in try (19024+1115*i..<19024+1115*(i+1)).map(v)}
    }
    static func sprung(_ a:PassSuspensionState,_ b:PassSuspensionState,fraction f:Double)->Sprung{.init(pitch:a.pitch+(b.pitch-a.pitch)*f,roll:a.roll+(b.roll-a.roll)*f,travel:a.deflection+(b.deflection-a.deflection)*f)}
    /// Real source sprung hierarchy at the candidate interpolated phase;
    /// retain exact Float32 mesh vertices, no invented geometry. Wheel
    /// neutral spin does not claim a particular rendered spin phase; the
    /// source physical tire radius and axle support are separately tested.
    func meshMinima(pose p:C.Pose,sprung s:Sprung,velocity v:C.Velocity,rack:Double,district:TidalPreparedDistrict,includeBody:Bool=true)throws->[GroundHit]{
        guard rack.isFinite,abs(rack)<=0.8552113334772214+1e-12 else{throw Failure.unsupportedRack}
        let g=try C.geometry(p),a=g.car,root=g.com-a.up*PassSuspensionData.profiles[31].cgHeight
        let omega=V(0,-v.yawRate,0)+g.pitchAxis*v.flightRate+g.rollAxis*v.bankRate,linear=V(v.mx,v.my,v.mz)
        let cp=cos(s.pitch),sp=sin(s.pitch),cr=cos(s.roll),sr=sin(s.roll),right=V(cr,cp*sr,sp*sr),up=V(-sr,cp*cr,sp*cr),back=V(0,-sp,cp),translation=V(0,0.347+s.travel,0)-up*0.347
        func transform(_ x:V,_ body:Bool)->V{let q=body ? translation+right*x.x+up*x.y+back*x.z:x;return root+a.right*q.x+a.up*q.y+a.back*q.z}
        func candidate(_ point:V,_ feature:GroundHit.Feature)throws->GroundHit {
            guard let floor=district.field.contact(x:point.x,z:point.z),floor.normal.y>0.001 else{throw Failure.missingGround}
            let gap=point.y-floor.height,closing = -C.dot(linear+C.cross(omega,point-g.com),floor.normal)
            return .init(feature:feature,point:point,normal:floor.normal,section:floor.sectionID,sourceHeight:floor.height,gap:gap,closing:closing)
        }
        var result=[GroundHit]()
        func minimum(_ vertices:[Vertex],_ isBody:Bool,_ feature:(Vertex)->GroundHit.Feature,wheel:Int?=nil)throws->GroundHit{
            var best:GroundHit?
            for v in vertices{var local=v.local
                if let i=wheel,i<2{
                    let x=i==0 ? -0.849:0.849,t=tan(rack),yaw = -atan2(t,1-t*x/2.76),co=cos(yaw),si=sin(yaw),center=V(x,0.339,-1.38),q=local-center
                    local=center+V(co*q.x+si*q.z,q.y,-si*q.x+co*q.z)
                }
                let w=try candidate(transform(local,isBody),feature(v));if best==nil||w.gap<best!.gap{best=w}
            }
            guard let b=best else{throw Failure.incompatible};return b
        }
        if includeBody{result.append(try minimum(body,true,{.body($0.index)}));result.append(try minimum(optic,true,{.optical($0.index)}))}
        for i in 0..<4 {result.append(try minimum(wheels[i],false,{.actualWheel(i,$0.index)},wheel:i))}
        return result
    }
    /// Source physical tire cylinders and the conservative existing solid
    /// box corners sampled using actual source terrain, never a flat fake.
    static func physicalMinima(pose p:C.Pose,velocity v:C.Velocity,district:TidalPreparedDistrict)throws->[GroundHit]{
        let g=try C.geometry(p),a=g.car,setup=PassSuspensionData.profiles[31],root=g.com-a.up*setup.cgHeight,rad=StockPassData.profiles[31].radius
        let omega=V(0,-v.yawRate,0)+g.pitchAxis*v.flightRate+g.rollAxis*v.bankRate,linear=V(v.mx,v.my,v.mz)
        func sample(_ q:V,_ kind:GroundHit.Feature)throws->GroundHit{
            guard let f=district.field.contact(x:q.x,z:q.z),f.normal.y>0.001 else{throw Failure.missingGround}
            return .init(feature:kind,point:q,normal:f.normal,section:f.sectionID,sourceHeight:f.height,gap:q.y-f.height,closing: -C.dot(linear+C.cross(omega,q-g.com),f.normal))
        }
        var result=[GroundHit]()
        for i in 0..<4{let side=i&1 != 0 ? 1.0:-1.0,axle=setup.wheelbase*((i<2 ? 1.0:0)-setup.frontWeight),center=root+a.right*(side*setup.track*0.5)+a.up*rad-a.back*axle
            let down=V(0,1,0),x=C.dot(down,a.right),radial=down-a.right*x,m=C.norm(radial),sign=x==0 ? 0:(x>0 ? 1.0:-1.0)
            guard m>1e-6 else{throw Failure.incompatible}
            result.append(try sample(center-radial*(rad/m)-a.right*(sign*rad*0.31),.wheelProxy(i)))
        }
        for i in 0..<8{result.append(try sample(a.corner(i),.bodyProxy(i)))}
        return result
    }
}
