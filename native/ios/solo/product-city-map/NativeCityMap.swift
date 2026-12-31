import Foundation

/// Original city atlas in map coordinates (0...2160), north is up.
struct NativeCityMapPoint: Decodable, Equatable {
    let x,z:Double
    init(_ x:Double,_ z:Double){self.x=x;self.z=z}
    init(from decoder:Decoder)throws {
        var c=try decoder.unkeyedContainer()
        x=try c.decode(Double.self);z=try c.decode(Double.self)
        guard c.isAtEnd,x.isFinite,z.isFinite else{throw NativeCityMapError.invalidSource}
    }
}
enum NativeCityMapError:Error {case invalidSource,invalidPose,invalidScope}
struct NativeCityMapAtlas:Decodable {
    struct Stroke:Decodable{
        let color:UInt32,lines:[[NativeCityMapPoint]]
    }
    struct Region:Decodable{
        let name:String,x,z:Double,color:UInt32
        let rx,rz:Double?
        var point:NativeCityMapPoint{.init(x,z)}
    }
    let revision,tree:String,world,block:Double
    let roads:[[NativeCityMapPoint]],reef:[NativeCityMapPoint],trails,bypasses:[Stroke]
    let zones,biomes,vistas,quarters:[Region]
    static func load()throws->Self {
        let map=try JSONDecoder().decode(Self.self,from:Data(NativeCityMapSource.json.utf8))
        guard map.revision=="9c9b6057e748332cb172de3b7a96a4158debb9c6",map.tree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1",
              map.world==2160,map.block==120,map.roads.count==45,map.roads.reduce(0,{$0+$1.count})==449,
              map.reef.count==45,map.trails.count==5,map.bypasses.count==3,
              map.zones.count==9,map.biomes.count==4,map.vistas.count==3,map.quarters.count==3 else{throw NativeCityMapError.invalidSource}
        let lines=map.roads+map.trails.flatMap(\.lines)+map.bypasses.flatMap(\.lines)
        guard lines.allSatisfy({$0.count>=2 && $0.allSatisfy{(0...map.world).contains($0.x) && (0...map.world).contains($0.z)}}),
              map.reef.allSatisfy({(0...map.world).contains($0.x) && (-map.world...map.world).contains($0.z)}),
              (map.zones+map.biomes+map.vistas+map.quarters).allSatisfy({!$0.name.isEmpty && $0.name.utf8.count<=64 &&
                  (0...map.world).contains($0.x) && (0...map.world).contains($0.z) && $0.color<=0xffffff}),
              (map.biomes+map.vistas).allSatisfy({($0.rx ?? 0)>0 && ($0.rz ?? 0)>0}) else{throw NativeCityMapError.invalidSource}
        return map
    }
    // First map opening decodes the small immutable source atlas. While
    // driving there is no map polling, allocation, or background drawing.
    static let shared=try? load()
    static func wrap(_ x:Double)->Double{x-2160*floor((x+1080)/2160)}
    static func project(_ x:Double,_ z:Double)->NativeCityMapPoint { .init(wrap(x)+1080,wrap(z)+1080) }
    func zone(_ x:Double,_ z:Double)->Int {
        let p=Self.project(x,z);return Int(floor(p.x/720))+3*Int(floor(p.z/720))
    }
    /// Exact original authored scalloped four-channel biome predicate.
    private func influence(_ x:Double,_ z:Double,_ b:Region)->Double {
        let rx=b.rx!,rz=b.rz!,tau=Double.pi*2/2160
        var dx=Self.wrap(x-(b.x-1080)),dz=Self.wrap(z-(b.z-1080))
        guard abs(dx)<=rx+43,abs(dz)<=rz+43 else{return 0}
        let wx=40*sin(z*tau*3)+23*sin((x*2+z*5)*tau)
        let wz=51*sin(x*tau*2+1.4)+14*cos((z*4-x*5)*tau)
        dx=(dx+0.53*wx)/rx;dz=(dz+0.56*wz)/rz
        let t=max(0,min(1,(1-dx*dx-dz*dz)*1.51));return t*t*(3-2*t)
    }
    func district(_ x:Double,_ z:Double)->String {
        if let b=biomes.first(where:{influence(x,z,$0)>0.49}){return b.name}
        // JS Math.round ties toward +infinity, same source quarter test.
        let i=Int(floor((z+660)/720+0.5))
        if x>=720,x<1080,(0..<quarters.count).contains(i),abs(z+660-720*Double(i))<180{return quarters[i].name}
        return zones[zone(x,z)].name
    }
    func pocket(_ x:Double,_ z:Double)->String? {
        vistas.first{b in
            let dx=Self.wrap(x-(b.x-1080)),dz=Self.wrap(z-(b.z-1080)),rx=b.rx!,rz=b.rz!
            if abs(dx)>=rx || abs(dz)>=rz{return false}
            let u=dx/rx,v=dz/rz,t=max(0,min(1,(1-u*u-v*v)*1.24))
            return t*t*(3-2*t)>0.49
        }?.name
    }
}
struct NativeCityMapSnapshot:Equatable {
    let point:NativeCityMapPoint,azimuth:Double,tick:Int,tile:Int
    let district:String,pocket:String?
    let sealed,resident:[Int]
    init(x:Double,z:Double,azimuth:Double,tick:Int,sealed:[Int],resident:[Int],atlas:NativeCityMapAtlas)throws{
        guard x.isFinite,z.isFinite,azimuth.isFinite,abs(x)<=1e7,abs(z)<=1e7,abs(azimuth)<=1e7,tick>=0 else{throw NativeCityMapError.invalidPose}
        guard !sealed.isEmpty,sealed==Array(Set(sealed)).sorted(),sealed.allSatisfy({(0..<324).contains($0)}),
              !resident.isEmpty,resident.count<=4,resident==Array(Set(resident)).sorted(),Set(resident).isSubset(of:Set(sealed)) else{throw NativeCityMapError.invalidScope}
        let p=NativeCityMapAtlas.project(x,z)
        let owner=Int(floor(p.x/120))+18*Int(floor(p.z/120))
        guard resident.contains(owner)else{throw NativeCityMapError.invalidScope}
        point=p;self.azimuth=atan2(sin(azimuth),cos(azimuth));self.tick=tick;tile=owner
        district=atlas.district(x,z);pocket=atlas.pocket(x,z);self.sealed=sealed;self.resident=resident
    }
    static func tileOrigin(_ id:Int)->NativeCityMapPoint { .init(Double(id%18)*120,Double(id/18)*120) }
    /// External outline only, no fake roads or interior tile-grid seams.
    var scopeEdges:[(NativeCityMapPoint,NativeCityMapPoint)] {
        let ids=Set(sealed);var out=[(NativeCityMapPoint,NativeCityMapPoint)]()
        for id in sealed{
            let o=Self.tileOrigin(id),x=o.x,z=o.z
            if id/18==0 || !ids.contains(id-18){out.append((.init(x,z),.init(x+120,z)))}
            if id/18==17 || !ids.contains(id+18){out.append((.init(x,z+120),.init(x+120,z+120)))}
            if id%18==0 || !ids.contains(id-1){out.append((.init(x,z),.init(x,z+120)))}
            if id%18==17 || !ids.contains(id+1){out.append((.init(x+120,z),.init(x+120,z+120)))}
        }
        return out
    }
}
struct NativeCityMapViewport:Equatable {
    let x,z,span:Double
    init(point:NativeCityMapPoint,nearby:Bool){
        span=nearby ? 720:2160
        x=max(0,min(2160-span,point.x-span/2));z=max(0,min(2160-span,point.z-span/2))
    }
    func contains(_ p:NativeCityMapPoint)->Bool{(x...x+span).contains(p.x) && (z...z+span).contains(p.z)}
    func normalized(_ p:NativeCityMapPoint)->NativeCityMapPoint { .init((p.x-x)/span,(p.z-z)/span) }
}
/// An exclusive *display-only* map grant. It cannot confer stage/drive
/// authority. Close always leaves the real simulation paused.
struct NativeCityMapAdmission {
    private(set) var ticket:UUID?
    mutating func begin(focused:Bool,paused:Bool)->UUID? {
        guard focused,paused,ticket==nil else{return nil}
        let id=UUID();ticket=id;return id
    }
    mutating func close(_ id:UUID)->Bool{
        guard ticket==id else{return false}
        ticket=nil;return true
    }
    mutating func revoke(){ticket=nil}
}

/// Landscape points, shared by the UIKit layout and host geometry tests.
struct NativeCityMapLayout {
    struct Rect:Equatable {
        let x,y,w,h:Double
        func overlaps(_ b:Self)->Bool{x<b.x+b.w&&b.x<x+w&&y<b.y+b.h&&b.y<y+h}
        func within(width:Double,height:Double)->Bool{x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height}
    }
    let heading,close,map,aside:Rect
    init?(width:Double,height:Double){
        guard width.isFinite,height.isFinite,width>=360,height>=184 else{return nil}
        let gap=8.0,header=44.0,side=min(height-header-gap*3,width-168-gap*3)
        guard side>=92 else{return nil}
        heading = .init(x:gap,y:gap,w:width-88-gap*3,h:header)
        close = .init(x:width-gap-88,y:gap,w:88,h:header)
        map = .init(x:gap,y:header+gap*2,w:side,h:side)
        aside = .init(x:side+gap*2,y:header+gap*2,w:width-side-gap*3,h:height-header-gap*3)
    }
}
