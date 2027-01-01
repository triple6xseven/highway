import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif
// Actual existing loader's immutable directory-name constants only; no
// constructor or fake asset receipt. Lower archive-only proof, not Stage.
enum CityHeliosPhysicalResourcesX44 {static let directoryName="CityHeliosPhysicalAssetsX44",heightDirectoryName="CityFullHeightStoreV1"}
#if HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Exact existing product sibling, qualification only. This immutable
/// receipt stores names/identity, not another cache or opened owner.
/// The actual CityTileCache consumes it and owns the one file handle.
struct CityMatchedCollisionAssetReceipt {
    enum Failure:Error,Equatable {case invalidRoot,invalidLeaf(String),invalidBytes(String)}
    static let directoryName="CityFullCollisionStoreV1"
    private static let leaves:[(name:String,bytes:Int,sha:String)]=[
        ("collision.bin",1_775_144,"891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed"),
        ("collision.json",37_920,"64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6")
    ]
    private let root,physicalRoot:URL
    private init(root:URL,physicalRoot:URL){self.root=root;self.physicalRoot=physicalRoot}
    private static func checkInventory(root:URL,physicalRoot:URL)throws {
        guard physicalRoot.isFileURL,physicalRoot.lastPathComponent==CityHeliosPhysicalResourcesX44.directoryName,
              root.isFileURL,root.lastPathComponent==directoryName,
              root.deletingLastPathComponent().standardizedFileURL==physicalRoot.deletingLastPathComponent().standardizedFileURL else{throw Failure.invalidRoot}
        guard let info=try? root.resourceValues(forKeys:[.isDirectoryKey,.isSymbolicLinkKey]),info.isDirectory==true,info.isSymbolicLink==false,
              let entries=try? FileManager.default.contentsOfDirectory(atPath:root.path),Set(entries)==Set(leaves.map(\.name))else{throw Failure.invalidRoot}
        for leaf in leaves {
            let u=root.appendingPathComponent(leaf.name,isDirectory:false)
            guard let i=try? u.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey]),i.isRegularFile==true,i.isSymbolicLink==false,i.fileSize==leaf.bytes else{throw Failure.invalidLeaf(leaf.name)}
        }
    }
    /// Cold byte seal only, no owner decoding or resident tile. Apple uses
    /// bounded streaming SHA; host fallback uses existing pinned digest
    /// with a hard file-size bound, never persists those whole bytes.
    private static func checkedHash(_ url:URL,bytes:Int,expected:String)throws {
        let h=try FileHandle(forReadingFrom:url);defer{try? h.close()}
        var total=0
        #if canImport(CryptoKit)
        var hash=SHA256()
        #else
        var host=Data();host.reserveCapacity(bytes)
        #endif
        while total<=bytes{
            let limit=min(32768,bytes+1-total)
            guard let part=try h.read(upToCount:limit),!part.isEmpty else{break}
            total+=part.count
            #if canImport(CryptoKit)
            hash.update(data:part)
            #else
            host.append(part)
            #endif
        }
        #if canImport(CryptoKit)
        let digest=hash.finalize().map{String(format:"%02x",$0)}.joined()
        #else
        let digest=CityArchiveDigest.hex(host)
        #endif
        guard total==bytes,digest==expected else{throw Failure.invalidBytes(url.lastPathComponent)}
    }
    static func load(physicalRoot:URL)throws->Self{
        let root=physicalRoot.deletingLastPathComponent().appendingPathComponent(directoryName,isDirectory:true)
        try checkInventory(root:root,physicalRoot:physicalRoot)
        for leaf in leaves{try checkedHash(root.appendingPathComponent(leaf.name,isDirectory:false),bytes:leaf.bytes,expected:leaf.sha)}
        return .init(root:root,physicalRoot:physicalRoot)
    }
    func matchesHeightRoot(_ height:URL?)->Bool{
        guard let height else{return false}
        return height.isFileURL && height.lastPathComponent==CityHeliosPhysicalResourcesX44.heightDirectoryName &&
            height.deletingLastPathComponent().standardizedFileURL==physicalRoot.deletingLastPathComponent().standardizedFileURL
    }
    /// Each actual Stage session's existing CityTileCache opens its own
    /// private authenticated store. Recheck sibling inventory and source
    /// manifest/header, then every missing physical owner verifies its bytes.
    /// A mutation after cold validation cannot bypass the actual tile hash.
    @MainActor func openStore()throws->CityFullCollisionStore{
        try Self.checkInventory(root:root,physicalRoot:physicalRoot)
        return try CityFullCollisionStore(fileURL:root.appendingPathComponent("collision.bin",isDirectory:false),manifestURL:root.appendingPathComponent("collision.json",isDirectory:false))
    }
}
#endif
