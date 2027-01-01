import Foundation
import Dispatch
@_silgen_name("skylineCountBegin") private func countBegin()
@_silgen_name("skylineCountEnd") private func countEnd()->UInt64
@_silgen_name("skylineCountBytes") private func countBytes()->UInt64
@_silgen_name("skylineConsume") private func consumeBytes(_ bytes:UnsafeRawPointer,_ size:Int)->UInt64
private enum Refusal:Error {case unexpected,check(String)}
private struct Tape:Decodable {
    struct Row:Decodable {struct State:Decodable {let x,z:Double;let owner:Int};let state:State}
    let rows:[Row];let sourceRevision:String;let owners:[Int]
}
private struct Timing:Encodable {let baseline:Bool,nsPerRead:Double,checksum:UInt64}
private struct Allocation:Encodable {let baseline:Bool,count,bytes,reads,checksum:UInt64}
private struct Report:Encodable {
    let routePositionObservations,routeOwnerCrossings,routeWindowRevisions,exactChecks,heightWordsChecked:Int
    let peakResidentTiles,finalResidentTiles,routeDecodeCount,routeReuseCount,routeRetireCount:Int
    let timingReadsPerArm:Int,baselineMedianNS,candidateMedianNS:Double,allocationReadsPerArm,baselineAllocations,candidateAllocations,baselineBytes,candidateBytes:UInt64
    let timings:[Timing],allocations:[Allocation]
    let physicalTicksCommitted=0,actualStageRun=false,actualApple=false,actualIPhone=false,productActivation=false
}
private func median(_ a:[Double])->Double {let b=a.sorted();return (b[(b.count-1)/2]+b[b.count/2])*0.5}
@inline(never) private func baselineRead(_ w:CityTileWindow)->UInt64 {
    let ids=w.exactOriginalGetterForProbe
    return ids.withUnsafeBytes {consumeBytes($0.baseAddress!,$0.count)}
}
@inline(never) private func candidateRead(_ w:CityTileWindow)->UInt64 {
    let ids=w.tileIDs
    return ids.withUnsafeBytes {consumeBytes($0.baseAddress!,$0.count)}
}
@main @MainActor private enum Main {
    static var checks=0
    static func check(_ pass:Bool,_ what:String)throws {checks+=1;if !pass{throw Refusal.check(what)}}
    static func invalid(_ cache:CityTileCache,_ ids:[Int],_ lease:CityTileLease,_ previous:CityTileWindow)throws {
        let m=cache.metrics
        do{_=try cache.admit(ids,lease:lease);throw Refusal.unexpected}
        catch CityTileError.invalidWindow{}
        try check(cache.accepts(previous) && cache.metrics==m && cache.window(for:lease)?.tileIDs==previous.tileIDs,"invalid cannot alter current window or metrics")
    }
    static func valid(_ cache:CityTileCache,_ ids:[Int],_ lease:CityTileLease)throws->CityTileWindow {
        guard let w=try cache.admit(ids,lease:lease) else{throw Refusal.unexpected}
        try check(w.tileIDs==ids.sorted() && w.tileIDs==w.exactOriginalGetterForProbe && cache.accepts(w),"actual sorted independent membership")
        try check(w.residentHeightBytes==ids.count*CityTileGrid.tileBytes && cache.residentHeightBytes==w.residentHeightBytes && cache.residentTiles==ids.count,"actual exact resident bytes")
        try check(try ids.allSatisfy{try w.tile($0).id==$0},"actual window tile identity")
        // COW is read-only at the owner; modifying a caller-local array cannot alter the historical or the current window.
        var retained=w.tileIDs;retained[0] = -999;try check(w.tileIDs==ids.sorted() && retained[0]==(-999),"caller local mutation does not alter owner keys")
        return w
    }
    static func timed(_ baseline:Bool,_ windows:[CityTileWindow],_ cycles:Int)->Timing {
        let t=DispatchTime.now().uptimeNanoseconds;var sum:UInt64=0
        if baseline{for _ in 0..<cycles{for w in windows{sum&+=baselineRead(w)}}}
        else{for _ in 0..<cycles{for w in windows{sum&+=candidateRead(w)}}}
        return .init(baseline:baseline,nsPerRead:Double(DispatchTime.now().uptimeNanoseconds-t)/Double(cycles*windows.count),checksum:sum)
    }
    static func allocated(_ baseline:Bool,_ windows:[CityTileWindow],_ cycles:Int)->Allocation {
        var sum:UInt64=0
        countBegin()
        if baseline{for _ in 0..<cycles{for w in windows{sum&+=baselineRead(w)}}}
        else{for _ in 0..<cycles{for w in windows{sum&+=candidateRead(w)}}}
        let n=countEnd(),b=countBytes()
        return .init(baseline:baseline,count:n,bytes:b,reads:UInt64(cycles*windows.count),checksum:sum)
    }
    static func main()throws {
        let args=CommandLine.arguments
        try check(args.count==5,"terrain, actual height root, exact tape, result JSON")
        let archive=try CityTileArchive(data:Data(contentsOf:URL(fileURLWithPath:args[1])),scope:.qualifiedAsterionWaveX48,heightRoot:URL(fileURLWithPath:args[2]))
        let tape=try JSONDecoder().decode(Tape.self,from:Data(contentsOf:URL(fileURLWithPath:args[3])))
        try check(archive.tileIDs.count==48 && archive.archiveHeightBytes==0 && tape.sourceRevision==CityTileGrid.sourceRevision && tape.owners==[189,188,206] && tape.rows.count==2321,"exact actual source archive, seekable heights and original route tape")
        let scope=try CityHeliosAdmission.Scope(archive:archive),cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin()
        var w=try valid(cache,CityTileGrid.scopeIDs,lease),retained=w,lastOwner=189,crossings=0,revisions=0,heightWords=0,peakResident=cache.residentTiles
        // Pure exact original admission on original route positions, actual
        // verified archive/cache; NOT a Stage simulation or physics replay.
        for (index,row) in tape.rows.enumerated(){
            let s=row.state
            try check(try CityTileGrid.owner(s.x,s.z)==s.owner,"exact route owner coordinate")
            let prior=w
            let a=try CityHeliosAdmission.wanted(x:s.x,z:s.z,current:w.exactOriginalGetterForProbe,scope:scope)
            let b=try CityHeliosAdmission.wanted(x:s.x,z:s.z,current:w.tileIDs,scope:scope)
            try check(a==b,"actual original owner-admission proposal equality")
            w=try valid(cache,Array(b.reversed()),lease)
            if s.owner != lastOwner{crossings+=1; lastOwner=s.owner}
            if w.revision != prior.revision {revisions+=1;try check(!cache.accepts(prior),"retained previous revision not current")}
            else {try check(cache.accepts(prior),"same owner set retains same revision")}
            try check(try w.tile(s.owner).heightCount==1681,"actual verified route owner tile")
            let tile=try w.tile(s.owner),u=index%41,v=(index/41)%41
            let word=try tile.heightWord(i:u,j:v)
            try check(try w.tile(s.owner).heightWord(i:u,j:v)==word && retained.tileIDs==CityTileGrid.scopeIDs,"actual height sample unchanged; historical keys retained")
            heightWords+=1;peakResident=max(peakResident,cache.residentTiles)
        }
        try check(crossings==2 && revisions>0 && w.tileIDs.contains(206) && peakResident<=4 && !cache.accepts(retained),"actual original source route crosses both west/south owner seams")
        let routeMetrics=cache.metrics,routeFinal=cache.residentTiles
        let prior=w
        for bad in [[],[206,206],[324],[-1],[152],[170,171,188,189,206]]{try invalid(cache,bad,lease,prior)}
        do{_=try prior.tile(323);throw Refusal.unexpected}catch CityTileError.unavailableTile{}
        try check(try prior.tileIDs.allSatisfy{try prior.tile($0).id==$0},"all resident IDs remain available")
        let foreignCache=try CityTileCache(archive:archive,capacity:4),foreign=foreignCache.begin()
        let foreignW=try valid(foreignCache,[189],foreign)
        try check(!cache.accepts(foreignW) && !foreignCache.accepts(prior) && cache.window(for:foreign)==nil,"foreign lease cannot validate either current owner")
        try check(try cache.admit([],lease:foreign)==nil,"stale/foreign rejected before ID validation")
        try check(cache.retire(lease) && !cache.retire(lease) && cache.residentHeightBytes==0 && cache.window(for:lease)==nil && !cache.accepts(prior),"retirement invalidates actual current window")
        try check(prior.tileIDs==prior.exactOriginalGetterForProbe && retained.tileIDs==CityTileGrid.scopeIDs,"retained historical keys remain immutable after retirement")
        let reopened=cache.begin()
        let w2=try valid(cache,[171,170,189,188],reopened)
        try check(w2.revision==1 && !cache.accepts(retained) && !cache.accepts(prior) && cache.accepts(w2),"reopen revision collision does not revive historical leases")
        let same=try valid(cache,[188,189,170,171],reopened)
        try check(same.revision==w2.revision && cache.accepts(w2),"reordered same requested set retains actual cache revision")
        let overlap=try valid(cache,[188,189,206],reopened)
        try check(overlap.revision==2 && !cache.accepts(w2) && cache.metrics.reused==2,"overlap reuse retained exactly two tiles")
        let disjoint=try valid(cache,[126],reopened)
        try check(disjoint.revision==3 && cache.metrics.reused==2 && cache.metrics.retired==5,"disjoint retirement metrics unchanged")
        try check(try cache.admit([189],lease:lease)==nil,"old valid lease rejected after reopen")
        // Real cache windows with 1..4 owners, all valid. Retained windows are
        // intentionally read as immutable lookup data only, not current leases.
        let windows=[foreignW,try valid(cache,[188,189],reopened),try valid(cache,[206,188,189],reopened),try valid(cache,[170,171,188,189],reopened)]
        for (i,sample) in windows.enumerated(){try check(sample.tileIDs.count==i+1 && candidateRead(sample)==baselineRead(sample),"benchmark exact real owner payload")}
        for _ in 0..<4{_=timed(true,windows,512);_=timed(false,windows,512)}
        var times=[Timing](),allocs=[Allocation]();let cycles=4096,ac=2048
        for _ in 0..<20{for old in [true,false,false,true]{times.append(timed(old,windows,cycles))}}
        for _ in 0..<8{for old in [true,false,false,true]{allocs.append(allocated(old,windows,ac))}}
        try check(Set(times.map(\.checksum)).count==1 && Set(allocs.map(\.checksum)).count==1,"exact same consumed payload in every paired arm")
        let a=allocs.filter(\.baseline),b=allocs.filter{!$0.baseline},ca=a.reduce(UInt64(0)){$0+$1.count},cb=b.reduce(UInt64(0)){$0+$1.count},ba=a.reduce(UInt64(0)){$0+$1.bytes},bb=b.reduce(UInt64(0)){$0+$1.bytes}
        try check(ca>0 && cb<ca && bb<ba,"actual labeled Linux allocation microbenchmark lower")
        let report=Report(routePositionObservations:tape.rows.count,routeOwnerCrossings:crossings,routeWindowRevisions:revisions,exactChecks:checks,heightWordsChecked:heightWords,peakResidentTiles:peakResident,finalResidentTiles:routeFinal,routeDecodeCount:routeMetrics.decoded,routeReuseCount:routeMetrics.reused,routeRetireCount:routeMetrics.retired,timingReadsPerArm:times.filter(\.baseline).count*cycles*windows.count,baselineMedianNS:median(times.filter(\.baseline).map(\.nsPerRead)),candidateMedianNS:median(times.filter{!$0.baseline}.map(\.nsPerRead)),allocationReadsPerArm:a.reduce(0){$0+$1.reads},baselineAllocations:ca,candidateAllocations:cb,baselineBytes:ba,candidateBytes:bb,timings:times,allocations:allocs)
        let enc=JSONEncoder();enc.outputFormatting=[.prettyPrinted,.sortedKeys];try enc.encode(report).write(to:URL(fileURLWithPath:args[4]),options:.atomic)
        print("OWNER_KEY_PASS actualArchive48=true routePositions=\(report.routePositionObservations) crossings=\(crossings) revisions=\(revisions) exactChecks=\(checks) noPhysicalTicks=true medianNS=\(report.baselineMedianNS)/\(report.candidateMedianNS) allocationReads=\(report.allocationReadsPerArm) allocations=\(ca)/\(cb) bytes=\(ba)/\(bb)")
    }
}
