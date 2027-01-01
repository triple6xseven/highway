import Foundation

/// Source-only, locked review inventory. Its rows describe source identity
/// and component review status, not a physical archive scope, driver
/// permission, wall response, prop lifetime or runtime active lease.
/// The single actual storage owner still authenticates every tile read.
struct CityNorth118Capabilities {
    enum Failure:Error,Equatable {case seal,source,unlistedOwner,unlistedRecord}
    enum Prior:String,Decodable {case combined41,wave48,northPending}
    enum StaticReview:String,Decodable {case wave48FaceReceipt,towerFacePrimitive,nullRockComponent,ordinaryRectComponent,flaggedRectPlacementSkip}
    enum StreetReview:String,Decodable {case contactRefused,wave48PalmReceipt,invisibleLocalMarker,wave48PrimitiveReceipt,existingPrimitiveCandidate}
    struct Owner:Decodable {
        let id,x,z,region,seed:Int,prior:Prior
        let heightSHA,collisionSHA:String,collisionBytes:Int
        let staticOwned,staticNearby:[Int],wallRows:[UInt16]
        let streetOwned,streetReferences:[Int],pool:Int?,ramps:[Int]
    }
    struct StaticRule:Decodable {
        let serial,owner:Int,refs:[Int],kind:String,area:Int
        let flags:[String:String],geometry:[String],review:StaticReview
        /// Only original verified record identity; all optional raw flags
        /// must match, even flags not representable in old CityStaticCollider.
        func matches(_ b:CityFullStaticRecord)throws->Bool {
            guard b.serial==serial,b.kind.rawValue==kind,b.area==area,
                  try CityTileGrid.owner(b.x,b.z)==owner,geometry.count==7,
                  b.extensionMouth==nil,b.heliosPost==nil,b.marketCounter==nil,
                  b.tapeBeachShelter==nil,b.galleryLamp==nil,b.glasslineCourt==nil,b.shelterId==nil,
                  b.stage==nil,b.mouthRail==nil,b.orchidStem==nil,b.copperStem==nil else{return false}
            var f=[String:String]()
            if let v=b.meetGate{f["meetGate"]=v};if let v=b.districtFixture{f["districtFixture"]=v};if let v=b.vistaSupport{f["vistaSupport"]=v}
            return f==flags && zip([b.x,b.y,b.z,b.w,b.d,b.h,b.top],geometry).allSatisfy{UInt64($0.1,radix:16)==$0.0.bitPattern}
        }
    }
    struct StreetRule:Decodable {
        let id,owner:Int,kind:String,review:StreetReview,mask:Int,refs:[Int]
        init(from decoder:Decoder)throws {
            var c=try decoder.unkeyedContainer()
            id=try c.decode(Int.self);owner=try c.decode(Int.self);kind=try c.decode(String.self)
            review=try c.decode(StreetReview.self);mask=try c.decode(Int.self);refs=try c.decode([Int].self)
            guard c.isAtEnd else{throw Failure.source}
        }
        /// Coordinate and exact optional-presence identity; numeric fields
        /// and candidate-bin order remain source authenticated by the tile
        /// payload SHA, not a redundant reserialized float table.
        func matches(_ b:CityFullStreetRecord)throws->Bool {
            let present=[b.yaw != nil,b.radius != nil,b.gx != nil,b.gz != nil,b.seed != nil,b.delay != nil,b.zone != nil,b.across != nil,b.sibling != nil]
            let m=present.enumerated().reduce(0){$0|($1.element ? 1<<$1.offset:0)}
            return try b.id==id && b.kind.rawValue==kind && CityTileGrid.owner(b.x,b.z)==owner && m==mask
        }
    }
    struct Seam:Decodable {
        let a,b:Int,axis:String,wrap:Bool
        init(from decoder:Decoder)throws {
            var c=try decoder.unkeyedContainer()
            a=try c.decode(Int.self);b=try c.decode(Int.self);axis=try c.decode(String.self);wrap=try c.decode(Bool.self)
            guard c.isAtEnd else{throw Failure.source}
        }
    }
    struct SampledLane:Decodable {
        let a,b:Int,axis:String,offset:Double,needed:[Int],peak:Int,maxGrade:Double,sourceLabels:[String]
    }
    struct ExternalStreetOwner:Decodable {
        let id,owner:Int,refs:[Int]
        init(from decoder:Decoder)throws {
            var c=try decoder.unkeyedContainer()
            id=try c.decode(Int.self);owner=try c.decode(Int.self);refs=try c.decode([Int].self)
            guard c.isAtEnd else{throw Failure.source}
        }
    }
    private struct Wire:Decodable {
        let schema:Int,sourceRevision,sourceTree,collisionSourceSHA,collisionManifestSHA,heightManifestSHA,combined41SHA,wave48SHA,corridorSHA:String
        let owners:[Owner],statics:[StaticRule],streets:[StreetRule],seams:[Seam],sampledLanes:[SampledLane],falseLinearAdjacency:[[Int]],externalStreetOwnerRefs:[ExternalStreetOwner]
    }
    struct VerifiedOwner {
        let descriptor:Owner
        let source:CityFullCollisionTile
        let height:Data
    }
    static let sourceBytes=320_363,sourceSHA="6c6f227e340a3124bc421d2da9632eee1f217df3c1dbe00b97bdb29bc9f42385"
    static let combined41SHA="3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69"
    static let wave48SHA="1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949"
    private let wire:Wire
    private let owners:[Int:Owner],statics:[Int:StaticRule],streets:[Int:StreetRule]
    var ownersInReview:[Owner]{wire.owners}
    var staticReviewRows:[StaticRule]{wire.statics}
    var streetReviewRows:[StreetRule]{wire.streets}
    var heightSeams:[Seam]{wire.seams}
    var originalSampledLanes:[SampledLane]{wire.sampledLanes}
    var externalStreetOwners:[ExternalStreetOwner]{wire.externalStreetOwnerRefs}
    var misleadingLinearAdjacency:[[Int]]{wire.falseLinearAdjacency}
    init(data:Data)throws {
        guard data.count==Self.sourceBytes,CityArchiveDigest.hex(data)==Self.sourceSHA,
              let p=try? JSONDecoder().decode(Wire.self,from:data),p.schema==1,
              p.sourceRevision==CityFullHeightStore.sourceRevision,p.sourceTree==CityFullHeightStore.sourceTree,
              p.heightManifestSHA==CityFullHeightStore.manifestSHA,p.collisionSourceSHA==CityFullCollisionStore.sourceSHA,p.collisionManifestSHA==CityFullCollisionStore.manifestSHA,
              p.combined41SHA==Self.combined41SHA,p.wave48SHA==Self.wave48SHA,
              p.corridorSHA=="1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a",
              p.owners.count==118,p.statics.count==267,p.streets.count==2639,p.seams.count==190,p.sampledLanes.count==130,
              Self.sortedUnique(p.owners.map(\.id),limit:324),Self.sortedUnique(p.statics.map(\.serial),limit:1369),Self.sortedUnique(p.streets.map(\.id),limit:11310) else{throw Failure.seal}
        let o=Dictionary(uniqueKeysWithValues:p.owners.map{($0.id,$0)})
        let s=Dictionary(uniqueKeysWithValues:p.statics.map{($0.serial,$0)})
        let r=Dictionary(uniqueKeysWithValues:p.streets.map{($0.id,$0)})
        guard p.owners.filter({$0.prior == .combined41}).count==41,p.owners.filter({$0.prior == .wave48}).count==7,p.owners.filter({$0.prior == .northPending}).count==70 else{throw Failure.source}
        for t in p.owners {
            guard t.x==t.id%18*120-1080,t.z==t.id/18*120-1080,(0..<9).contains(t.region),t.heightSHA.count==64,t.collisionSHA.count==64,
                  t.collisionBytes>0,t.wallRows.count==16,Self.sortedUnique(t.staticOwned,limit:1369),Self.sortedUnique(t.staticNearby,limit:1369),
                  Self.sortedUnique(t.streetOwned,limit:11310),Self.sortedUnique(t.streetReferences,limit:11310),
                  Set(t.staticOwned).isSubset(of:Set(t.staticNearby)),Set(t.streetOwned).isSubset(of:Set(t.streetReferences)) else{throw Failure.source}
            if t.prior != .combined41 {
                guard t.pool==nil,t.ramps.isEmpty,t.staticNearby.allSatisfy({s[$0]?.refs.contains(t.id)==true}),t.streetReferences.allSatisfy({r[$0]?.refs.contains(t.id)==true}) else{throw Failure.source}
            }
        }
        for q in p.statics {
            guard let ow=o[q.owner],ow.region==q.area,ow.staticOwned.contains(q.serial),Self.sortedUnique(q.refs,limit:324),
                  q.refs.contains(q.owner),q.geometry.count==7,q.geometry.allSatisfy({$0.count==16&&UInt64($0,radix:16) != nil}),
                  q.refs.allSatisfy({o[$0]?.staticNearby.contains(q.serial) ?? true}) else{throw Failure.source}
        }
        for q in p.streets {
            guard Self.sortedUnique(q.refs,limit:324),q.refs.contains(q.owner),(0...255).contains(q.mask),
                  (0..<324).contains(q.owner),q.refs.allSatisfy({o[$0]?.streetReferences.contains(q.id) ?? true}),
                  o[q.owner]?.streetOwned.contains(q.id) ?? true else{throw Failure.source}
        }
        for e in p.seams {
            guard o[e.a] != nil,o[e.b] != nil else{throw Failure.source}
            switch e.axis{
            case "E":guard e.b==e.a/18*18+(e.a%18+1)%18,e.wrap==(e.a%18==17)else{throw Failure.source}
            case "S":guard e.b==((e.a/18+1)%18)*18+e.a%18,e.wrap==(e.a/18==17)else{throw Failure.source}
            default:throw Failure.source
            }
        }
        for l in p.sampledLanes {
            guard p.seams.contains(where:{$0.a==l.a&&$0.b==l.b&&$0.axis==l.axis && !$0.wrap}),
                  (1...4).contains(l.peak),l.needed.count==l.peak,l.needed.allSatisfy({o[$0] != nil}),
                  l.maxGrade.isFinite,l.maxGrade>=0,l.offset.isFinite,(0...120).contains(l.offset) else{throw Failure.source}
        }
        guard p.seams.filter(\.wrap).count==1,p.falseLinearAdjacency==[[125,126,0],[143,144,0]],
              p.externalStreetOwnerRefs.map(\.id)==[7982,7986,7990],
              p.externalStreetOwnerRefs.allSatisfy({e in o[e.owner]==nil && r[e.id]?.owner==e.owner && r[e.id]?.refs==e.refs}) else{throw Failure.source}
        wire=p;owners=o;statics=s;streets=r
    }
    private static func sortedUnique(_ ids:[Int],limit:Int)->Bool{
        var prior = -1
        for id in ids{if id<=prior || id>=limit{return false};prior=id};return true
    }
    func ownerForReview(_ id:Int)throws->Owner{
        guard let t=owners[id]else{throw Failure.unlistedOwner};return t
    }
    /// A reference is deliberately not source ownership or contact permission.
    func staticReference(_ serial:Int,from ownerID:Int)throws->StaticRule?{
        let t=try ownerForReview(ownerID)
        guard t.staticNearby.contains(serial)else{return nil}
        return statics[serial] // old Combined41 uses its existing source seal.
    }
    func streetReference(_ id:Int,from ownerID:Int)throws->StreetRule?{
        let t=try ownerForReview(ownerID)
        guard t.streetReferences.contains(id)else{return nil}
        return streets[id]
    }
    func verifyOwner(_ id:Int,collision:CityFullCollisionStore,height:CityFullHeightStore)throws->VerifiedOwner{
        let q=try ownerForReview(id),t=try collision.verifiedTile(id),h=try height.verifiedTile(id)
        guard q.id==t.id,q.x==t.x,q.z==t.z,q.region==t.region,q.seed==t.seed,
              q.collisionBytes==t.encodedBytes,CityFullHeightDigest.hex(h)==q.heightSHA,
              q.staticOwned==t.staticOwned,q.staticNearby==t.staticNearby,q.wallRows==t.wallRows,
              q.streetOwned==t.streetOwned,q.streetReferences==Set(t.streetOwned).union(t.contactBins.joined()).sorted(),
              q.ramps==t.ramps.map(\.id),q.pool==t.pool?.index else{throw Failure.source}
        // Full collision store already authenticated current source manifest+
        // per-owner SHA before decoding t. Do not accept externally supplied
        // mutable decoded tile as equivalent to this borrow.
        for b in t.staticRecords {
            if let p=statics[b.serial] {
                guard p.refs.contains(id),try p.matches(b) else{throw Failure.source}
            }else if q.prior != .combined41{throw Failure.unlistedRecord}
        }
        for b in t.streetRecords {
            if let p=streets[b.id] {
                guard p.refs.contains(id),try p.matches(b)else{throw Failure.source}
            }else if q.prior != .combined41{throw Failure.unlistedRecord}
        }
        return .init(descriptor:q,source:t,height:h)
    }
}
