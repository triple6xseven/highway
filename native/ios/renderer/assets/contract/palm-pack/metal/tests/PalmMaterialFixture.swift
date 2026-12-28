import Foundation

/// Shared acceptance data from exact original City renderer/geometry and
/// CPU source material raster, independent of the actual Metal adapter.
struct PalmMaterialFixture:Decodable {
    struct Site:Decodable {let site:NativePalmPlacement;let matrix:[Float]}
    struct Pixel:Decodable {let x,y:Int;let rgba:[UInt8]}
    struct Sensitive:Decodable {let x,y,delta:Int}
    struct Frame:Decodable {
        let name:String;let reach:Float;let pc:Bool
        let submerged,abyss,storm:Float
        let samples:[Pixel];let visiblePixels,stableVisibleSamples,stableHiddenSamples,sensitiveCount:Int
    }
    let sourceRevision,packSHA:String
    let shaderSHA:[String:String]
    let width,height:Int
    let eye,haze,projection:[Float]
    let player:NativePalmPlayerImage;let sites:[Site];let frames:[Frame];let sensitive:[Sensitive]

    struct Failure:Error,CustomStringConvertible {let description:String;init(_ text:String){description=text}}
    static func require(_ yes:Bool,_ why:String)throws {if !yes{throw Failure(why)}}
    func check()throws->NativePalmDrawBatch {
        try Self.require(sourceRevision==NativePalmPack.sourceRevision && packSHA==NativePalmPack.packSHA &&
            shaderSHA==["stockV":"f10e5d3338456942a5c0bde7ef51875ce20ae23349db0b3f14f85232fa51d67b",
                "stockF":"4dd408fb24c419e70598094748a314da655b19b0f1492b3f2edff58a3f2bcdef",
                "pcV":"3dffb34d5c08b70680b68eb15ad2eadb60ac049ae225e0e86db2a7aa019dfcc8",
                "pcF":"a321475c6a6f59dca8ddc03f771dc085b01d3c0d2df3dc861bac8c092a2994e5"],"exact pinned source fixture identity")
        try Self.require(width==512 && height==320 && eye.count==3 && haze.count==3 && projection.count==16 &&
            sites.map(\.site.id)==[6567,6605],"actual two source Palm sites and physical framebuffer")
        let draws=try sites.map{row->NativePalmDrawSite in
            guard let m=try NativePalmInstance.matrix(site:row.site,player:player,time:0)else{throw Failure("missing actual source matrix")}
            try Self.require(m.elements==row.matrix,"bit-exact source City instance matrix")
            return .init(siteID:row.site.id,matrix:m)
        }
        let batch=try NativePalmDrawBatch(draws)
        try Self.require(batch.siteIDs==[6567,6605] && batch.instanceConstantBytes==128,"actual identity and exact matrix constants")
        try Self.require(frames.map(\.name)==["stock","pc-dry","pc-submerged","pc-weather","dissolve","far-hidden"],"actual six reference modes")
        for frame in frames {
            _=try parameters(frame)
            try Self.require(frame.samples.count>=100 && frame.samples.allSatisfy {p in
                (0..<width).contains(p.x) && (0..<height).contains(p.y) && p.rgba.count==4 &&
                (p.rgba[3]==0 || p.rgba[3]==255)
            },"bounded real raster samples")
        }
        try Self.require((7300...7700).contains(frames[0].visiblePixels) && frames[1].visiblePixels==frames[0].visiblePixels &&
            (4300...4800).contains(frames[4].visiblePixels) && frames[5].visiblePixels==0 && sensitive.count>=12 &&
            sensitive.allSatisfy{$0.delta>=5},"source stock/PC/dissolve sensitivity")
        return batch
    }
    func parameters(_ frame:Frame)throws->NativePalmMaterialParameters{
        try .init(eye:SIMD3(eye[0],eye[1],eye[2]),reach:frame.reach,hazeDisplay:SIMD3(haze[0],haze[1],haze[2]),
                  framebufferHeight:height,submerged:frame.submerged,abyss:frame.abyss,stormDensity:frame.storm)
    }
}
