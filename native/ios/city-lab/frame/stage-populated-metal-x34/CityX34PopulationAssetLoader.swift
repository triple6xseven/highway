#if canImport(Metal) && HIGHWAY_X34_SHARED_FACADE && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Foundation
import Metal

extension CityX34PopulationAssets {
    /// Add one explicit asset-driven population package to the existing
    /// immutable X33 world package. No duplicate legacy Palm geometry or
    /// source textures; the sealed owners validate every leaf themselves.
    @MainActor static func locate(bundle:Bundle,legacy:CityStageAssets)throws->Self {
        guard let base=bundle.resourceURL else{throw CityBuildingsVisualError.layout}
        let root=base.appendingPathComponent("CityPopulationAssetsV1",isDirectory:true)
        let info=try root.resourceValues(forKeys:[.isDirectoryKey,.isSymbolicLinkKey])
        let expected:Set<String>=["Buildings","Skyline","PalmCityPlacements.json","ParkedTraffic.native.bin"]
        guard info.isDirectory==true,info.isSymbolicLink != true,Set(try FileManager.default.contentsOfDirectory(atPath:root.path))==expected else{throw CityBuildingsVisualError.layout}
        func read(_ name:String,_ count:Int)throws->Data {
            let url=root.appendingPathComponent(name)
            let v=try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
            guard v.isRegularFile==true,v.isSymbolicLink != true,v.fileSize==count else{throw CityBuildingsVisualError.layout}
            let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
            guard let d=try f.read(upToCount:count+1),d.count==count else{throw CityBuildingsVisualError.layout}
            return d
        }
        let palms=try read("PalmCityPlacements.json",CityAdvancedPalmCatalogue.sourceBytes)
        guard CityArchiveDigest.hex(palms)==CityAdvancedPalmCatalogue.sourceSHA256 else{throw CityBuildingsVisualError.source}
        let parked=try read("ParkedTraffic.native.bin",CityParkedTrafficArchive.payloadBytes)
        guard CityArchiveDigest.hex(parked)==CityParkedTrafficArchive.sourceSHA256 else{throw CityBuildingsVisualError.source}
        // Parked and Palm placement authority are separately authenticated
        // inside the same actual Stage's factory against its physical registry.
        return try .init(buildings:CityBuildingsVisualPack.load(root:root.appendingPathComponent("Buildings",isDirectory:true)),
                         skyline:CitySkylineVisualResources.load(root:root.appendingPathComponent("Skyline",isDirectory:true)),
                         palmPlacements:palms,parkedMeshes:parked,
                         palmPack:CityAdvancedPalmMetal.loadPack(palmDescriptor:legacy.palmDescriptor,packageRoot:legacy.palmPackageRoot))
    }
}
extension CityX34PopulationLibraries {
    static func locate(bundle:Bundle,device:MTLDevice)throws->Self {
        func library(_ name:String)throws->MTLLibrary {
            guard let u=bundle.url(forResource:name,withExtension:"metallib")else{throw CityBuildingsVisualError.layout}
            let l=try device.makeLibrary(URL:u)
            guard l.device===device else{throw CityBuildingsVisualError.gpu};return l
        }
        return try .init(buildings:library("Buildings"),skyline:library("Skyline"),palm:library("Palm"),parked:library("Parked"))
    }
}
#endif
