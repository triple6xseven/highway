import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif

/// X41 additive, source-locked resource reader. Presence of these bytes
/// creates no stage, playable mode, frame permission, player lease or
/// collision authority. Legacy resources retain their existing owners.
/// In particular the 324-tile NPC atlas and five read-only contact strips
/// cannot be used to admit a foreign player center; facade IDs are visual.
struct CityHeliosProductResourcesV1 {
    enum Failure:Error,Equatable {case layout(String),size(String),source(String),identity}
    static let rootName="CityHeliosProductAssetsV1"
    static let manifestName="HeliosProductManifest.v1.json"
    static let manifestBytes=2150
    static let manifestSHA="4b42e16313243f2cb4fef873cd32aa71da8f58ab3d5ee299d86eeb5d9cbc630e"
    private static let physicalIDs=[133,134,135,136,151,154,169,170,171,187,188,189,190]
    private static let haloPairs=[[133,132],[136,137],[151,150],[154,155],[190,191]]
    private struct Row:Decodable,Equatable {let path,authority,sha256,sourcePath:String;let bytes:Int}
    private struct Legacy:Decodable {
        let productSource,receiptSHA256,buildManifestSHA256,publishedIPASHA256:String
        let resourceCount,previewPayloadCount,resourceBytes:Int
    }
    private struct Manifest:Decodable {
        let schema,npcBaseTileCount,payloadBytes:Int
        let kind,sourceRevision,sourceTree,reviewedBase:String
        let activation:Bool
        let physicalTiles,excludedPlayerTiles,visualFacadeTiles:[Int]
        let haloPairs:[[Int]]
        let legacy:Legacy,files:[Row]
    }
    let physicalArchive:CityTileArchive
    let trafficTerrain:CityTrafficOnlyTerrain
    let contactHalo:CityHeliosContactHalo
    private let facadeRoot:URL

    private init(physicalArchive:CityTileArchive,trafficTerrain:CityTrafficOnlyTerrain,contactHalo:CityHeliosContactHalo,facadeRoot:URL){
        self.physicalArchive=physicalArchive;self.trafficTerrain=trafficTerrain;self.contactHalo=contactHalo;self.facadeRoot=facadeRoot
    }

    /// The caller explicitly requests this separate package. No search,
    /// auto-detection, optional fallback or change to the X35 default.
    static func locate(in bundle:Bundle)throws->Self{
        guard let r=bundle.resourceURL else{throw Failure.layout("bundle")}
        return try load(root:r.appendingPathComponent(rootName,isDirectory:true))
    }

    static func load(root:URL)throws->Self{
        let r=root.standardizedFileURL
        guard r.isFileURL,r.lastPathComponent==rootName,r.resolvingSymlinksInPath()==r else{throw Failure.layout("root")}
        let directory=try Folder(r)
        try directory.entries([manifestName,"Contact","Facades","Physical","Traffic"])
        let raw=try directory.read(manifestName,manifestBytes,manifestSHA)
        let m=try JSONDecoder().decode(Manifest.self,from:raw)
        guard m.schema==1,m.kind=="isolated-city-helios-original-additive-product-resources",
              m.sourceRevision==CityTileGrid.sourceRevision,m.sourceTree==CityTileGrid.sourceTree,
              m.reviewedBase=="1ff7e316650b58575ec5a953b9366e63f4e57338",m.activation==false,
              m.physicalTiles==physicalIDs,m.excludedPlayerTiles==[152,153,172],m.haloPairs==haloPairs,
              m.npcBaseTileCount==324,m.visualFacadeTiles==Array(77...84),m.payloadBytes==1_737_521,
              m.legacy.productSource=="eb200f138079ed132900d3d88c0884c88f887fc0",
              m.legacy.resourceCount==82,m.legacy.previewPayloadCount==59,m.legacy.resourceBytes==48_055_767,
              m.legacy.receiptSHA256=="05b7dc718480e735a98455cd51608e8ab415a879654cbad1da693459dd9ea4b8",
              m.legacy.buildManifestSHA256=="3064303cb04bb5b5be84ae7ca0ca8e16079f90616691e580b4c47b3f622bd1cc",
              m.legacy.publishedIPASHA256=="c618cf60fd17787be9a722a0dd36776632c50508a1f0c28ea8beb90a119e1d74"
        else{throw Failure.identity}
        // Separate explicit authority lanes; manifest receipt digest is not
        // caller-controlled and cannot rename NPC or visual bytes as physical.
        let expected:[(String,String,Int,String)]=[
            ("Contact/halo.bin","contact-only-base-and-curb",4252,CityHeliosContactHalo.sha256),
            ("Facades/ExtraFacades.native.bin","visual-only-facade-extension",401080,CityHeliosFacadeSupplement.payloadSHA),
            ("Facades/SupplementReceipt.v1.json","visual-only-facade-receipt",4761,CityHeliosFacadeSupplement.receiptSHA),
            ("Physical/terrain-helios-13.json","physical-source-only-qualified-13",277524,"deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529"),
            ("Traffic/traffic-only-elevation.bin","npc-only-base-elevation",CityTrafficOnlyTerrain.byteCount,CityTrafficOnlyTerrain.sha256)
        ]
        guard m.files.count==expected.count else{throw Failure.identity}
        for (row,w) in zip(m.files,expected) {
            guard row.path==w.0,row.authority==w.1,row.bytes==w.2,row.sha256==w.3 else{throw Failure.identity}
        }
        let contactDir=try Folder(directory,"Contact"),facadeDir=try Folder(directory,"Facades"),
            physicalDir=try Folder(directory,"Physical"),trafficDir=try Folder(directory,"Traffic")
        try contactDir.entries(["halo.bin"])
        try facadeDir.entries(["ExtraFacades.native.bin","SupplementReceipt.v1.json"])
        try physicalDir.entries(["terrain-helios-13.json"])
        try trafficDir.entries(["traffic-only-elevation.bin"])
        // Check every leaf even though the renderer's authenticated base
        // owner isn't needed to load physical-only source data. The actual
        // facade reader will reauthenticate payload when explicitly called.
        for i in [1,2]{
            let v=expected[i];_ = try facadeDir.read(String(v.0.split(separator:"/").last!),v.2,v.3)
        }
        let physical=try CityTileArchive(data:physicalDir.read("terrain-helios-13.json",expected[3].2,expected[3].3),scope:.qualifiedHeliosX36)
        let npc=try CityTrafficOnlyTerrain(data:trafficDir.read("traffic-only-elevation.bin",expected[4].2,expected[4].3))
        let halo=try CityHeliosContactHalo(data:contactDir.read("halo.bin",expected[0].2,expected[0].3))
        guard physical.tileIDs==physicalIDs,physical.staticCount==67,physical.streetCount==508 else{throw Failure.identity}
        return .init(physicalArchive:physical,trafficTerrain:npc,contactHalo:halo,facadeRoot:r.appendingPathComponent("Facades",isDirectory:true))
    }

    /// Accept only the existing immutable authenticated X34 base owner;
    /// never read alternate materials, texture replacements or fake IDs.
    func loadFacades(base:CityBuildingsVisualPack)throws->CityHeliosFacadeSupplement{
        try CityHeliosFacadeSupplement.load(base:base,supplementRoot:facadeRoot)
    }

    /// The legacy timetable remains the one original authenticated
    /// registry, with both moving and parked identities unchanged.
    static func trafficRegistry(legacy:CityPracticeAdvancedResourcesV1)throws->CityTrafficRegistry{
        try CityTrafficRegistry(data:legacy.trafficRegistry)
    }

    // Same no-follow descriptor strategy as the existing composed owner,
    // with an independent fixed inventory for only this additive folder.
    private final class Folder {
        static let flags=O_RDONLY|O_CLOEXEC|O_DIRECTORY|O_NOFOLLOW
        let fd:Int32
        init(_ url:URL)throws{
            fd=open(url.path,Self.flags)
            guard fd>=0 else{throw Failure.layout("root")}
        }
        init(_ parent:Folder,_ name:String)throws{
            fd=openat(parent.fd,name,Self.flags)
            guard fd>=0 else{throw Failure.layout(name)}
        }
        deinit{_=close(fd)}
        func entries(_ expect:Set<String>)throws{
            let copy=dup(fd)
            guard copy>=0 else{throw Failure.layout("entries")}
            guard let dir=fdopendir(copy) else{_=close(copy);throw Failure.layout("entries")}
            defer{_=closedir(dir)}
            var missing=expect
            while true{
                errno=0
                guard let row=readdir(dir) else {
                    guard errno==0,missing.isEmpty else{throw Failure.layout("entries")}
                    return
                }
                let s=withUnsafeBytes(of:&row.pointee.d_name){String(validatingCString:$0.baseAddress!.assumingMemoryBound(to:CChar.self))}
                guard let name=s else{throw Failure.layout("entry")}
                if name=="."||name==".."{continue}
                guard missing.remove(name) != nil else{throw Failure.layout(name)}
            }
        }
        func read(_ name:String,_ count:Int,_ digest:String)throws->Data{
            let f=openat(fd,name,O_RDONLY|O_CLOEXEC|O_NOFOLLOW|O_NONBLOCK)
            guard f>=0 else{throw Failure.layout(name)}
            defer{_=close(f)}
            var st=stat()
            guard fstat(f,&st)==0,st.st_mode&mode_t(S_IFMT)==mode_t(S_IFREG) else{throw Failure.layout(name)}
            guard st.st_size==count else{throw Failure.size(name)}
            // All sizes are fixed constants < 1.1 MB. Read one extra byte
            // to reject growth between fstat and read; never memory-map.
            var result=Data(count:count+1)
            let written=try result.withUnsafeMutableBytes{(buf:UnsafeMutableRawBufferPointer)throws->Int in
                var used=0
                while used<buf.count{
                    #if canImport(Darwin)
                    let n=Darwin.read(f,buf.baseAddress!.advanced(by:used),buf.count-used)
                    #else
                    let n=Glibc.read(f,buf.baseAddress!.advanced(by:used),buf.count-used)
                    #endif
                    if n<0&&errno==EINTR{continue}
                    guard n>=0 else{throw Failure.layout(name)}
                    if n==0{break}
                    used+=n
                }
                return used
            }
            guard written==count else{throw Failure.size(name)}
            result.removeLast()
            guard CityArchiveDigest.hex(result)==digest else{throw Failure.source(name)}
            return result
        }
    }
}
