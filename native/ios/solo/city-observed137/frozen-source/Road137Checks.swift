import Foundation
@main @MainActor enum Road137Checks{
    enum Failure:Error,CustomStringConvertible {case check(String);var description:String{switch self{case .check(let s):return s}}}
    struct Wire:Decodable{struct Row:Decodable{let x,z,street:Double;let owner:Int;let word,sourceTag:String};let schema:Int,sourceRevision,sourceTree:String,rows:[Row],counts:[String:Int]}
    static func require(_ yes:Bool,_ what:String)throws{if !yes{throw Failure.check(what)}}
    static func main()throws{
        let r=URL(fileURLWithPath:CommandLine.arguments[1]),p=r.appendingPathComponent("CityHeliosPhysicalAssetsX44"),h=r.appendingPathComponent("CityFullHeightStoreV1")
        let bytes=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        try require(CityArchiveDigest.hex(bytes)=="4c1f37137b66892a9b52da8d611b94747d98e7013a4c42442120589c7d57c443","exact source street oracle pin")
        let raw=try JSONDecoder().decode(Wire.self,from:bytes)
        try require(raw.schema==1&&raw.sourceRevision==CityTileGrid.sourceRevision&&raw.sourceTree==CityTileGrid.sourceTree&&raw.rows.count==6464,"actual source oracle")
        let newBytes=try Data(contentsOf:p.appendingPathComponent("terrain-observed-137.json")),oldBytes=try Data(contentsOf:p.appendingPathComponent("terrain-observed-134.json")),receipt=try CityMatchedCollisionAssetReceipt.load(physicalRoot:p)
        let a=try CityTileArchive(data:newBytes,scope:.qualifiedAsterionObservedWestX51,heightRoot:h,matchedCollision:receipt)
        let cache=try CityTileCache(archive:a,capacity:4),lease=cache.begin()
        var checked=0,counts:[String:Int]=[:],maxDiff=0.0,hairpin=0
        for id in [110,111,112]{
            guard let w=try cache.admit([id],lease:lease)else{throw Failure.check("no actual owner")}
            let before=(a.seekReads,cache.collisionSeekReads)
            for q in raw.rows.filter({$0.owner==id}){
                try require(try CityTileGrid.owner(q.x,q.z)==q.owner,"exact point owner")
                let street=try w.streetDistance(x:q.x,z:q.z),word=withUnsafeBytes(of:street.bitPattern.littleEndian){$0.map{String(format:"%02x",$0)}.joined()}
                let diff=abs(street-q.street);try require(word==q.word,"source word mismatch owner \(id) at \(q.x),\(q.z) swift \(street) JS \(q.street) bits \(word) vs \(q.word)")
                checked+=1;counts[q.sourceTag,default:0]+=1;maxDiff=max(maxDiff,diff)
                if abs(CityTileGrid.wrap(q.x+480))<180{hairpin+=1}
            }
            try require(a.seekReads==before.0&&cache.collisionSeekReads==before.1,"source road query no IO")
        }
        try require(checked==6464&&counts==raw.counts&&maxDiff==0&&hairpin>0,"all actual source exact")
        // Old read-only entry and incomplete new physical archive must not
        // gain the new original bending branch.
        do{_=try CityTileGrid.streetDistance(-659.9345729696753,-241.700028202803);throw Failure.check("legacy read-only grant")}catch CityTileError.unavailableTile{}
        let unmatched=try CityTileArchive(data:newBytes,scope:.qualifiedAsterionObservedWestX51,heightRoot:h)
        let un=try CityTileCache(archive:unmatched,capacity:4),ul=un.begin()
        guard let uw=try un.admit([111],lease:ul),uw.collisionTileIDs.isEmpty else{throw Failure.check("unmatched control source")}
        do{_=try uw.streetDistance(x:-659.9345729696753,z:-241.700028202803);throw Failure.check("unmatched source hairpin admitted")}catch CityTileError.unavailableTile{}
        let old=try CityTileArchive(data:oldBytes,scope:.qualifiedAsterionObservedSouthX50,heightRoot:h,matchedCollision:receipt)
        let oc=try CityTileCache(archive:old,capacity:4),ol=oc.begin()
        guard let ow=try oc.admit([129],lease:ol),let nw=try cache.admit([129],lease:lease)else{throw Failure.check("old source owner")}
        let before=(old.seekReads,oc.collisionSeekReads,a.seekReads,cache.collisionSeekReads)
        for x in [-719.9,-660.000000001,-660,-659.999999999,-615,-600.000000001]{for z in [-239.9,-180,-120.000000001]{
            try require(try ow.streetDistance(x:x,z:z).bitPattern==nw.streetDistance(x:x,z:z).bitPattern,"exact old known hairpin unchanged")
        }}
        try require(old.seekReads==before.0&&oc.collisionSeekReads==before.1&&a.seekReads==before.2&&cache.collisionSeekReads==before.3,"old/new source no extra IO")
        print("OBSERVED137_ACTUAL_MATCHED_STREET_PASS comparisons=\(checked) hairpin=\(hairpin) maxResidual=\(maxDiff) originalBoundary=true old129Exact18=true legacyAndUnmatchedRefuse=true noQueryIO=true")
    }
}
