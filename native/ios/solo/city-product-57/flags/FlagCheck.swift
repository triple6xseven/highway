import Foundation
@main struct FlagCheck {
    enum Failure:Error{case forbidden(String)}
    static func denied(_ what:String,_ block:()throws->Void)throws{do{try block()}catch{return};throw Failure.forbidden(what)}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),p=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),h=root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        let expected=CommandLine.arguments[2],explicit=CommandLine.arguments[3]=="true",domain=CityExpandedWorldDomain.extended48
        let b=try Data(contentsOf:p.appendingPathComponent(CityExpandedScopeSeal.wave48.leaf)),a=try Data(contentsOf:p.appendingPathComponent(CityExpandedScopeSeal.combined41.leaf))
        let selected=CityExpandedWorldDomain.product
        precondition(selected.label==expected&&domain.available==explicit)
        if explicit {
            let good=try CityHeliosPhysicalResourcesX44.load(root:p,domain:domain,heightRoot:h)
            let exact=try CityTileArchive(data:good.terrain,scope:good.scope,heightRoot:good.heightRoot)
            precondition(exact.tileIDs==domain.tileIDs&&exact.tileIDs.count==48&&exact.archiveHeightBytes==0&&CityTileGrid.asterionSceneIDs==domain.tileIDs)
            try denied("old41 under48"){_=try CityTileArchive(data:a,scope:domain.scope,heightRoot:h)}
            try denied("new48 under41"){_=try CityTileArchive(data:b,scope:.qualifiedAsterionCombinedX47,heightRoot:h)}
        }else{
            precondition(CityTileGrid.asterionSceneIDs==selected.tileIDs)
            try denied("unselected48 loader"){_=try CityHeliosPhysicalResourcesX44.load(root:p,domain:domain,heightRoot:h)}
            try denied("unselected48 archive"){_=try CityTileArchive(data:b,scope:domain.scope,heightRoot:h)}
            try denied("unapproved sibling inventory"){_=try CityHeliosPhysicalResourcesX44.load(root:p,domain:selected,heightRoot:selected == .base36 ? nil:h)}
        }
        // Selected older scope must still read its own exact private bytes.
        let fm=FileManager.default,tmp=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true);try fm.createDirectory(at:tmp,withIntermediateDirectories:false);defer{try? fm.removeItem(at:tmp)}
        let p2=tmp.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),h2=tmp.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true)
        try fm.copyItem(at:p,to:p2);try fm.copyItem(at:h,to:h2)
        var names=Set(CityHeliosPhysicalResourcesX44.leaves.map(\.name))
        if selected != .base36 {names.insert(CityHeliosPhysicalResourcesX44.expandedTerrain.name)}
        for d in [CityExpandedWorldDomain.extended39,.extended41,.extended48]{if d==selected||d.tileIDs.count<selected.tileIDs.count{names.insert(d.scope.extraSeal!.leaf)}}
        for n in try fm.contentsOfDirectory(atPath:p2.path) where !names.contains(n){try fm.removeItem(at:p2.appendingPathComponent(n))}
        let prior=try CityHeliosPhysicalResourcesX44.load(root:p2,domain:selected,heightRoot:selected == .base36 ? nil:h2)
        let exact=try CityTileArchive(data:prior.terrain,scope:prior.scope,heightRoot:prior.heightRoot)
        precondition(exact.tileIDs==selected.tileIDs)
        print("WAVE48_STRICT_PRODUCT_FLAG_PASS product=\(selected.label) explicit48=\(explicit) actualScene=\(CityTileGrid.asterionSceneIDs.count) ownBytes=true wrongScopeDenied=true")
    }
}
