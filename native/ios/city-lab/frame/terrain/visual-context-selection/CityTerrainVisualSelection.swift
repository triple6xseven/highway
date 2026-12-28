import Foundation

/// New, uninstalled CPU-only selection owner. Nothing here authorizes a
/// Metal draw, physical tile, camera, traffic, street or stage transition.
enum CityTerrainVisualSelectionError:Error,Equatable {
    case unsupportedMetadata,invalidMetadata,invalidView
}
struct CityTerrainVisualInput:Equatable {
    let x,z:Double
    let eye:[Double]       // original source eye, unwrapped world coordinates
    let planes:[[Double]] // actual normalized WebGL Three frustum, n.xyz,c
    let reach:Double
    let width,height:Int
    let tick:Int          // evidence only; not a cache generation
}
struct CityTerrainVisualRow:Equatable {
    let patch,owner:Int
    let worldXWord,worldZWord:UInt32
    let districtFinish:Bool
}
/// Four immutable source template identities shared by eight bins.
/// No per-instance template geometry or texture table here.
enum CityTerrainTemplate:Int {case flat,full,step2,step4}
struct CityTerrainVisualBin:Equatable {
    let index:Int
    let rows:[CityTerrainVisualRow]
    fileprivate init(index:Int,rows:[CityTerrainVisualRow]){self.index=index;self.rows=rows}
    var template:CityTerrainTemplate {CityTerrainTemplate(rawValue:index%4)!}
    var outer:Bool {index>=4}
}
struct CityTerrainVisualContext {
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let regionSHA256="912ba4b2fd1c625fe6912b44eabd4887d0339d74f445833035da418495f64e82"
    static let regionBytes=1296*32
    private struct Region {
        let low,high,full,coarse:Double
        let flags:UInt32
        var flat:Bool {flags&1 != 0}
        var curved:Bool {flags&2 != 0}
        var districtFinish:Bool {flags&4 != 0}
    }
    private let regions:[Region]
    /// Verifies the independently generated producer bytes once. No hash,
    /// JSON parse, GPU lookup or duplicated geometry in select().
    init(_ bytes:Data)throws {
        guard bytes.count==Self.regionBytes,CityArchiveDigest.hex(bytes)==Self.regionSHA256 else{throw CityTerrainVisualSelectionError.unsupportedMetadata}
        regions=try bytes.withUnsafeBytes{raw in
            var result=[Region]();result.reserveCapacity(1296)
            for i in 0..<1296 {
                let p=i*32
                func word(_ o:Int)->UInt32 {UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:p+o,as:UInt32.self))}
                func real(_ o:Int)->Double {Double(bitPattern:UInt64(littleEndian:raw.loadUnaligned(fromByteOffset:p+o,as:UInt64.self)))}
                let r=Region(low:Double(Float(bitPattern:word(0))),high:Double(Float(bitPattern:word(4))),
                             full:real(8),coarse:real(16),flags:word(24))
                let x=Double(i%36*60-1050),z=Double(i/36*60-1050),pad=31.0
                let district=(abs(x)<73+pad && abs(z)<73+pad)||(abs(x-480)<218+pad && abs(z-480)<249+pad)||(abs(x+480)<19.43+pad && abs(z)<247+pad)
                guard word(28)==0,r.flags & ~UInt32(7)==0,r.low.isFinite,r.high.isFinite,r.low<=r.high,
                      r.full.isFinite,r.coarse.isFinite,r.full>=0,r.coarse>=0,r.flat==(r.low==r.high && !r.curved),
                      !(r.flat||r.curved)||(r.full==0 && r.coarse==0),district==r.districtFinish else{throw CityTerrainVisualSelectionError.invalidMetadata}
                result.append(r)
            }
            return result
        }
    }
    private static func wrap(_ x:Double)->Double {x-2160*floor((x+1080)/2160)}
    private struct Axis {let id:Int,origin,squared:Double}
    private static func span(_ p:Double,_ r:Int,_ end:Int)->[Axis]{
        let base=Int(floor((p+1080)/60))
        return (-r..<end).map{i in
            let id=((base+i)%36+36)%36,d=wrap(Double(id*60-1050)-p)
            return .init(id:id,origin:p+d,squared:d*d)
        }
    }
    static func validate(_ v:CityTerrainVisualInput)throws {
        guard v.tick>=0,v.x.isFinite,v.z.isFinite,abs(v.x)<=1e7,abs(v.z)<=1e7,
              v.eye.count==3,v.eye.allSatisfy({$0.isFinite && abs($0)<=1e7}),
              v.planes.count==6,v.planes.allSatisfy({p in
                guard p.count==4,p.allSatisfy({$0.isFinite}),abs(p[3])<=1e8 else{return false}
                return abs(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]-1)<=1e-10
              }),v.reach.isFinite,(292...464).contains(v.reach),(128...16384).contains(v.width),(128...16384).contains(v.height) else{
            throw CityTerrainVisualSelectionError.invalidView
        }
    }
    private static func intersects(_ planes:[[Double]],x:Double,z:Double,_ region:Region)->Bool {
        // Original Three.Frustum.intersectsBox: choose the positive
        // extreme corner of the AABB for each plane, then strict < 0.
        // This is the scalar fallback of the exact source's row cull;
        // it does not trust or need a second per-row bound approximation.
        for p in planes {
            let a=p[0]>0 ? x+30:x-30
            let b=p[1]>0 ? region.high+0.04:region.low-0.04
            let c=p[2]>0 ? z+30:z-30
            if a*p[0]+b*p[1]+c*p[2]+p[3]<0{return false}
        }
        return true
    }
    func select(_ v:CityTerrainVisualInput)throws->[CityTerrainVisualBin] {
        try Self.validate(v)
        let reach=v.reach+30*1.42,reach2=reach*reach,solid=v.reach*0.79-0.1,solid2=solid*solid
        let tolerance=min(0.004,1.42/max(400,Double(v.height)))
        let r=Int(ceil(reach/60+0.5)),end=min(r+1,36-r)
        let xs=Self.span(v.x,r,end),zs=Self.span(v.z,r,end)
        var bins=[[CityTerrainVisualRow]](repeating:[],count:8)
        for z in zs where z.squared<=reach2 {
            for x in xs {
                let d2=x.squared+z.squared,id=z.id*36+x.id
                if d2>reach2{continue}
                let reg=regions[id]
                if !Self.intersects(v.planes,x:x.origin,z:z.origin,reg){continue}
                var level=reg.flat ? 0:1
                if level==1 && !reg.curved && d2>113*113 {
                    let threshold=(sqrt(d2)-30)*tolerance
                    level=reg.coarse<threshold ? 3:reg.full<threshold ? 2:1
                }
                let fx=abs(x.origin-v.eye[0])+30,fz=abs(z.origin-v.eye[2])+30,fy=max(abs(reg.low-v.eye[1]),abs(reg.high-v.eye[1]))
                if fx*fx+fz*fz+fy*fy>=solid2{level+=4}
                let row=CityTerrainVisualRow(patch:id,owner:z.id/2*18+x.id/2,
                    worldXWord:Float(x.origin).bitPattern,worldZWord:Float(z.origin).bitPattern,districtFinish:reg.districtFinish)
                bins[level].append(row)
            }
        }
        return bins.enumerated().map{.init(index:$0.offset,rows:$0.element)}
    }
}

/// Process-local, single-owner selection cache. A caller must explicitly
/// invoke cut() on real Recover/Restart/focus retirement; shared tick,
/// coordinate, clock or hash does not imply a continuing visual owner.
/// A receipt is only current CPU selection evidence, NEVER draw permission.
@MainActor final class CityTerrainVisualSelectionCache {
    struct Run:Equatable {fileprivate let token:UUID}
    struct Receipt {
        fileprivate let run:Run
        fileprivate let selectionID:UUID
        let input:CityTerrainVisualInput
        let bins:[CityTerrainVisualBin]
    }
    private let context:CityTerrainVisualContext
    private(set) var projectionCount=0,hitCount=0
    private var run:Run?,current:Receipt?
    init(_ context:CityTerrainVisualContext){self.context=context}
    func begin()->Run? {
        guard run==nil else{return nil}
        let next=Run(token:UUID());run=next;current=nil;return next
    }
    func cut(_ previous:Run)->Run? {
        guard run==previous else{return nil}
        let next=Run(token:UUID());run=next;current=nil;return next
    }
    @discardableResult func retire(_ previous:Run)->Bool {
        guard run==previous else{return false}
        current=nil;run=nil;return true
    }
    func select(_ input:CityTerrainVisualInput,run requested:Run)throws->Receipt? {
        guard run==requested else{return nil}
        if let latest=current,latest.input==input {hitCount &+= 1;return latest}
        // Retire old CPU evidence before processing a changed/invalid view.
        current=nil
        let rows=try context.select(input)
        let next=Receipt(run:requested,selectionID:UUID(),input:input,bins:rows)
        projectionCount &+= 1;current=next;return next
    }
    func isCurrentSelection(_ receipt:Receipt)->Bool {
        run==receipt.run && current?.selectionID==receipt.selectionID
    }
}
