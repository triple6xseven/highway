import Foundation

/// Pure world-address geometry. It never grants a physical owner, file
/// lease, source frame, input, or travel. The old product still refuses wrap.
enum CityToroidalNeighborhood {
    enum Failure:Error {case owner,coordinate,radius,neighborhood}
    static let width=18, count=324
    private static func valid(_ id:Int)->Bool{(0..<count).contains(id)}
    static func east(_ id:Int)throws->Int {
        guard valid(id) else{throw Failure.owner}
        return (id/width)*width+(id%width+1)%width
    }
    static func south(_ id:Int)throws->Int {
        guard valid(id) else{throw Failure.owner}
        return ((id/width+1)%width)*width+id%width
    }
    static func adjacent(_ a:Int,_ b:Int)throws->Bool {
        guard valid(a),valid(b) else{throw Failure.owner}
        let dx=abs(a%width-b%width),dz=abs(a/width-b/width)
        return min(dx,width-dx)+min(dz,width-dz)==1
    }
    static func connected(_ ids:[Int],from origin:Int)throws->[Int]{
        guard valid(origin),ids.allSatisfy(valid),Set(ids).count==ids.count,ids.contains(origin),ids.count<=4 else{throw Failure.neighborhood}
        var seen=[origin],cursor=0
        while cursor<seen.count{
            let at=seen[cursor];cursor+=1
            for id in ids where !seen.contains(id){if try adjacent(at,id){seen.append(id)}}
        }
        return seen.sorted()
    }
    private static func shortAxis(_ a:[Int])->Bool {
        let v=Array(Set(a));if v.count==1{return true}
        guard v.count==2 else{return false}
        let d=abs(v[0]-v[1]);return d==1||d==width-1
    }
    static func isNeighborhood(_ ids:[Int])->Bool{
        guard (1...4).contains(ids.count),Set(ids).count==ids.count,ids.allSatisfy(valid),
          shortAxis(ids.map{$0%width}),shortAxis(ids.map{$0/width}) else{return false}
        return (try? connected(ids,from:ids[0]).count)==ids.count
    }
    /// Exact radius of the actual existing terrain/staging halos only.
    static func footprint(_ x:Double,_ z:Double,_ radius:Double)throws->[Int] {
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate else{throw Failure.coordinate}
        guard radius==9||radius==17 else{throw Failure.radius}
        let p=try CityTileGrid.canonical(x,z)
        var ids=Set<Int>()
        for dx in [-radius,radius] {for dz in [-radius,radius] {
            ids.insert(try CityTileGrid.owner(p.x+dx,p.z+dz))
        }}
        let out=ids.sorted()
        guard out.contains(p.id),isNeighborhood(out)else{throw Failure.neighborhood}
        return out
    }
}
