import Foundation

/// Every mutant is compiled from a disposable copy of the exact source.
/// A semantic failure is distinct from a compiler/toolchain failure.
private struct Failure:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
@main struct CityWestArchiveMutationChecks {
    @MainActor static func main(){do{try check();print("WEST_ARCHIVE_MUTATION_GATE PASS")}catch{print("WEST_ARCHIVE_MUTATION_GATE FAIL: \(error)");exit(1)}}
    @MainActor private static func check()throws {
        let data=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1]))
        let old=try Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[2]))
        let west=try CityTileArchive(data:data,scope:.qualifiedWest)
        do{_=try CityTileArchive(data:data);throw Failure("default schema activation")}catch CityTileError.unsupportedSource{}
        let wire=try JSONSerialization.jsonObject(with:data) as! [String:Any]
        let original=(wire["tiles"] as! [[String:Any]])[0]["heights"] as! String
        var heights=Data(base64Encoded:original)!;heights[(20*41+20)*4] ^= 1
        var changed=data;changed.replaceSubrange(changed.range(of:Data(original.utf8))!,with:heights.base64EncodedString().utf8)
        do{_=try CityTileArchive(data:changed,scope:.qualifiedWest);throw Failure("finite interior source height mutation admitted")}catch CityTileError.unsupportedSource{}
        let cache=try CityTileCache(archive:west,capacity:4),lease=cache.begin(),foreign=try CityTileCache(archive:west,capacity:4),foreignLease=foreign.begin()
        let a=try cache.admit(CityTileGrid.scopeIDs,lease:lease)!,different=try foreign.admit(CityTileGrid.scopeIDs,lease:foreignLease)!
        guard !cache.accepts(different)else{throw Failure("foreign matching revision accepted")}
        do{_=try cache.admit([169,170,171,187,188,189],lease:lease);throw Failure("six active heights admitted")}catch CityTileError.invalidWindow{}
        guard cache.accepts(a)else{throw Failure("invalid admission changed current window")}
        let b=try cache.admit([169,170,187,188],lease:lease)!
        guard !cache.accepts(a),cache.accepts(b)else{throw Failure("evicted old revision accepted")}
        guard try b.streetDistance(x:-121,z:119)==1 else{throw Failure("admitted west street grid differs")}
        let legacy=try CityTileArchive(data:old),oldCache=try CityTileCache(archive:legacy),oldLease=oldCache.begin()
        do{_=try oldCache.admit([169],lease:oldLease);throw Failure("legacy west admission")}
        catch CityTileError.invalidWindow{}
    }
}
