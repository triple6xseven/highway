#if canImport(UIKit) && canImport(Metal) && HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW && !targetEnvironment(simulator)
import UIKit
import Metal
import Foundation

/// Explicit same-bundle, developer-only source resources; no user data or
/// replacement appearance snapshots. The actual existing resource owners
/// authenticate their own bytes. Neither loader launches another stage.
@MainActor struct CityX33PreviewResources {
    let composed:CityComposedVisualResources
    let stage:CityPracticeResourceBundle
    let physics:CityPracticeAdvancedResourcesV1
    let obstacles:Data
    let appearance:ZxcAppearanceSelectionOwner
    let skyGeometry:CityAdvancedSkyGeometry
    let terrain,traffic,street,player,sky:MTLLibrary

    enum Failure:Error {case missingResource,invalidResource}
    static func locate(bundle:Bundle,device:MTLDevice,stockLibrary:MTLLibrary)throws->Self {
        guard let root=bundle.resourceURL,stockLibrary.device===device else{throw Failure.missingResource}
        let composedRoot=root.appendingPathComponent(CityComposedVisualResources.rootName,isDirectory:true)
        let composed=try CityComposedVisualResources.load(root:composedRoot)
        let stage=try CityPracticeResourceBundle.load(root:composedRoot.appendingPathComponent("CityPracticeAssets",isDirectory:true))
        let physics=try CityPracticeAdvancedResourcesV1.locate(in:bundle)
        func bytes(_ url:URL,size:Int,max:Int)throws->Data {
            let v=try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
            guard v.isRegularFile==true,v.isSymbolicLink != true,let count=v.fileSize,count>0,count<=max,size==0 || count==size else{throw Failure.invalidResource}
            let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
            guard let d=try f.read(upToCount:count+1),d.count==count else{throw Failure.invalidResource}
            return d
        }
        let obstacles=try bytes(root.appendingPathComponent("CityAdvancedChaseObstacles.json"),size:475344,max:475344)
        guard CityArchiveDigest.hex(obstacles)=="ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182" else{throw Failure.invalidResource}
        let skyRoot=root.appendingPathComponent("CityAdvancedSkyX33",isDirectory:true)
        let skyGeometry=try CityAdvancedSkyGeometry.load(positions:bytes(skyRoot.appendingPathComponent("SkyPositions.bin"),size:5940,max:5940),
            indices:bytes(skyRoot.appendingPathComponent("SkyIndices.bin"),size:4992,max:4992))
        let appearanceRoot=root.appendingPathComponent("ZxcAppearanceStockV1",isDirectory:true)
        let manifest=try bytes(appearanceRoot.appendingPathComponent("catalog.json"),size:124024,max:124024)
        guard CityArchiveDigest.hex(manifest)=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81" else{throw Failure.invalidResource}
        let store=try ZxcAccessoryKitStore(manifest:manifest,root:appearanceRoot,device:device,library:stockLibrary,
                                           color:.bgra8Unorm_srgb,depth:.depth32Float,sampleCount:1)
        let appearance=try ZxcAppearanceSelectionOwner(store:store,initial:.init(vehicleID:31,equipped:.stock),projectedPixels:512)
        func library(_ name:String)throws->MTLLibrary {
            guard let url=bundle.url(forResource:name,withExtension:"metallib")else{throw Failure.missingResource}
            let lib=try device.makeLibrary(URL:url)
            guard lib.device===device else{throw Failure.invalidResource};return lib
        }
        return try .init(composed:composed,stage:stage,physics:physics,obstacles:obstacles,appearance:appearance,skyGeometry:skyGeometry,
            terrain:library("Terrain"),traffic:library("Traffic"),street:library("Street"),player:library("Player"),sky:library("Sky"))
    }
}
#endif
