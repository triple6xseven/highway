import Foundation

/// The two independently generated original source oracles are owned by
/// their existing replay/material lanes. No new Palm or terrain generator.
struct CompositeSourceOracle:Decodable {
    struct Case:Decodable {
        struct Site:Decodable {let id:Int;let matrix:[Float]}
        struct Patch:Decodable {let id,owner:Int;let centerX,centerZ:Float}
        let name:String,x,z,time:Double,tick:UInt64,reduced:Bool
        let hits:[NativePalmVisualHit],tiles,candidates:[Int],expected:[Site],terrain:[Patch]
    }
    let world,worldTree,art,artTree:String,ids:[Int],cases:[Case]
}
@MainActor final class CompositeFixture {
    struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    static func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
    static func need<T>(_ value:T?,_ label:String)throws->T {guard let value else{throw Failure("missing "+label)};return value}
    let binder:CityFrameBinding,ground:CityTerrainPack,textures:CityStockTerrainTextures
    let source:CompositeSourceOracle,stock:StockTerrainFixture
    private let descriptor:Data,root:URL
    private(set) var replay:CityVisualReplay
    private(set) var lease:CityTileLease
    init(args:[String])throws {
        guard args.count>=9 else{throw Failure("world witness Palm descriptor package terrain fixtures texture package replay oracle stock oracle")}
        let archive=try CityTileArchive.load(from:URL(fileURLWithPath:args[1])),witness=try Data(contentsOf:URL(fileURLWithPath:args[2]))
        let descriptor=try Data(contentsOf:URL(fileURLWithPath:args[3])),root=URL(fileURLWithPath:args[4],isDirectory:true)
        self.descriptor=descriptor;self.root=root
        ground=try StockTerrainFixture.loadPack(URL(fileURLWithPath:args[5]));textures=try StockTerrainFixture.loadTextures(ground,URL(fileURLWithPath:args[6]))
        source=try JSONDecoder().decode(CompositeSourceOracle.self,from:Data(contentsOf:URL(fileURLWithPath:args[7])))
        stock=try JSONDecoder().decode(StockTerrainFixture.self,from:Data(contentsOf:URL(fileURLWithPath:args[8])))
        try Self.require(source.world==CityTileGrid.sourceRevision && source.worldTree==CityTileGrid.sourceTree && source.art==NativePalmPack.sourceRevision && source.cases.count==31 && source.ids.count==12,"actual source replay identity")
        try stock.validate(ground,textures)
        binder=try CityFrameBinding(archive:archive,placementWitness:witness)
        lease=binder.worldCache.begin()
        replay=try Self.install(binder,descriptor,root,ground)
    }
    private static func install(_ binder:CityFrameBinding,_ descriptor:Data,_ root:URL,_ terrain:CityTerrainPack)throws->CityVisualReplay {
        #if canImport(CryptoKit)
        return try CityVisualReplay.install(binding:binder,palmDescriptor:descriptor,packageRoot:root,terrain:terrain)
        #else
        return try CityVisualReplay.installForHost(binding:binder,palmDescriptor:descriptor,packageRoot:root,terrain:terrain,
            streamDigest:{read in var data=Data();try read{data.append($0)};return try StockTerrainFixture.digest(data)},digest:StockTerrainFixture.digest)
        #endif
    }
    func sourceCase(_ name:String)throws->CompositeSourceOracle.Case {try Self.need(source.cases.first{$0.name==name},name)}
    func uniform(_ name:String)throws->CityStockTerrainUniforms {try CityStockTerrainUniforms(Self.need(stock.frames.first{$0.name==name},name).uniform)}
    func makePlan(_ c:CompositeSourceOracle.Case,culled:Bool=false)throws->CityVisualReplayPlan {
        let window=try Self.need(binder.worldCache.admit(c.tiles,lease:lease),"original owner window"),pose=CityFramePose(tick:c.tick,x:c.x,y:0,z:c.z,heading:0)
        let empty=try Self.need(binder.frame(window:window,generation:replay.generation,pose:pose,visibleProjectedPixels:[:]),"physical evidence")
        let keys=Dictionary(uniqueKeysWithValues:empty.physicalPalms.map{($0.id.sourceID,$0.id)})
        try Self.require(c.candidates.allSatisfy{keys[$0] != nil} && c.hits.allSatisfy{keys[$0.id] != nil},"original source owned candidates/hits")
        let visibility=culled ? [:]:Dictionary(uniqueKeysWithValues:c.candidates.map{(keys[$0]!,100.0)})
        let frame=try Self.need(binder.frame(window:window,generation:replay.generation,pose:pose,visibleProjectedPixels:visibility),"immutable original frame")
        let sample=CityVisualReplaySample(tick:c.tick,time:c.time,hits:Dictionary(uniqueKeysWithValues:c.hits.map{(keys[$0.id]!,$0)}),reducedMotion:c.reduced)
        return try Self.need(replay.plan(frame:frame,sample:sample),"accepted original plan")
    }
    func renewLease()throws {
        try Self.require(binder.worldCache.retire(lease),"retire old world owner");lease=binder.worldCache.begin()
    }
    func renewDescriptor()throws {replay=try Self.install(binder,descriptor,root,ground)}
}
