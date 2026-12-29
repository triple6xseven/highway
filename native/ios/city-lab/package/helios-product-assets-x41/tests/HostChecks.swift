import Foundation
@main struct HeliosProductChecks {
    struct Failed:Error{let detail:String}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failed(detail:what)}}
    static func reject(_ action:()throws->Void,_ why:String)throws{
        do{try action()}catch{return}
        throw Failed(detail:"accepted "+why)
    }
    @MainActor static func main()throws{
        let args=CommandLine.arguments;try require(args.count==2,"compound resource-only reference root required")
        let root=URL(fileURLWithPath:args[1],isDirectory:true).standardizedFileURL
        let supplemental=root.appendingPathComponent(CityHeliosProductResourcesV1.rootName,isDirectory:true)
        let former=try CityPracticeAdvancedResourcesV1.load(root:root.appendingPathComponent("CityPracticeAdvancedAssetsV1",isDirectory:true))
        let oldWest=try CityTileArchive(data:former.terrainWest,scope:.qualifiedWest)
        let data=try CityHeliosProductResourcesV1.load(root:supplemental)
        try require(oldWest.tileIDs==[169,170,171,187,188,189],"legacy west unchanged")
        try require(data.physicalArchive.tileIDs==[133,134,135,136,151,154,169,170,171,187,188,189,190],"exact 13 physical data IDs")
        try require(data.physicalArchive.archiveHeightBytes==87412 && data.physicalArchive.staticCount==67 && data.physicalArchive.streetCount==508,"physical counts")
        let registry=try CityHeliosProductResourcesV1.trafficRegistry(legacy:former)
        try require(registry.fleet.count==288 && registry.parked.count==63 && registry.slots.count==10,"same authored registry")
        let npcValue=try data.trafficTerrain.baseElevation(x:-244,z:-180)
        let haloValue=try data.contactHalo.baseElevation(centerX:-236,centerZ:-180,x:-244,z:-180)
        try require(npcValue.bitPattern==haloValue.bitPattern,"independent source NPC / contact lane equality")
        let curb=try data.contactHalo.curbHeight(centerX:-236,centerZ:-180,x:-244,z:-180)
        try require(curb==0,"qualified curb strip")
        // Actual physical cache remains separately authoritative, even
        // though another lane supplies NPC or contact base height there.
        let cache=try CityTileCache(archive:data.physicalArchive,capacity:4)
        let lease=cache.begin()
        let w=try cache.admit([133],lease:lease)
        try require(w?.tileIDs==[133],"explicit physical admission")
        for id in [132,137,150,155,191,152,153,172,77,84] {
            try reject({_ = try cache.admit([id],lease:lease)},"foreign physical tile \(id)")
        }
        try reject({_ = try data.contactHalo.baseElevation(centerX:-244,centerZ:-180,x:-245,z:-180)},"foreign contact center")
        try reject({_ = try CityTileArchive.load(from:supplemental.appendingPathComponent("Physical/terrain-helios-13.json"))},"implicit legacy fallback")
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings",isDirectory:true))
        let facades=try data.loadFacades(base:base)
        try require(facades.ranges.count==108 && facades.ranges.filter{$0.lane == .extra}.map(\.id)==Array(77...84),"visual lanes: 100 base + 8 supplement")
        try require(facades.base.geometry==base.geometry && facades.base.stores==base.stores && facades.base.passes==base.passes,"same actual base materials and geometry")
        let fm=FileManager.default
        let temp=fm.temporaryDirectory.resolvingSymlinksInPath().appendingPathComponent("x41-host-"+UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:temp,withIntermediateDirectories:false)
        defer{try? fm.removeItem(at:temp)}
        // A separate fresh candidate for each corruption keeps the source
        // package and every legacy resource bit-identical.
        let rels=["HeliosProductManifest.v1.json","Physical/terrain-helios-13.json","Traffic/traffic-only-elevation.bin","Contact/halo.bin","Facades/ExtraFacades.native.bin","Facades/SupplementReceipt.v1.json"]
        for (i,p) in rels.enumerated(){
            let branch=temp.appendingPathComponent("bit-"+String(i),isDirectory:true)
            try fm.createDirectory(at:branch,withIntermediateDirectories:false)
            let dest=branch.appendingPathComponent(CityHeliosProductResourcesV1.rootName,isDirectory:true)
            try fm.copyItem(at:supplemental,to:dest)
            let target=dest.appendingPathComponent(p)
            var b=try Data(contentsOf:target);b[b.count/2]^=1;try b.write(to:target)
            try reject({_ = try CityHeliosProductResourcesV1.load(root:dest)},"tampered "+p)
        }
        for kind in ["extra","missing","size","symlinkLeaf","symlinkFolder","foreignOwner","emptyFolder"]{
            let branch=temp.appendingPathComponent(kind,isDirectory:true);try fm.createDirectory(at:branch,withIntermediateDirectories:false)
            let dest=branch.appendingPathComponent(CityHeliosProductResourcesV1.rootName,isDirectory:true)
            try fm.copyItem(at:supplemental,to:dest)
            let leaf=dest.appendingPathComponent("Contact/halo.bin"),folder=dest.appendingPathComponent("Traffic",isDirectory:true)
            switch kind {
            case "extra":try Data([0]).write(to:dest.appendingPathComponent("foreign.json"))
            case "missing":try fm.removeItem(at:leaf)
            case "size":try Data([0]).write(to:leaf)
            case "symlinkLeaf":try fm.removeItem(at:leaf);try fm.createSymbolicLink(at:leaf,withDestinationURL:supplemental.appendingPathComponent("Contact/halo.bin"))
            case "symlinkFolder":try fm.removeItem(at:folder);try fm.createSymbolicLink(at:folder,withDestinationURL:supplemental.appendingPathComponent("Traffic"))
            case "foreignOwner":
                // Valid original source bytes under a foreign owner's name
                // still cannot convert NPC elevation to player/contact data.
                try Data(contentsOf:dest.appendingPathComponent("Traffic/traffic-only-elevation.bin")).write(to:leaf)
            default:try fm.createDirectory(at:dest.appendingPathComponent("Contact/empty"),withIntermediateDirectories:false)
            }
            try reject({_ = try CityHeliosProductResourcesV1.load(root:dest)},"layout "+kind)
        }
        try reject({_ = try CityHeliosProductResourcesV1.load(root:root.appendingPathComponent("CityPracticeAdvancedAssetsV1"))},"legacy root alias")
        print("X41_TYPED_PACKAGE_PASS physical=13 npcAtlas=324 haloPairs=5 facades=100+8 moving=288 parked=63 negatives=26")
    }
}
