import Foundation

#if HIGHWAY_CITY_ORCHID_SOURCE_QUALIFICATION && HIGHWAY_CITY_STAGE_HOST_ONLY
/// Exact source-only tapered heptagon query adapter. Does not grant any
/// scope/lease/window or mutate vehicle/scene. Uses actual original
/// columnShape(7) constants to preserve JavaScript floating-point decisions.
struct CityOrchidSourceKernel {
    enum Failure:Error,Equatable {case owner,record,input}
    struct Contact:Equatable {let nx,nz,depth:Double}
    static let sourceRecordOwners:[Int:Int]=[1163:109,1164:110,1165:110,1166:111,1167:111,1168:112,1169:112,1170:112]
    private static let points:[(Double,Double)]=[(1,0),(0.6234898018587336,0.7818314824680298),(-0.22252093395631434,0.9749279121818236),(-0.900968867902419,0.43388373911755823),(-0.9009688679024191,-0.433883739117558),(-0.2225209339563146,-0.9749279121818236),(0.6234898018587334,-0.7818314824680299)]
    private static let faces:[(Double,Double)]=[(0.9009688679024191,0.4338837391175581),(0.22252093395631445,0.9749279121818236),(-0.6234898018587335,0.7818314824680299),(-1,1.2246467991473532e-16),(-0.6234898018587337,-0.7818314824680297),(0.22252093395631423,-0.9749279121818236),(0.900968867902419,-0.43388373911755834)]
    private static let apothem=0.9009688679024191
    private static let opposite = -1.0
    let record:CityFullStaticRecord
    let owner:Int
    private let h,base,tip:Double
    private init(record r:CityFullStaticRecord,owner:Int)throws {
        guard Self.sourceRecordOwners[r.serial]==owner,r.kind == .sceneProp,
              r.area==0,try CityTileGrid.owner(r.x,r.z)==owner,
              let stem=r.orchidStem,r.copperStem==nil,r.mouthRail==nil,
              stem.x==r.x,stem.y==r.y,stem.z==r.z,stem.h==r.h,
              r.top==r.y+r.h,r.h==stem.height+1,
              r.w==stem.base*2,r.d==stem.base*2,
              stem.base==0.065*stem.height,stem.tip==0.037*stem.height,
              r.h.isFinite,r.h>0,stem.base>stem.tip,stem.tip>0
        else{throw Failure.record}
        self.record=r;self.owner=owner;h=r.h;base=stem.base;tip=stem.tip
    }
    /// Exact authenticated source-only owner lookup. Existing product
    /// active matched cache cannot be used to mint another query owner.
    static func authenticated(owner:Int,store:CityFullCollisionStore)throws->[Self] {
        guard sourceRecordOwners.values.contains(owner),store.residentIDs.isEmpty else{throw Failure.owner}
        let tile=try store.verifiedTile(owner)
        let wanted=sourceRecordOwners.filter{$0.value==owner}.keys.sorted()
        let rows=tile.staticRecords.filter{wanted.contains($0.serial)}
        guard tile.id==owner,rows.map(\.serial)==wanted,
              wanted.allSatisfy(tile.staticOwned.contains),
              wanted.allSatisfy(tile.staticNearby.contains),tile.pool==nil,tile.ramps.isEmpty
        else{throw Failure.record}
        return try rows.map{try Self(record:$0,owner:owner)}
    }
    /// Original drive.floorAt skips orchidStem before any slab/top check.
    /// This is a geometry trait, not an authorized floor selection.
    var isDriveSlab:Bool{false}
    private func radius(at y:Double)->Double{
        base+(tip-base)*max(0,min(1,y/h))
    }
    private func valid(_ values:Double...)->Bool{values.allSatisfy{ $0.isFinite && abs($0)<=100_000 }}
    /// Original inOrchid takes relative horizontal coords and absolute y.
    func contains(x:Double,y:Double,z:Double,margin:Double=0)throws->Bool{
        guard valid(x,y,z,margin),margin>=0,margin<=5 else{throw Failure.input}
        let local=y-record.y
        if local<=0||local>=h{return false}
        let r=radius(at:local)*Self.apothem+margin
        return Self.faces.allSatisfy{nx,nz in nx*x+nz*z<r}
    }
    /// Exact original columnBoom clipping, not a camera resolution claim.
    func boom(x:Double,y:Double,z:Double,dx:Double,dy:Double,dz:Double,limit:Double,pad:Double)throws->Double{
        guard valid(x,y,z,dx,dy,dz,limit,pad),limit>=0,limit<=100,pad>=0,pad<=5 else{throw Failure.input}
        return CityAdvancedChaseWorld.originalColumnForOrchidSource(Self.faces.map{[$0.0,$0.1]},Self.apothem,h,base,tip,x,y-record.y,z,dx,dy,dz,limit,pad)
    }
    /// Original columnContact SAT on lowest overlapping tapered slice.
    /// Caller must separately prove vertical/hull broad phase and response
    /// dispatch; no strike/impulse, tip or flight state is generated here.
    func contact(x:Double,y:Double,z:Double,s:Double,c:Double,length:Double,width:Double,radius:Double)throws->Contact? {
        guard valid(x,y,z,s,c,length,width,radius),abs(s*s+c*c-1)<=1e-12,
              length>0,width>0,radius>0,length<=10,width<=10,radius<=1 else{throw Failure.input}
        let y=y-record.y
        if y>=h-0.035{return nil}
        let r=self.radius(at:y)
        var depth=Double.infinity,nxOut=0.0,nzOut=0.0
        func project(_ nx:Double,_ nz:Double,_ lo:Double,_ hi:Double)->Bool{
            let extent=length*abs(s*nx-c*nz)+width*abs(c*nx+s*nz)+radius
            let u=x*nx+z*nz
            let ahead=r*hi+extent-u,behind=u+extent-r*lo
            if ahead<=0||behind<=0{return false}
            if ahead<depth{depth=ahead;nxOut=nx;nzOut=nz}
            if behind<depth{depth=behind;nxOut = -nx;nzOut = -nz}
            return true
        }
        for (nx,nz) in Self.faces{if !project(nx,nz,Self.opposite,Self.apothem){return nil}}
        var minF=Double.infinity,maxF = -Double.infinity,minR=Double.infinity,maxR = -Double.infinity
        for (nx,nz) in Self.points{
            let f=s*nx-c*nz,a=c*nx+s*nz
            minF=min(minF,f);maxF=max(maxF,f);minR=min(minR,a);maxR=max(maxR,a)
        }
        guard project(s,-c,minF,maxF),project(c,s,minR,maxR) else{return nil}
        return Contact(nx:nxOut,nz:nzOut,depth:depth)
    }
}
#endif
