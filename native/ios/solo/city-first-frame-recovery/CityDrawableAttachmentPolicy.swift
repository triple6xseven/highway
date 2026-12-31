import Foundation

/// The renderer owns private offscreen attachments; Core Animation owns
/// onscreen storage. A framebuffer-only drawable is a render attachment,
/// not a private texture created by our offscreen factory. Never accept
/// an ordinary shared/managed texture as a substitute for that drawable.
enum CityDrawableAttachmentPolicy {
    enum Storage:CaseIterable {case privateGPU,shared,managed,other}
    static func color(storage:Storage,framebufferOnly:Bool,renderTarget:Bool)->Bool {
        if framebufferOnly{return storage != .other}
        return storage == .privateGPU && renderTarget
    }
}
struct CityLandmarkBundlePaths {
    let source,library:URL
    static func resolve(root:URL)throws->Self {
        let source=root.appendingPathComponent("CityAsterionLandmarks/AssetPack.v1.json")
        let library=root.appendingPathComponent("Landmarks.metallib")
        for leaf in [source,library]{
            let v=try leaf.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
            guard v.isRegularFile==true,v.isSymbolicLink != true,(v.fileSize ?? 0)>0 else{throw CocoaError(.fileReadCorruptFile)}
        }
        return .init(source:source,library:library)
    }
}
#if canImport(Metal)
import Metal
extension CityDrawableAttachmentPolicy {
    static func color(_ t:MTLTexture)->Bool {
        let mode:Storage
        switch t.storageMode {
        case .private:mode = .privateGPU
        case .shared:mode = .shared
        #if os(macOS)
        case .managed:mode = .managed
        #endif
        default:mode = .other
        }
        return color(storage:mode,framebufferOnly:t.isFramebufferOnly,renderTarget:t.usage.contains(.renderTarget))
    }
    static func renderTarget(_ t:MTLTexture)->Bool {t.usage.contains(.renderTarget) || t.isFramebufferOnly}
    static func facts(_ t:MTLTexture)->String {
        "\(t.width)x\(t.height) storage=\(t.storageMode.rawValue) usage=\(t.usage.rawValue) framebuffer=\(t.isFramebufferOnly) type=\(t.textureType.rawValue) format=\(t.pixelFormat.rawValue) samples=\(t.sampleCount) mip=\(t.mipmapLevelCount)"
    }
}
struct CityDrawableContractFailure:Error,CustomStringConvertible {
    let description:String
}
#endif
