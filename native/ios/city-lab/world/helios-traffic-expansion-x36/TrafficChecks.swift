import Foundation

private struct Failure: Error, CustomStringConvertible {
    let description: String
    init(_ text: String) { description = text }
}
private func check(_ pass: Bool, _ why: String) throws { if !pass { throw Failure(why) } }
private struct Mark: Decodable { let id: Int; let v: Double }
private struct Cache: Decodable { let x, z, time: Double; let ids: [Int] }
private struct Sample: Decodable { let id, owner: Int; let at, gap, speed: Double; let neg: Bool }
private struct Probe: Decodable {
    let id: Int; let x, z, time: Double; let reset: Bool; let expected: [Sample]; let cache: Cache
}
private struct Step: Decodable {
    let x, z, previousX, previousZ, time: Double
    let expected: [Sample]; let terrainOwners: [Int]; let cache: Cache; let hidden: [Mark]
    let destroyed: Int; let bursts: [Int]
}
private struct Route: Decodable { let id: Int; let rows: [Step] }
private struct Instance: Decodable { let id: Int; let words: [UInt32] }
private struct View: Decodable {
    let id: Int; let x, z, time: Double; let query: CityTrafficVisualQuery
    let parkedUntil, hidden: [Mark]; let parked, moving: [[Instance]]
}
private struct Tile: Decodable { let id: Int; let initialFleet, residentParked: [Int] }
private struct Oracle: Decodable {
    let pin, tree: String; let added, candidate: [Int]; let tiles: [Tile]
    let probes: [Probe]; let routes: [Route]; let views: [View]
}
private let added = [133,134,135,136,151,154,190]
private func samples(_ actual: [CityTrafficSample], _ source: [Sample], _ registry: CityTrafficRegistry) throws {
    try check(actual.count == source.count, "source contact count")
    for (a, s) in zip(actual, source) {
        try check(a.id == s.id && a.at == s.at && a.gap == s.gap && a.speed == s.speed &&
                  ((a.speed == 0 && a.speed.sign == .minus) == s.neg), "source contact order/pose/speed")
        try check(try CityTileGrid.owner(registry.fleet[a.id].x, a.at) == s.owner, "source vehicle terrain owner")
    }
}
private func compare(_ state: CityTrafficWindowState, _ c: Cache) throws {
    try check(state.x == c.x && state.z == c.z && state.time == c.time && state.ids == c.ids, "source cached sweep")
}
private func words(_ columns: ArraySlice<SIMD4<Float>>) -> [UInt32] {
    columns.flatMap { [$0.x.bitPattern, $0.y.bitPattern, $0.z.bitPattern, $0.w.bitPattern] }
}
@main private struct TrafficChecks {
    @MainActor static func main() throws {
        let args = CommandLine.arguments
        guard args.count == 5 else { throw Failure("registry, oracle, parked pack, sealed west archive") }
        func data(_ i: Int) throws -> Data { try Data(contentsOf: URL(fileURLWithPath: args[i])) }
        let r = try CityTrafficRegistry(data: data(1)), o = try JSONDecoder().decode(Oracle.self, from: data(2))
        let parked = try CityParkedTrafficArchive(data: data(3), registry: r)
        try check(o.pin == CityTileGrid.sourceRevision && o.tree == CityTileGrid.sourceTree && o.added == added &&
                  o.tiles.map(\.id) == added && o.routes.map(\.id) == added && o.candidate == [133,134,135,136,151,154,169,170,171,187,188,189,190], "source and area")
        let west = try CityTileArchive(data: data(4), scope: .qualifiedWest)
        let oldCache = try CityTileCache(archive: west, capacity: 4), lease = oldCache.begin()
        let old = try oldCache.admit(CityTileGrid.scopeIDs, lease: lease)!
        for tile in o.tiles {
            let cars = try r.fleet.filter { try CityTileGrid.owner($0.x, $0.position(0)) == tile.id }.map(\.id)
            let sites = try r.parked.filter { try CityTileGrid.owner($0.x, $0.z) == tile.id }.map(\.id)
            try check(cars == tile.initialFleet && sites == tile.residentParked && sites.isEmpty, "native initial source membership")
            do { _ = try oldCache.admit([tile.id], lease: lease); throw Failure("old scope admitted expansion") }
            catch CityTileError.invalidWindow {}
            try check(oldCache.accepts(old) && oldCache.residentTiles == 4, "failed admission must preserve current window")
        }
        var state = CityTrafficWindowState(), nSamples = 0, clipped = 0, fromOutside = Set<Int>()
        for p in o.probes {
            if p.reset { state = .init() }
            let direct = try r.direct(x:p.x,z:p.z,time:p.time)
            let cached = try r.contacts(x:p.x,z:p.z,time:p.time,cache:&state)
            try samples(direct,p.expected,r); try samples(cached,p.expected,r); try compare(state,p.cache)
            nSamples += cached.count
            for s in p.expected where !o.candidate.contains(s.owner) { clipped += 1; fromOutside.insert(s.owner) }
        }
        var rawTicks = 0, rawSamples = 0, firstBlocks = [Int:Int]()
        for route in o.routes {
            var cache = CityTrafficWindowState(), hidden = [Double](repeating:0,count:r.fleet.count)
            for (index,t) in route.rows.enumerated() {
                let found = try r.contacts(x:t.x,z:t.z,time:t.time,cache:&cache)
                try samples(found,t.expected,r); try compare(cache,t.cache)
                var owners = Set([try CityTileGrid.owner(t.x,t.z), try CityTileGrid.owner(t.previousX,t.previousZ)])
                for a in found where hidden[a.id] <= t.time { owners.insert(try CityTileGrid.owner(r.fleet[a.id].x,a.at)) }
                try check(owners.sorted() == t.terrainOwners && (try CityTileGrid.owner(t.x,t.z)) == route.id, "actual stage terrain footprint")
                if !owners.isSubset(of:Set(o.candidate)), firstBlocks[route.id] == nil { firstBlocks[route.id] = index+1 }
                hidden = [Double](repeating:0,count:r.fleet.count); for h in t.hidden { hidden[h.id] = h.v }
                rawTicks += 1; rawSamples += found.count
            }
        }
        var parkedRows = 0, movingWords = 0, observed = Set<Int>()
        for v in o.views {
            var marks = [Double](repeating:0,count:r.parked.count); for m in v.parkedUntil {marks[m.id]=m.v}
            let sel = try CityParkedTrafficSelection.select(registry:r,archive:parked,x:v.x,z:v.z,clock:v.time,parkedUntil:marks,query:v.query)
            try check(sel.batches.count == v.parked.count, "source parked batch count")
            for (batch,source) in zip(sel.batches,v.parked) {
                try check(batch.ids == source.map(\.id) && batch.columns.count == 4 * source.count, "source parked IDs")
                for (i,s) in source.enumerated() {
                    try check(words(batch.columns[4*i..<4*i+4]) == s.words, "source parked matrix")
                    observed.insert(s.id); parkedRows += 1
                }
            }
            // Source moving draw witness, NOT native visual qualification:
            // verify registry side (clock, owner IDs, positions, paint/brake,
            // batch order and hidden history) without minting a session frame.
            for (kind,batch) in v.moving.enumerated() {
                var last = -1
                for s in batch {
                    let c = r.fleet[s.id], w = s.words, position = v.z + CityTileGrid.wrap(c.position(v.time)-v.z)
                    let paint = c.truck ? 4+c.id%2 : c.id%4
                    try check(w.count == 16 && s.id>last && c.truck == (kind==1) &&
                              !v.hidden.contains(where:{$0.id == s.id && $0.v>v.time}), "source visual row identity/hidden")
                    try check(w[12] == Float(v.x+CityTileGrid.wrap(c.x-v.x)).bitPattern &&
                              w[14] == Float(position).bitPattern && w[3] == Float(paint).bitPattern &&
                              w[7] == Float(abs(c.velocity(v.time)) < abs(c.speed)*0.94 ? 1:0).bitPattern,
                              "moving registry metadata/pose")
                    movingWords += 4; last=s.id
                }
            }
        }
        try check(o.probes.count==1960 && nSamples==968 && rawTicks==1680 && rawSamples==1629 && parkedRows==48 &&
                  observed.sorted()==Array(28...33) && movingWords==4480 && clipped>0 &&
                  firstBlocks == [133:76,136:1,151:8,190:1], "required negative and positive coverage")
        print("PASS probes=\(o.probes.count) sampled=\(nSamples) routeTicks=\(rawTicks) routeSamples=\(rawSamples) parkedMatrices=\(parkedRows) movingRegistryWords=\(movingWords) incorrectlyClipped=\(clipped) exteriorOwners=\(fromOutside.sorted())")
    }
}
