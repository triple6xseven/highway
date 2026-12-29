import Foundation

private struct Failure: Error, CustomStringConvertible {
    let description: String
    init(_ text: String) { description = text }
}
private func check(_ pass: Bool, _ why: String) throws { if !pass { throw Failure(why) } }
private struct Mark: Decodable { let id: Int; let v: Double }
private struct Burst: Decodable { let id: Int; let x,y,z,at,speed: Double; let neg: Bool }
private struct Cache: Decodable { let x,z,time: Double; let ids:[Int] }
private struct History: Decodable {
    let clock,until: Double; let combo,reward,serial,destroyed: Int
    let last,hidden,parked: [Mark]; let bursts: [Burst]; let cache: Cache
}
private struct Row: Decodable {
    let previousX,previousZ,time: Double; let terrainOwners:[Int]
    let input,output:CityTrafficVehicleBody; let history:History; let signs:[Bool]
}
private struct Stage: Decodable { let id:Int;let rows:[Row] }
private struct Oracle: Decodable {let pin,tree:String;let stages:[Stage]}
private func zeroSign(_ x:Double)->Bool {x==0 && x.sign == .minus}
private func vector(_ marks:[Mark],_ n:Int,_ initial:Double)throws->[Double] {
    var values=[Double](repeating:initial,count:n),seen=Set<Int>()
    for m in marks {
        try check(values.indices.contains(m.id) && seen.insert(m.id).inserted, "fixture sparse ID")
        values[m.id]=m.v
    }
    return values
}
private func compare(_ result:CityTrafficReceipt,_ row:Row,_ name:String)throws {
    let b=result.body,s=b.support,h=result.history,w=row.history
    try check(b==row.output, name+" changed post-wheel body")
    try check([s.roadKick,s.roadSide,s.rollRate,s.pitchRate,s.heaveRate].map(zeroSign)==row.signs, name+" zero sign")
    try check(h.clock==w.clock && h.until==w.until && h.combo==w.combo && h.reward==w.reward && h.serial==w.serial &&
              h.destroyed==w.destroyed && h.bursts.count==w.bursts.count && h.started, name+" post-stage counters")
    for (a,e) in zip(h.bursts,w.bursts) {
        try check(a.id==e.id && a.x==e.x && a.y==e.y && a.z==e.z && a.at==e.at && a.speed==e.speed &&
                  zeroSign(a.speed)==e.neg, name+" original source burst")
    }
    let last=try vector(w.last,288,-100),hidden=try vector(w.hidden,288,0),parked=try vector(w.parked,63,0)
    try check(h.last==last && h.hiddenUntil==hidden && h.parkedUntil==parked, name+" source per-entity ledgers")
    try check(h.cache.x==w.cache.x && h.cache.z==w.cache.z && h.cache.time==w.cache.time && h.cache.ids==w.cache.ids,name+" source cache")
}
@main private struct ResponseChecks {
    @MainActor static func main() {
        do { try run() } catch { print("FAIL: \(error)"); exit(1) }
    }
    @MainActor private static func run()throws {
        let args=CommandLine.arguments
        #if X36_TRAFFIC_TERRAIN
        try check(args.count==5,"registry, stage fixture, new archive, sealed traffic-only terrain")
        #else
        try check(args.count==4,"registry, stage fixture, new archive")
        #endif
        func data(_ i:Int)throws->Data {try Data(contentsOf:URL(fileURLWithPath:args[i]))}
        let registry=try CityTrafficRegistry(data:data(1)),stageData=try data(2)
        try check(CityArchiveDigest.hex(stageData)=="f6157fc91ad1ed6a6de755c636138106c1d2d0b72e2044283024d764e2a9df61","stage bytes")
        let fixture=try JSONDecoder().decode(Oracle.self,from:stageData)
        try check(fixture.pin==CityTileGrid.sourceRevision && fixture.tree==CityTileGrid.sourceTree,"source pin")
        let archive=try CityTileArchive(data:data(3),scope:.qualifiedHeliosX36)
        let kernel=try CityTrafficResponseKernel(registry:registry,referenceTrig:.node24LinuxX64)
        #if X36_TRAFFIC_TERRAIN
        let npcGround=try CityTrafficOnlyTerrain.load(from:URL(fileURLWithPath:args[4]))
        #endif
        var count=0,impacts=[Int](),blocked=[Int:Int](),refusedPlayer=0
        for trace in fixture.stages {
            var h=CityTrafficHistory()
            let cache=try CityTileCache(archive:archive,capacity:4),lease=cache.begin()
            for (index,row) in trace.rows.enumerated() {
                let b=row.input.support
                let centers=Set([try CityTileGrid.owner(b.x,b.z),try CityTileGrid.owner(row.previousX,row.previousZ)])
                try check(centers==[trace.id],"source left original tile")
                let groundFootprint=Set(row.terrainOwners),area=Set(CityTileGrid.qualifiedHeliosX36IDs)
                let before=h
                #if X36_TRAFFIC_TERRAIN
                // Choose only driver centres: no accidental extra neighbour
                // can make an NPC-height substitution appear correct.
                if index==0 {
                    let foreign=try cache.admit([170],lease:lease)!
                    do {
                        _=try kernel.candidate(row.input,previousX:row.previousX,previousZ:row.previousZ,history:h,clock:row.time,window:foreign,trafficGround:npcGround)
                        throw Failure("traffic-height archive granted player ownership")
                    } catch CityTileError.unavailableTile {}
                    try check(h==before && cache.accepts(foreign),"failed player-owner check changed state")
                    refusedPlayer+=1
                }
                let win=try cache.admit(centers.sorted(),lease:lease)!
                if index==0,let foreign=fixture.stages.first(where:{$0.id != trace.id})?.rows.first {
                    // Deliberately splice only the previous driver centre
                    // from another genuine route. Even global NPC heights
                    // must not authorize the foreign previous player state.
                    do {
                        _=try kernel.candidate(row.input,previousX:foreign.previousX,previousZ:foreign.previousZ,history:h,clock:row.time,window:win,trafficGround:npcGround)
                        throw Failure("traffic-height archive granted previous player ownership")
                    } catch CityTileError.unavailableTile {}
                    try check(h==before && cache.accepts(win),"previous driver refusal changed owner")
                    refusedPlayer+=1
                }
                let proposal=try kernel.candidate(row.input,previousX:row.previousX,previousZ:row.previousZ,history:h,clock:row.time,window:win,trafficGround:npcGround)
                #else
                let available=groundFootprint.intersection(area).sorted()
                let win=try cache.admit(available,lease:lease)!
                if !groundFootprint.isSubset(of:area) {
                    do {
                        _=try kernel.candidate(row.input,previousX:row.previousX,previousZ:row.previousZ,history:h,clock:row.time,window:win)
                        throw Failure("missing mandatory NPC elevation silently admitted")
                    } catch CityTileError.unavailableTile {}
                    try check(h==before && cache.accepts(win),"NPC frontier changed stage or residents")
                    blocked[trace.id]=index+1;break
                }
                let proposal=try kernel.candidate(row.input,previousX:row.previousX,previousZ:row.previousZ,history:h,clock:row.time,window:win)
                #endif
                try check(h==before && cache.accepts(win) && cache.residentTiles<=4,"stage proposal mutated scope")
                try compare(proposal,row,"tile \(trace.id) tick \(index+1)")
                if proposal.history.destroyed>h.destroyed,let last=proposal.history.bursts.last {impacts.append(last.id)}
                h=proposal.history;count+=1
            }
        }
        #if X36_TRAFFIC_TERRAIN
        try check(count==1680 && refusedPlayer==14 && impacts==[124,244,250,249],"complete seven source feeds and original impacts")
        print("PASS typed NPC base terrain: \(count) post-wheel responses, \(impacts), rejected \(refusedPlayer) foreign player windows")
        #else
        try check(count==802 && blocked==[133:76,136:1,151:8,190:1],"old physical-only negative controls")
        print("PASS unchanged kernel: \(count) exact post-wheel responses, original NPC terrain missing at \(blocked.sorted{$0.key<$1.key})")
        #endif
    }
}
