import Foundation
@main @MainActor enum Flag137Checks{
    enum Failure:Error{case check(String)}
    static func main()throws{
        let r=URL(fileURLWithPath:CommandLine.arguments[1]),p=r.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=r.appendingPathComponent("CityFullHeightStoreV1")
        let receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let oldBytes=try Data(contentsOf:p.appendingPathComponent("terrain-observed-134.json")),newBytes=try Data(contentsOf:p.appendingPathComponent("terrain-observed-137.json"))
        let old=try CityTileArchive(data:oldBytes,scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        guard old.tileIDs.count==134 else{throw Failure.check("prior134 unavailable")}
        let scope=CityPhysicalArchiveScope.qualifiedAsterionObservedWestX51
        #if HIGHWAY_CITY_EXPANDED_137_SCOPE_QUALIFICATION
        guard scope.extraEnabled else{throw Failure.check("new source flag unavailable")}
        let a=try CityTileArchive(data:newBytes,scope:scope,heightRoot:h,matchedCollision:receipt)
        guard a.tileIDs.count==137 else{throw Failure.check("actual new source")}
        var corrupt=newBytes;corrupt[corrupt.startIndex+10]^=1
        for d in [oldBytes,corrupt]{
            do{_=try CityTileArchive(data:d,scope:scope,heightRoot:h,matchedCollision:receipt);throw Failure.check("incompatible new source accepted")}catch CityTileError.unsupportedSource{}
        }
        do{_=try CityTileArchive(data:newBytes,scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt);throw Failure.check("new data as old source accepted")}catch CityTileError.unsupportedSource{}
        do{_=try CityTileArchive(data:newBytes,scope:scope,heightRoot:nil);throw Failure.check("unmatched new source accepted")}catch CityTileError.unsupportedSource{}
        print("OBSERVED137_EXACT_SOURCE_NEGATIVE_PASS mismatchedOldNew=true sameSizeTamper=true missingHeight=true prior134Unchanged=true")
        #else
        guard !scope.extraEnabled else{throw Failure.check("new source without host qualification enabled")}
        do{_=try CityTileArchive(data:newBytes,scope:scope,heightRoot:h,matchedCollision:receipt);throw Failure.check("new source without qualification accepted")}catch CityTileError.unsupportedSource{}
        print("OBSERVED137_HOST_FLAG_OFF_REFUSES_NEW_SCOPE_PASS prior134Unchanged=true noNewSourceGrant=true")
        #endif
    }
}
