import Foundation
@main @MainActor enum ResourceOnlyChecks {
    enum Failure:Error {case check(String)}
    static func test(_ ok:Bool,_ what:String)throws{if !ok{throw Failure.check(what)}}
    static func select(_ domain:CityExpandedWorldDomain,_ base:URL)throws->CityHeliosProductAssets{
        try CityHeliosPhysicalResourcesX44.load(root:base.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),domain:domain,heightRoot:base.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))
    }
    static func refuses(_ domain:CityExpandedWorldDomain,_ root:URL)throws{
        do{_=try select(domain,root);throw Failure.check("invalid resource combination accepted")}
        catch CityHeliosPhysicalResourcesX44.Failure.invalidRoot{}
    }
    static func main()throws{
        let a=CommandLine.arguments,expect=Int(a[1]),r=URL(fileURLWithPath:a[2],isDirectory:true)
        let old=r.appendingPathComponent("old"),new=r.appendingPathComponent("new")
        try test(CityExpandedWorldDomain.product.tileIDs.count==expect && CityTileGrid.asterionSceneIDs.count==(expect==49 ? 48:expect) && !CityTileGrid.asterionSceneIDs.contains(152),"wrong persisted/default product scope")
        if expect==49 {
            try test(CityExpandedWorldDomain.product == .source152 && CityExpandedWorldDomain.source152.available,"49 flag conjunction")
            let p=try select(.source152,new),archive=try CityTileArchive(data:p.terrain,scope:p.scope,heightRoot:p.heightRoot)
            try test(archive.tileIDs.count==49 && archive.tileIDs.contains(152) && !archive.tileIDs.contains(153) && archive.archiveHeightBytes==0 && archive.seekReads==49,"real sealed archive")
            try refuses(.source152,old) // Flag enabled but resource not packaged.
            let previous=try select(.extended48,new),prev=try CityTileArchive(data:previous.terrain,scope:previous.scope,heightRoot:previous.heightRoot)
            try test(CityArchiveDigest.hex(previous.terrain)=="1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949" && prev.tileIDs.count==48 && !prev.tileIDs.contains(152),"old diagnostic may load only its old exact bytes even in new bundle")
            try refuses(.source152,r.appendingPathComponent("missing-prefix"))
            try refuses(.source152,r.appendingPathComponent("foreign-leaf"))
            do{_=try select(.source152,r.appendingPathComponent("mutated"));throw Failure.check("tampered new archive")}
            catch CityHeliosPhysicalResourcesX44.Failure.invalidBytes("terrain-private-48-plus-152.json"){}
            let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin()
            guard let w=try cache.admit([151,152,169,170],lease:lease) else{throw Failure.check("valid actual window refused")}
            let reads=archive.seekReads
            do{_=try cache.admit([152,153],lease:lease);throw Failure.check("owner153 admitted")}catch CityTileError.invalidWindow{}
            try test(cache.accepts(w) && reads==archive.seekReads,"unknown district mutated actual window")
            let scope=try CityAsterionSceneScope(archive:archive),oldScope=try CityAsterionSceneScope(archive:prev)
            try test(archive.tileIDs.allSatisfy{scope.contains($0)} && scope.contains(152) && !scope.contains(153) && prev.tileIDs.allSatisfy{oldScope.contains($0)} && !oldScope.contains(152) && !CityAsterionSceneScope.product.contains(152),"wrong actual archive-derived visual authority")
            print("CITY152_RESOURCE_ONLY_FULL_FLAG_PASS exact49=true exactOld48Fallback=true no153=true missingNewRefused=true missingPrefixRefused=true foreignLeafRefused=true corruptedArchiveRefused=true exactVisual49Scope=true defaultVisual48Scope=true actualGame=false")
        }else{
            try test(!CityExpandedWorldDomain.source152.available && !CityPhysicalArchiveScope.source152.extraEnabled && !CityAsterionSceneScope.product.contains(152),"partial/off flag enabled49")
            try refuses(.source152,new)
            if expect==48{
                let p=try select(.extended48,old),archive=try CityTileArchive(data:p.terrain,scope:p.scope,heightRoot:p.heightRoot)
                try test(archive.tileIDs.count==48 && !archive.tileIDs.contains(152),"old unchanged")
                try refuses(.extended48,new) // Extra49 cannot leak into a flag-off bundle.
            }
            print("CITY152_RESOURCE_ONLY_NEGATIVE_FLAG_PASS expected=\(expect ?? -1) newArchiveRejected=true actualGame=false")
        }
    }
}
