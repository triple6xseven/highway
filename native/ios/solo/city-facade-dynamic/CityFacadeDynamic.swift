import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

/// Source-only visual transformation. No event creation, physics, collision,
/// or permission to encode/present. The future live owner must supply the
/// actual shelter ledger separately from ordinary StreetState hits.
enum CityFacadeDynamicError:Error {case geometry,history,terrain}
struct CityFacadeMatrix {
    var words:[Double]
    static let identity=Self(words:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    var floats:[SIMD4<Float>]{
        var output=[SIMD4<Float>]();output.reserveCapacity(4)
        for i in stride(from:0,to:16,by:4){
            let a=Float(words[i]),b=Float(words[i+1]),c=Float(words[i+2]),d=Float(words[i+3])
            output.append(SIMD4<Float>(a,b,c,d))
        }
        return output
    }
    func apply(_ p:SIMD3<Double>)->SIMD3<Double>{
        let m=words,x=p.x,y=p.y,z=p.z
        return .init(m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14])
    }
    static func pose(axis:SIMD3<Double>,theta:Double,pivot p:SIMD3<Double>,delta d:SIMD3<Double>,arch:Bool)->Self{
        let x=axis.x,y=axis.y,z=axis.z,c=cos(theta),s=sin(theta),t=1-c,tx=t*x,ty=t*y
        var m=[tx*x+c,tx*y+s*z,tx*z-s*y,0,
               tx*y-s*z,ty*y+c,ty*z+s*x,0,
               tx*z+s*y,ty*z-s*x,t*z*z+c,0,0,0,0,1]
        // The two original source owners intentionally use different
        // subtraction grouping; preserve both and their exact pivots.
        for i in 0..<3 {
            m[12+i]=arch ? p[i]-m[i]*p.x-m[4+i]*p.y-m[8+i]*p.z+d[i]
                         : p[i]-(m[i]*p.x+m[4+i]*p.y+m[8+i]*p.z)+d[i]
        }
        return .init(words:m)
    }
}
enum CityFacadeDynamic {
    struct Hit:Decodable {
        let id:Int,at,vx,vz:Double
        let z:Double?
        var finite:Bool{[at,vx,vz].allSatisfy{ $0.isFinite } && abs(vx)<=200 && abs(vz)<=200 && (z.map{ $0.isFinite && abs($0)<=10000 } ?? true)}
    }
    struct Shade {
        let id,tile:Int;let x,z,side:Double
        static let source:[Self]=[
            .init(id:0,tile:260,x:-24,z:628,side:-1),.init(id:1,tile:243,x:24,z:575,side:1),
            .init(id:2,tile:224,x:-24,z:405,side:-1),.init(id:3,tile:148,x:-505,z:-24,side:-1),
            .init(id:4,tile:84,x:458,z:-568,side:-1),.init(id:5,tile:211,x:578,z:265,side:-1),
            .init(id:6,tile:247,x:574,z:554,side:-1)]
    }
    struct Tag:Equatable {
        let material:Int,slot:Int?
        static func decode(_ tag:Int)throws->Self{
            if (160..<184).contains(tag){let t=tag-160;return .init(material:t%8,slot:t/8)}
            if (200..<228).contains(tag){return .init(material:4,slot:3+tag-200)}
            guard CityBuildingsVisualPack.supportedKind(tag) else{throw CityFacadeDynamicError.geometry}
            return .init(material:tag,slot:nil)
        }
    }
    static func smooth(_ a:Double,_ b:Double,_ n:Double)->Double{
        let t=max(0,min(1,(n-a)/(b-a)));return t*t*(3-2*t)
    }
    static func wrap(_ n:Double)->Double{n-2160*floor((n+1080)/2160)}
    static func arch(_ hits:[Hit],time:Double,reduced:Bool)throws->[CityFacadeMatrix]{
        guard time.isFinite,time>=0,hits.count<=2,hits.allSatisfy({[11308,11309].contains($0.id)&&$0.finite}),Set(hits.map(\.id)).count==hits.count else{throw CityFacadeDynamicError.history}
        func live(_ h:Hit)->Bool{time>=h.at && time-h.at<16.58}
        let h=hits.first(where:{$0.id==11308 && live($0)}) ?? hits.first(where:{$0.id==11309 && live($0)})
        guard let h else{return Array(repeating:.identity,count:3)}
        let t=reduced ? 1:min(1,(time-h.at)/1.35)
        guard t>0 else{return Array(repeating:.identity,count:3)}
        let v=hypot(h.vx,h.vz),nx=v>0 ? h.vx/v:0,nz=v>0 ? h.vz/v:1,sign=h.id==11308 ? -1.0:1.0
        let early=smooth(0,0.37,t),late=smooth(0.19,1,t),a=0.15*early+1.6*late
        var m=[CityFacadeMatrix.pose(axis:.init(0,0,sign),theta:-0.15*early+0.14*late,pivot:.init(-447,4.3,23.5),delta:.init(nx*a,-1.59*early-1.42*late,nz*a),arch:true)]
        for i in 0..<2 {
            let lead=sign == (i==1 ? 1:-1),s=smooth(lead ? 0:0.18,lead ? 0.88:1,t)
            m.append(.pose(axis:.init(nz,0,-nx),theta:s*1.52,pivot:.init(i==0 ? -452.9:-441.1,0,23.5),delta:.init(nx*0.42*s,0.82*s,nz*0.42*s),arch:true))
        }
        return m
    }
    /// Reuse original indexed vertex stream. First index encounter matches
    /// the original JS Set; the immutable GPU geometry isn't rebuilt.
    static func pieces(pack:CityHeliosFacadeSupplement,shade:Shade)throws->[[SIMD3<Double>]]{
        guard let q=pack.ranges.first(where:{$0.id==shade.tile})else{throw CityFacadeDynamicError.geometry}
        let data:Data
        switch q.lane{case .base:data=pack.base.geometry;case .extra:data=pack.extra;case .asterion:guard let d=pack.asterion else{throw CityFacadeDynamicError.geometry};data=d}
        return try data.withUnsafeBytes { b in
            var seen=Set<Int>(),points=Array(repeating:[SIMD3<Double>](),count:4)
            for i in 0..<q.indices {
                let p=q.indexOffset+i*q.indexStride
                let id=q.indexStride==2 ? Int(UInt16(littleEndian:b.loadUnaligned(fromByteOffset:p,as:UInt16.self))):Int(UInt32(littleEndian:b.loadUnaligned(fromByteOffset:p,as:UInt32.self)))
                guard id<q.vertices else{throw CityFacadeDynamicError.geometry}
                let o=q.vertexOffset+16*id,k=Int(b[o+15])-200-shade.id*4
                if !(0..<4).contains(k){continue}
                if seen.insert(id).inserted{
                    func word(_ n:Int)->Double{Double(Float(bitPattern:UInt32(littleEndian:b.loadUnaligned(fromByteOffset:o+4*n,as:UInt32.self))))}
                    points[k].append(.init(word(0),word(1),word(2)))
                }
            }
            guard points.map(\.count)==[112,24,24,24] else{throw CityFacadeDynamicError.geometry}
            return points
        }
    }
    /// Height is the authenticated original atlas, never a physics floor or
    /// a flattened approximation. Settlement is computed at every real vertex.
    static func shelter(_ shade:Shade,pieces:[[SIMD3<Double>]],event:Hit?,time:Double,reduced:Bool,elevation:(Double,Double)throws->Double)throws->[CityFacadeMatrix]{
        guard time.isFinite,time>=0,pieces.map(\.count)==[112,24,24,24] else{throw CityFacadeDynamicError.geometry}
        guard let event else{return Array(repeating:.identity,count:4)}
        guard event.id==shade.id,event.finite else{throw CityFacadeDynamicError.history}
        guard event.at<=time else{return Array(repeating:.identity,count:4)}
        let age=time-event.at,t=reduced || age+1e-8>=2.2 ? 1:age/2.2
        guard t>0 else{return Array(repeating:.identity,count:4)}
        let speed=hypot(event.vx,event.vz),dx=speed>0 ? event.vx/speed:shade.side,dz=speed>0 ? event.vz/speed:0
        let axis=SIMD3(dz,0,-dx),strength=min(1,speed/44),early=smooth(0,0.35,t),late=smooth(0.35,1,t)
        let px=shade.x+shade.side*2.31,hitZ=event.z.map{wrap($0-shade.z)} ?? 0,pz=shade.z+max(-3.025,min(3.025,hitZ))
        let py=try elevation(px,pz)+0.12,tilt=0.34*early
        var result=[CityFacadeMatrix]();result.reserveCapacity(4)
        for i in 0..<4{
            var m:CityFacadeMatrix
            if i==0{
                let slide=late*(1.15+1.6*strength)
                m = .pose(axis:axis,theta:tilt-late*0.31,pivot:.init(px,py,pz),delta:.init(dx*slide,-late*4.85,dz*slide),arch:false)
            }else if i<=2{
                let fx=px,fz=shade.z+(i==1 ? -3.025:3.025),fy=try elevation(fx,fz)-0.035
                let slide=late*(0.24+0.32*strength)*(i==1 ? 1:0.7)
                m = .pose(axis:axis,theta:tilt+late*(1.14+Double(i)*0.031),pivot:.init(px+(fx-px)*late,py+(fy-py)*late,pz+(fz-pz)*late),delta:.init(dx*slide,0,dz*slide),arch:false)
            }else{
                let roll=smooth(0.14,0.95,t),slide=roll*(0.72+1.12*strength),bx=shade.x+shade.side*1.95,by=try elevation(shade.x,shade.z)-0.05
                m = .pose(axis:axis,theta:roll*(Double.pi-0.14),pivot:.init(bx,by,shade.z),delta:.init(dx*slide,0,dz*slide),arch:false)
            }
            var rise=0.0
            for point in pieces[i]{let q=m.apply(point),h=try elevation(q.x,q.z);guard h.isFinite else{throw CityFacadeDynamicError.terrain};rise=max(rise,h-0.055-q.y)}
            m.words[13]+=rise;result.append(m)
        }
        return result
    }
    /// Fixed ABI for a single optional vertex argument (31 x float4x4,
    /// 1984 bytes). No per-frame mesh creation and no secondary draw pass.
    static func packet(arch:[CityFacadeMatrix],shelters:[[CityFacadeMatrix]])throws->[SIMD4<Float>]{
        guard arch.count==3,shelters.count==7,shelters.allSatisfy({$0.count==4})else{throw CityFacadeDynamicError.geometry}
        let matrices=arch+shelters.flatMap{$0}
        guard matrices.allSatisfy({$0.words.count==16 && $0.words.allSatisfy{$0.isFinite && abs($0)<10000}})else{throw CityFacadeDynamicError.geometry}
        return matrices.flatMap(\.floats)
    }
}

extension CityFacadeDynamic {
    struct SourceWindow {
        let mesh:CityHeliosFacadeSupplement.MeshRange
        let full:Range<Int>,formerOmitted:Int
    }
    /// The authenticated loader already checks same-tag triangles and
    /// rejects every tag outside the static or two dynamic families. This
    /// recovers an original contiguous draw window without copying indices.
    /// No admission to a renderer, camera owner or physical event ledger.
    static func completeWindow(pack:CityHeliosFacadeSupplement,id:Int,indices:Range<Int>)throws->SourceWindow{
        let (mesh,staticRuns)=try pack.selection(id:id,indices:indices)
        let omitted=indices.count-staticRuns.reduce(0){$0+$1.count}
        guard omitted>=0,omitted%3==0,omitted==0 || [84,148,167,211,224,243,247,260].contains(id) else{throw CityFacadeDynamicError.geometry}
        return .init(mesh:mesh,full:indices,formerOmitted:omitted)
    }
}
