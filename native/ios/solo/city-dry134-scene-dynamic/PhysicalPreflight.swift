import Foundation
// Pure source data/geometry preflight only. No Stage or fake authority.
enum CityTileGrid { static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6",sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1";static let world:Double=2160,half:Double=1080;static func wrap(_ x: Double) -> Double { x - world * floor((x + half) / world) };static func owner(_ x:Double,_ z:Double)throws->Int{Int(floor((wrap(x)+half)/120))+18*Int(floor((wrap(z)+half)/120))}}
enum CityStockTerrainUniforms {static let maximumClearHeliosFourTileSubmerged:Float=0.122}
enum CityFullCollisionStore {static let sourceSHA="cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48"}
enum CityDry134SceneGate {
    enum Failure:Error,Equatable {case coordinate,pressureWall,material,receipt,pine,source}
    static func requirePosition(x:Double,z:Double)throws {
        guard x.isFinite,z.isFinite,(-1080..<1080).contains(x),(-1080..<1080).contains(z) else{throw Failure.coordinate}
        let a=abs(CityTileGrid.wrap(x))-352+32,b=abs(CityTileGrid.wrap(z+840))-550+32
        let distance=hypot(max(a,0),max(b,0))+min(max(a,b),0)-32
        guard distance.isFinite,abs(distance)>=182 else{throw Failure.pressureWall}
    }
    static func requirePalette(_ p:[Float],rawDepth:Double?)throws {
        guard p.count==16,p.allSatisfy({$0.isFinite&&(0...1).contains($0)}),rawDepth==0,p[13]==0,
              (0...CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged).contains(p[12]) else{throw Failure.material}
    }
}

struct CityDry134PinePhysicalSeal {
    enum Failure:Error {case source,owner,footprint,candidate}
    static let sha="a1eeae38dc5e066159a40123a7887d027a65bb3df1af3312c12bbeed12975753"
    private struct Wire:Decodable {
        struct Shape:Decodable{let w,d,queryRange,mass,cs,sn:Double;let sound:String}
        struct Owner:Decodable{struct Bin:Decodable{let bin:Int,ids:[Int]};let owner:Int,owned,nearby:[Int],bins:[Bin]}
        let schema,ownerCount,contactOwnerCount,selected134PineRecordCount:Int
        let sourceRevision,sourceTree,sourceCollisionSHA:String
        let shape:Shape,counts:[String:Int],owners:[Owner]
        let actualCityStreetState,sourceOnly,noDriveGrant:Bool
    }
    let ownerIDs:Set<Int>
    private init(ownerIDs:Set<Int>){self.ownerIDs=ownerIDs}
    static func load(_ bytes:Data,pine:CityDry134PineSource)throws->Self {
        guard bytes.count==59338,CityArchiveDigest.hex(bytes)==sha else{throw Failure.source}
        let w=try JSONDecoder().decode(Wire.self,from:bytes),ids=Set(w.owners.map(\.owner))
        guard w.schema==1,w.sourceRevision==CityTileGrid.sourceRevision,w.sourceTree==CityTileGrid.sourceTree,w.sourceCollisionSHA==CityFullCollisionStore.sourceSHA,
              w.actualCityStreetState,w.sourceOnly,w.noDriveGrant,w.shape.w==0.22,w.shape.d==0.22,w.shape.queryRange==5,w.shape.mass==97,w.shape.cs==1,w.shape.sn==0,w.shape.sound=="wood",
              w.ownerCount==47,w.contactOwnerCount==47,w.selected134PineRecordCount==0,w.counts["owned"]==1331,w.counts["bins"]==11664,w.counts["pineRefs"]==2989,
              w.owners.count==47,ids.count==47,ids==pine.originalOwnerIDs,ids.isDisjoint(with:[223,241]),
              w.owners.flatMap(\.owned).sorted()==Array(CityDry134PineSource.pineIDs),
              w.owners.allSatisfy({o in o.bins.allSatisfy{(0..<36).contains($0.bin)&&$0.ids.allSatisfy(CityDry134PineSource.pineIDs.contains)}})
        else{throw Failure.source}
        return .init(ownerIDs:ids)
    }
    func requireClearFootprint(_ required:[Int],sourceCandidates:[Int])throws {
        guard (1...4).contains(required.count),required==Array(Set(required)).sorted(),ownerIDs.isDisjoint(with:required) else{throw Failure.footprint}
        guard !sourceCandidates.contains(where:CityDry134PineSource.pineIDs.contains)else{throw Failure.candidate}
    }
}

/// Pure geometric gate. This is intentionally not an authority: actual
/// footprint and current camera/lease are validated separately by Stage.
enum CityDry134DynamicRegion {
    enum Failure:Error,Equatable {case owner,keep,air,footprint,source,cache}
    enum Role:Equatable {case prior48,additionalDry}
    static let newOwners:Set<Int>=[223,241]
    static func role(x:Double,z:Double,owner:Int,prior:[Int])throws->Role {
        try CityDry134SceneGate.requirePosition(x:x,z:z)
        guard try CityTileGrid.owner(x,z)==owner else{throw Failure.owner}
        if prior.contains(owner){return .prior48}
        guard newOwners.contains(owner) else{throw Failure.owner}
        // Exact original keep near precondition at Eco reach. If near is
        // false the original resets local aura/motes, clears all batches and
        // returns before any Keep rows. No golden source-frame exemption.
        let radius=min(546.0,305.76*1.23),dx=CityTileGrid.wrap(480-x),dz=CityTileGrid.wrap(480-z)
        guard !(abs(dx)<radius+201&&abs(dz)<radius+284)else{throw Failure.keep}
        return .additionalDry
    }
}


@main enum PhysicalPreflight {enum Failure:Error{case negative};static func reject(_ action:()throws->Void)throws{do{try action()}catch{if error is Failure{throw error};return};throw Failure.negative};static func main()throws {
let e=URL(fileURLWithPath:CommandLine.arguments[1]);func read(_ n:String)throws->Data{try Data(contentsOf:e.appendingPathComponent(n))}
let pine=try CityDry134PineSource.load(catalogue:read("CityOriginalPinePlacements.generated.json"),geometry:read("DrySouthOriginalPine.native-source.bin"));let b=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]));let seal=try CityDry134PinePhysicalSeal.load(b,pine:pine);try seal.requireClearFootprint([223,241],sourceCandidates:[10,99]);try reject{try seal.requireClearFootprint([222,223],sourceCandidates:[])};try reject{try seal.requireClearFootprint([241,258],sourceCandidates:[])};try reject{try seal.requireClearFootprint([241],sourceCandidates:[6614])};try reject{_=try CityDry134PinePhysicalSeal.load(b.dropLast(),pine:pine)};guard try CityDry134DynamicRegion.role(x:-228,z:410,owner:223,prior:[]) == .additionalDry, try CityDry134DynamicRegion.role(x:-228,z:587.999,owner:241,prior:[]) == .additionalDry else{throw Failure.negative};try reject{_=try CityDry134DynamicRegion.role(x:-228,z:588.001,owner:241,prior:[])};try reject{_=try CityDry134DynamicRegion.role(x:-240.1,z:500,owner:240,prior:[])};try reject{_=try CityDry134DynamicRegion.role(x:-119,z:500,owner:242,prior:[])};try reject{_=try CityDry134DynamicRegion.role(x:-228,z:410,owner:241,prior:[])};print("DRY134_DYNAMIC_PHYSICAL_SOURCE_PREFLIGHT_PASS owners=\(seal.ownerIDs.count) negative=8 noStage=true noGPU=true")}}
