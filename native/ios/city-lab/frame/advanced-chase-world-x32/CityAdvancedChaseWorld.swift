import Foundation

enum CityAdvancedChaseWorldError:Error,Equatable {case invalidSeal,invalidWorld,invalidCoordinate,invalidRay,unavailableShelterState}

/// Read-only source camera geometry. The authoritatively admitted physics
/// cache remains separate. No wall response, floor, or dynamic shelter
/// mutation is inferred from this immutable visual resource.
struct CityAdvancedChaseWorld {
    static let sourceBytes=475344
    static let sourceSHA256="ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182"
    private struct Column:Decodable {
        let height,base,tip,dx,dz,apothem:Double
        let faces:[[Double]]
    }
    private struct Profile:Decodable {
        struct SpurShape:Decodable {let apothem:Double,faces:[[Double]]}
        struct Spur:Decodable {let x,z,r,h:Double}
        let ratio,base,middle,end,split:Double
        let axes:[Double],spurShape:SpurShape,spurs:[Spur]
    }
    private struct Solid:Decodable {
        let serial,area:Int
        let kind,shape:String
        let x,y,z,w,d,h,top:Double
        let rail:[Double]?,column:Column?,profile:Profile?
        let dynamic:Bool
    }
    private struct Pack:Decodable {
        let schema,world:Int
        let sourceRevision,sourceTree:String
        let obstacles:[Solid],nearby:[[Int]]
    }
    private let pack:Pack
    private let heights:Data
    private init(pack:Pack,heights:Data){self.pack=pack;self.heights=heights}
    static func load(terrain:CityTerrainVisualResource,obstacleBytes:Data)throws->Self {
        guard obstacleBytes.count==sourceBytes,CityArchiveDigest.hex(obstacleBytes)==sourceSHA256 else{throw CityAdvancedChaseWorldError.invalidSeal}
        let p=try JSONDecoder().decode(Pack.self,from:obstacleBytes)
        guard p.schema==1,p.world==2160,p.sourceRevision==CityTileGrid.sourceRevision,p.sourceTree==CityTileGrid.sourceTree,
              p.obstacles.count==1369,p.nearby.count==324,p.nearby.reduce(0,{$0+$1.count})==1419,
              terrain.heightField.count==720*720*4 else{throw CityAdvancedChaseWorldError.invalidWorld}
        for (i,b) in p.obstacles.enumerated(){
            guard b.serial==i,[b.x,b.y,b.z,b.w,b.d,b.h,b.top].allSatisfy(\.isFinite),b.w>0,b.d>0,b.h>0,b.top==b.y+b.h,
                  ["slab","rock","canopy","orchid","gallery","copper"].contains(b.shape),b.area>=0,b.area<=8 else{throw CityAdvancedChaseWorldError.invalidWorld}
            if let r=b.rail {
                guard b.shape=="slab",r.count==4,r.allSatisfy(\.isFinite),abs(r[0]*r[0]+r[1]*r[1]-1)<1e-10,r[2]>0,r[3]>0 else{throw CityAdvancedChaseWorldError.invalidWorld}
            }
            if ["canopy","orchid","gallery","copper"].contains(b.shape){
                guard let c=b.column,c.height>0,c.base>0,c.tip>=0,c.apothem>0,c.apothem<=1,
                      [c.height,c.base,c.tip,c.dx,c.dz,c.apothem].allSatisfy(\.isFinite),
                      c.faces.count==(["canopy":9,"orchid":7,"gallery":6,"copper":4][b.shape]!),
                      c.faces.allSatisfy({$0.count==2 && $0.allSatisfy(\.isFinite)}) else{throw CityAdvancedChaseWorldError.invalidWorld}
            }else if b.column != nil {throw CityAdvancedChaseWorldError.invalidWorld}
            if let r=b.profile {
                guard b.shape=="rock",r.ratio>0,r.split>0,r.split<=1,r.base>0,r.middle>=0,r.end>=0,
                      r.axes.count==8,r.axes.allSatisfy(\.isFinite),r.spurShape.faces.count==5,
                      r.spurShape.faces.allSatisfy({$0.count==2 && $0.allSatisfy(\.isFinite)}),
                      r.spurs.count==0 || r.spurs.count==4 else{throw CityAdvancedChaseWorldError.invalidWorld}
            }
        }
        // Actual source nearby ordering need not be re-sorted. Keep it
        // exactly; forbid invalid or repeated serials in any sealed chunk.
        for ids in p.nearby {
            guard Set(ids).count==ids.count,ids.allSatisfy({p.obstacles.indices.contains($0)}) else{throw CityAdvancedChaseWorldError.invalidWorld}
        }
        return .init(pack:p,heights:terrain.heightField)
    }
    private static func coordinate(_ x:Double,_ z:Double)throws {
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate else{throw CityAdvancedChaseWorldError.invalidCoordinate}
    }
    func baseHeight(x:Double,z:Double)throws->Double {
        try Self.coordinate(x,z)
        let u=(CityTileGrid.wrap(x)+1080)/3,v=(CityTileGrid.wrap(z)+1080)/3
        let i=Int(floor(u)),j=Int(floor(v)),a=u-floor(u),b=v-floor(v)
        return heights.withUnsafeBytes { raw in
            func h(_ x:Int,_ z:Int)->Double{
                let p=(z%720*720+x%720)*4
                return Double(Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:p,as:UInt32.self))))
            }
            // Exact original atlas heightAt; piecewise triangle, NOT
            // nearest vertex, bilinear, physical curbs or wheel height.
            let left=h(i,j),right=h(i+1,j),bottom=h(i,j+1),far=h(i+1,j+1)
            if a+b<=1{let edge=a*right+b*bottom;return edge+left*(1-a-b)}
            return (1-b)*right+(1-a)*bottom+(a+b-1)*far
        }
    }
    /// Original upright/sheared column half-space clip, including vertical
    /// clearance and original supplied source-generated normals/apothem.
    private static func column(_ faces:[[Double]],_ apothem:Double,_ h:Double,_ base:Double,_ tip:Double,
                               _ x:Double,_ y:Double,_ z:Double,_ dx:Double,_ dy:Double,_ dz:Double,_ limit:Double,_ pad:Double)->Double{
        let vertical=0.28
        var first=0.0,last=limit
        if abs(dy)<1e-8{if y < -vertical || y>h+vertical{return limit}}
        else {
            let a=(-vertical-y)/dy,c=(h+vertical-y)/dy
            first=max(first,min(a,c));last=min(last,max(a,c));if first>=last{return limit}
        }
        let slope=(tip-base)/h*apothem,support=apothem*base+slope*y+abs(slope)*vertical+pad
        for face in faces {
            let nx=face[0],nz=face[1],gap=support-nx*x-nz*z,speed=nx*dx+nz*dz-slope*dy
            if abs(speed)<1e-8{if gap<0{return limit}}
            else if speed>0{last=min(last,gap/speed)}else{first=max(first,gap/speed)}
            if first>=last{return limit}
        }
        return first
    }
    private static func band(_ p:Profile,_ x:Double,_ y:Double,_ z:Double,_ dx:Double,_ dy:Double,_ dz:Double,
                             _ bottom:Double,_ top:Double,_ r0:Double,_ r1:Double,_ limit:Double,_ pad:Double)->Double{
        let vertical=0.28,slope=(r1-r0)/(top-bottom)
        var first=0.0,last=limit
        if abs(dy)<1e-8{if y<bottom-vertical || y>top+vertical{return limit}}
        else {
            let t0=(bottom-vertical-y)/dy,t1=(top+vertical-y)/dy
            first=max(first,min(t0,t1));last=min(last,max(t0,t1));if first>=last{return limit}
        }
        for i in stride(from:0,to:p.axes.count,by:2){
            let nx=p.axes[i],nz=p.axes[i+1],X=abs(nx),Z=p.ratio*abs(nz)
            let scale=max(X,Z,0.7071067811865476*(X+Z))
            let support=scale*(r0+slope*(y-bottom)+abs(slope)*vertical)+pad
            let point=x*nx+z*nz,delta=dx*nx+dz*nz,grade=scale*slope*dy
            for sign in [-1.0,1.0]{
                let gap=support-sign*point,speed=sign*delta-grade
                if abs(speed)<1e-8{if gap<0{return limit}}
                else if speed>0{last=min(last,gap/speed)}else{first=max(first,gap/speed)}
                if first>=last{return limit}
            }
        }
        return first
    }
    private static func rock(_ p:Profile,_ b:Solid,_ x:Double,_ y:Double,_ z:Double,_ dx:Double,_ dy:Double,_ dz:Double,_ limit:Double,_ pad:Double)->Double{
        let split=b.y+b.h*p.split
        let first=band(p,x,y,z,dx,dy,dz,b.y,split,p.base,p.middle,limit,pad)
        var hit=p.split<1 ? band(p,x,y,z,dx,dy,dz,split,b.top,p.middle,p.end,first,pad):first
        for v in p.spurs{
            hit=column(p.spurShape.faces,p.spurShape.apothem,v.h,v.r,0,x-v.x,y-b.y,z-v.z,dx,dy,dz,hit,pad)
        }
        return hit
    }
    func boom(_ ray:CityChaseRay)throws->CityChaseRayReceipt {
        let p=ray,sn=p.sn,cs=p.cs,length=p.length,rise=p.rise
        try Self.coordinate(p.x,p.z)
        guard [sn,cs,p.y,rise,length].allSatisfy(\.isFinite),abs(sn*sn+cs*cs-1)<1e-10,
              (0...7.53).contains(length),abs(rise)<=50,(-100...600).contains(p.y) else{throw CityAdvancedChaseWorldError.invalidRay}
        let mx=p.x-sn*length*0.5,mz=p.z+cs*length*0.5
        try Self.coordinate(mx,mz)
        let tile=try CityTileGrid.owner(mx,mz),ids=pack.nearby[tile]
        let ix=abs(sn)<1e-8 ? 1e9 : -1/sn,iz=abs(cs)<1e-8 ? 1e9 : 1/cs,iy=abs(rise)<1e-8 ? 1e9:length/rise
        let dy=length>0 ? rise/length:0
        var allowed=length,limits=[Int]()
        for id in ids {
            let b=pack.obstacles[id],old=allowed,pad=b.kind=="tower" ? 0.65:0.37,x=CityTileGrid.wrap(b.x-p.x),z=CityTileGrid.wrap(b.z-p.z)
            // Tape shelters fracture in original dynamic game state. Without
            // an authenticated live shelter table, never guess whether a
            // potentially intersecting slab still exists. Unrelated shelter
            // neighbors outside the original broad phase are harmless.
            if b.dynamic && abs(x)<=b.w*0.5+0.37+allowed && abs(z)<=b.d*0.5+0.37+allowed {
                throw CityAdvancedChaseWorldError.unavailableShelterState
            }
            if let c=b.column {
                let r=(b.shape=="canopy" ? 4.6:b.w*0.5)+pad+allowed
                if abs(x)<r && abs(z)<r{
                    if b.shape=="copper"{
                        let t=(p.y-b.y)/c.height,rate=dy/c.height
                        allowed=Self.column(c.faces,c.apothem,c.height,c.base,c.tip,-x-t*c.dx,p.y-b.y,-z-t*c.dz,-sn-rate*c.dx,dy,cs-rate*c.dz,allowed,pad)
                    }else{
                        allowed=Self.column(c.faces,c.apothem,c.height,c.base,c.tip,-x,p.y-b.y,-z,-sn,dy,cs,allowed,pad)
                    }
                }
                if allowed<old{limits.append(id)};continue
            }
            if b.shape=="rock"{
                if abs(x)>b.w*0.66+pad+allowed{continue}
                let depth=b.area==6 ? max(b.d*0.66,0.37*b.d+0.275*b.w):b.d*0.66
                if abs(z)>depth+pad+allowed{continue}
                if let profile=b.profile{
                    allowed=Self.rock(profile,b,-x,p.y,-z,-sn,dy,cs,allowed,pad)
                    if allowed<old{limits.append(id)};continue
                }
            }
            let w=0.5*b.w+pad,d=0.5*b.d+pad
            if abs(x)>w+allowed || abs(z)>d+allowed{continue}
            var X=x,Z=z,W=w,D=d,I=ix,J=iz
            if let r=b.rail{
                X=x*r[0]-z*r[1];Z=x*r[1]+z*r[0]
                let dx = -sn*r[0]-cs*r[1],dz = -sn*r[1]+cs*r[0]
                I=abs(dx)<1e-8 ? 1e9:1/dx;J=abs(dz)<1e-8 ? 1e9:1/dz;W=r[2]+pad;D=r[3]+pad
            }
            let x0=(X-W)*I,x1=(X+W)*I,z0=(Z-D)*J,z1=(Z+D)*J
            let y0=(b.y-p.y-0.28)*iy,y1=(b.top-p.y+0.28)*iy
            let first=max(0,min(x0,x1),min(y0,y1),min(z0,z1)),last=min(allowed,max(x0,x1),max(y0,y1),max(z0,z1))
            if first<last{allowed=first;limits.append(id)}
        }
        return .init(ray:ray,midpointTile:tile,nearby:ids,limits:limits,allowed:allowed)
    }
}
