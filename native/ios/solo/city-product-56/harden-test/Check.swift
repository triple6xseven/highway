import Foundation
@main struct Check {
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
        let p=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),h=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let a39=try Data(contentsOf:p.appendingPathComponent(CityExpandedScopeSeal.north115.leaf)),a41=try Data(contentsOf:p.appendingPathComponent(CityExpandedScopeSeal.combined41.leaf))
        #if HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        precondition(CityExpandedWorldDomain.product == .extended39 && CityExpandedWorldDomain.extended41.available);precondition(CityTileGrid.asterionSceneIDs==CityExpandedScopeSeal.combined41.ids)
        let a=try CityHeliosPhysicalResourcesX44.load(root:p,domain:.extended41,heightRoot:h);precondition(a.terrain==a41);let ar=try CityTileArchive(data:a.terrain,scope:a.scope,heightRoot:a.heightRoot);precondition(ar.tileIDs.count==41 && ar.seekReads==41)
        print("ASHLEY_CITY_SCOPE41_PREREQUISITE_VALID_PASS")
        #else
        precondition(CityExpandedWorldDomain.product == .base36 && !CityExpandedWorldDomain.extended39.available && !CityExpandedWorldDomain.extended41.available && CityTileGrid.asterionSceneIDs==CityTileGrid.qualifiedAsterionX44IDs)
        for (domain,bytes) in [(CityExpandedWorldDomain.extended39,a39),(.extended41,a41)] {
            do{_=try CityHeliosPhysicalResourcesX44.load(root:p,domain:domain,heightRoot:h);fatalError("loader bypass")}catch{}
            do{_=try CityTileArchive(data:bytes,scope:domain.scope,heightRoot:h);fatalError("archive bypass")}catch{}
        }
        print("ASHLEY_CITY_SCOPE41_PREREQUISITE_MISSING38_PASS denied39and41=true productBase36=true")
        #endif
    }
}
