import Foundation
@main struct FlagCheck {
    enum Failure:Error{case forbidden(String)}
    static func denied(_ what:String,_ block:()throws->Void)throws{do{try block()}catch{return};throw Failure.forbidden(what)}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),p=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),h=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let domain=CityExpandedWorldDomain.extended48
        let b=try Data(contentsOf:p.appendingPathComponent(CityExpandedScopeSeal.wave48.leaf)),a=try Data(contentsOf:p.appendingPathComponent(CityExpandedScopeSeal.combined41.leaf))
        let expected:CityExpandedWorldDomain
        #if HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE
        expected = .extended41
        #else
        expected = .extended39
        #endif
        precondition(CityExpandedWorldDomain.product==expected && !domain.available && CityTileGrid.asterionSceneIDs==expected.tileIDs)
        try denied("unselected48 loader"){_=try CityHeliosPhysicalResourcesX44.load(root:p,domain:domain,heightRoot:h)}
        try denied("unselected48 archive"){_=try CityTileArchive(data:b,scope:domain.scope,heightRoot:h)}
        try denied("unexpected sibling"){_=try CityHeliosPhysicalResourcesX44.load(root:p,domain:expected,heightRoot:h)}
        let fm=FileManager.default,tmp=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true);try fm.createDirectory(at:tmp,withIntermediateDirectories:false);defer{try? fm.removeItem(at:tmp)}
        let p2=tmp.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),h2=tmp.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        try fm.copyItem(at:p,to:p2);try fm.copyItem(at:h,to:h2);try fm.removeItem(at:p2.appendingPathComponent(CityExpandedScopeSeal.wave48.leaf))
        #if !HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE
        try denied("missing prerequisite41"){_=try CityTileArchive(data:a,scope:.qualifiedAsterionCombinedX47,heightRoot:h)}
        try fm.removeItem(at:p2.appendingPathComponent(CityExpandedScopeSeal.combined41.leaf))
        #endif
        let prior=try CityHeliosPhysicalResourcesX44.load(root:p2,domain:expected,heightRoot:h2)
        let exact=try CityTileArchive(data:prior.terrain,scope:prior.scope,heightRoot:prior.heightRoot)
        precondition(exact.tileIDs==expected.tileIDs&&exact.archiveHeightBytes==0)
        print("ASHLEY_WAVE48_FLAG_NEGATIVE_PASS expected=\(expected.label) newScopeRefused=true missingPrereqRefused=true oldExact=true")
    }
}
