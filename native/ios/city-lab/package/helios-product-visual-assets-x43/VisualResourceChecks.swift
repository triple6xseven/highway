import Foundation
#if canImport(Darwin)
import Darwin
#else
import Glibc
#endif
@main struct VisualResourceChecks {
    struct Bad:Error {let message:String}
    static func check(_ condition:Bool,_ message:String)throws{if !condition{throw Bad(message:message)}}
    static func main()throws{
        let a=CommandLine.arguments;try check(a.count==2,"resource only test root")
        let root=URL(fileURLWithPath:a[1],isDirectory:true)
        let fm=FileManager.default
        let sealed=try CityHeliosVisualResourcesX43.load(root:root)
        try check(sealed.landmarks.rail.vertexCount==672 && sealed.landmarks.relic.vertexCount==636,"landmark real geometry")
        try check(sealed.landmarks.relics.count==70 && CityArchiveDigest.hex(sealed.trafficDebrisBytes)=="38a0f021b18be3689392db7e8ca2535fc89dc7be237d6dc64a02d5468817e1d2","real original source bytes")
        var count=0
        func rejected(_ name:String,_ alter:(URL)throws->Void)throws{
            let parent=root.deletingLastPathComponent().appendingPathComponent("case-\(count)",isDirectory:true)
            try fm.createDirectory(at:parent,withIntermediateDirectories:false)
            defer{try? fm.removeItem(at:parent)}
            let r=parent.appendingPathComponent(CityHeliosVisualResourcesX43.rootName,isDirectory:true)
            try fm.copyItem(at:root,to:r);try alter(r)
            do{_ = try CityHeliosVisualResourcesX43.load(root:r)}
            catch{count+=1;print("X43 reject",name);return}
            throw Bad(message:"accepted "+name)
        }
        try rejected("extra regular file") {r in try Data([1]).write(to:r.appendingPathComponent("proof.log"))}
        try rejected("extra directory") {r in try fm.createDirectory(at:r.appendingPathComponent("extra"),withIntermediateDirectories:false)}
        try rejected("missing glow") {r in try fm.removeItem(at:r.appendingPathComponent("BuildingGlow.native.bin"))}
        try rejected("same-size data tamper") {r in
            let p=r.appendingPathComponent("Debris.native.bin");var b=try Data(contentsOf:p);b[b.count-1]^=1;try b.write(to:p)}
        try rejected("truncated landmark") {r in
            let p=r.appendingPathComponent("AssetPack.v1.json");try Data([1]).write(to:p)}
        try rejected("manifest tamper") {r in
            let p=r.appendingPathComponent("VisualManifest.v1.json");var b=try Data(contentsOf:p);b[0]^=1;try b.write(to:p)}
        try rejected("manifest symlink") {r in
            let p=r.appendingPathComponent("VisualManifest.v1.json");try fm.removeItem(at:p);try fm.createSymbolicLink(at:p,withDestinationURL:root.appendingPathComponent("VisualManifest.v1.json"))}
        try rejected("payload symlink") {r in
            let p=r.appendingPathComponent("Debris.native.bin");try fm.removeItem(at:p);try fm.createSymbolicLink(at:p,withDestinationURL:root.appendingPathComponent("Debris.native.bin"))}
        try rejected("root symlink") {r in try fm.removeItem(at:r);try fm.createSymbolicLink(at:r,withDestinationURL:root)}
        try rejected("replaced directory") {r in let p=r.appendingPathComponent("THREE-LICENSE.txt");try fm.removeItem(at:p);try fm.createDirectory(at:p,withIntermediateDirectories:false)}
        try rejected("FIFO nonregular") {r in let p=r.appendingPathComponent("Debris.native.bin");try fm.removeItem(at:p);try check(mkfifo(p.path,0o600)==0,"FIFO fixture")}
        try check(count==11,"all negatives")
        _=try CityHeliosVisualResourcesX43.load(root:root)
        print("X43_VISUAL_PACKAGE_PASS 6 exact leaves 257727 bytes 11 native negatives; no stage/GPU activation")
    }
}
