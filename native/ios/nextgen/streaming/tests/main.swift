private func cid(_ n: Int) -> NGChunkID {
    NGChunkID(district: UInt16(n % 324), part: UInt16(n / 324))
}
private func chunk(_ n: Int, _ quality: NGSceneQuality = .sharp, _ detail: NGSceneDetail = .near,
                   cpu: Int = 700000, device: Int = 1100000, transfer: Int = 370000) -> NGChunkDescriptor {
    .init(asset: .init(id: cid(n), contentRevision: 17, quality: quality, detail: detail),
          stagingBytes: cpu, deviceBytes: device, transferBytes: transfer)
}
private func checked(_ ok: @autoclosure () -> Bool, line: Int = #line) {
    if !ok() { fatalError("invariant failed at line \(line)") }
}
private func assertReject(_ expected: NGStreamReject, _ op: () throws -> Void) {
    do { try op(); fatalError("no error") }
    catch let error as NGStreamReject { checked(error == expected) } catch { fatalError("\(error)") }
}
private func sample(_ i: Int, _ meters: Double) -> NGRouteSample { .init(id: cid(i), distanceM: meters) }

private func plannerCases() {
    var p = NGStreamPlanner()
    let a = sample(10,0)
    checked(p.plan([sample(20,68), a, sample(30,150)], speedMps: 0) == [
        .init(id:cid(10),detail:.near), .init(id:cid(20),detail:.near)])
    // Previous near survives small boundary jitter, previous membership survives beyond entry.
    checked(p.plan([a, sample(20,84)], speedMps: 0)?.last?.detail == .near)
    checked(p.plan([a, sample(20,96)], speedMps: 0)?.last?.detail == .distance)
    checked(p.plan([a, sample(20,158)], speedMps: 0)?.count == 2)
    checked(p.plan([a, sample(20,171)], speedMps: 0)?.count == 1)
    checked(p.plan([a,sample(21,250)], speedMps: 0)?.count == 1)
    checked(p.plan([a,sample(21,250)], speedMps: -55)?.count == 2)
    checked(p.plan([a,sample(30,90), sample(20,90)], speedMps: 10)?.map{$0.id} == [cid(10),cid(20),cid(30)])
    checked(p.plan([a, a], speedMps: 0) == nil)
    checked(p.plan([a, sample(12,0)], speedMps: 0) == nil)
    checked(p.plan([a,sample(6,.infinity)],speedMps:0) == nil)
    checked(p.plan(Array(repeating:a,count:25),speedMps:10) == nil)
    checked(p.plan([a],speedMps:.nan) == nil)
    p.clear()
    checked(p.plan([a,sample(20,84)], speedMps: 0)?.last?.detail == .distance)
}
private func lifecycleCases() throws {
    let o = NGStreamOwner(ownerID:7, quality:.sharp), a = chunk(1), b = chunk(2)
    try o.replaceDemand([a])
    checked(o.publication(requiring:[a.asset.id]) == .preparing(missing:[a.asset.id]))
    checked(o.publication(requiring:[]) == .invalidRequiredSet && o.publication(requiring:[b.asset.id]) == .invalidRequiredSet)
    let t = try o.issueLoads()[0]
    assertReject(.invalidPlan) { try o.replaceDemand([a,a]) }
    assertReject(.invalidPlan) { try o.replaceDemand([chunk(1,.high)]) }
    assertReject(.invalidPlan) { try o.replaceDemand([chunk(1,cpu:Int.max)]) }
    assertReject(.invalidPlan) { try o.replaceDemand([chunk(1,cpu:1)]) } // same revision, wrong bounds
    assertReject(.invalidPlan) { try o.replaceDemand([chunk(1,transfer:0)]) }
    checked(!o.uploaded(t,success:true) && !o.released(t))
    try o.replaceDemand([b]); try o.replaceDemand([a])
    let t2 = try o.issueLoads()[0]
    checked(t.serial != t2.serial && t.asset == t2.asset && o.usage.slots == 2 && o.cancelledWork == [t])
    checked(!o.decoded(t,fitsPreflight:true) && o.awaitingRelease == [t])
    checked(o.usage.cpuBytes == 2 * a.stagingBytes && o.released(t) && !o.released(t))
    checked(o.decoded(t2,fitsPreflight:true) && !o.decoded(t2,fitsPreflight:true))
    checked(o.issueUploads(frame:99) == [t2] && o.issueUploads(frame:99).isEmpty)
    try o.replaceDemand([])
    checked(!o.released(t2) && o.usage.uploading == 1 && o.residentSnapshot.isEmpty)
    checked(!o.uploaded(t2,success:true) && o.usage.cpuBytes == 0 && o.released(t2))
    try o.replaceDemand([a,b])
    let good = try o.issueLoads(); checked(good.count == 2)
    checked(o.decoded(good[0],fitsPreflight:true) && o.decoded(good[1],fitsPreflight:true))
    checked(o.issueUploads(frame:98).isEmpty && o.issueUploads(frame:100, headroom:.ample) == good)
    checked(o.uploaded(good[0],success:true) && !o.uploaded(good[1],success:false))
    checked(o.residentSnapshot == [good[0]] && !o.released(good[0]))
    checked(o.publication(requiring:[a.asset.id,b.asset.id]) == .preparing(missing:[b.asset.id]))
    checked(o.publication(requiring:[a.asset.id]) == .ready([good[0]]))
    checked(o.publication(requiring:[b.asset.id]) == .invalidRequiredSet)
    o.retire()
    checked(o.residentSnapshot.isEmpty && o.issueUploads(frame:400).isEmpty)
    assertReject(.retired) { _ = try o.issueLoads() }
    assertReject(.retired) { try o.replaceDemand([a]) }
    checked(o.publication(requiring:[a.asset.id]) == .inactive)
    let old = o.awaitingRelease
    checked(old.count == 2 && o.usage.gpuBytes == 2 * a.deviceBytes)
    for t in old { checked(o.released(t)) }; checked(o.usage.slots == 0)
    let other = NGStreamOwner(ownerID:8,quality:.sharp)
    try other.replaceDemand([a]); let ot = try other.issueLoads()[0]
    checked(ot.serial == t.serial && !other.decoded(t,fitsPreflight:true))
    checked(!other.decoded(ot,fitsPreflight:false) && other.released(ot))
}
private func fixedQualityUnderPressure() throws {
    let o = NGStreamOwner(ownerID:11,quality:.eco)
    let a = chunk(0,.eco,cpu:5*1024*1024), b = chunk(1,.eco,cpu:2*1024*1024), c = chunk(2,.eco,cpu:1)
    try o.replaceDemand([a,b,c])
    var r = try o.issueLoads()
    checked(r.count == 1 && r[0].asset == a.asset && o.decoded(r[0],fitsPreflight:true))
    let tx = o.issueUploads(frame:1); checked(tx == r); checked(o.uploaded(tx[0],success:true))
    r = try o.issueLoads(); checked(r.map{$0.asset} == [b.asset,c.asset])
    for t in r { checked(o.decoded(t,fitsPreflight:true)) }
    checked(o.issueUploads(frame:2) == [r[0]] && o.issueUploads(frame:3).isEmpty)
    checked(o.uploaded(r[0],success:true)); checked(o.issueUploads(frame:4) == [r[1]])
    checked(o.uploaded(r[1],success:true)); checked(o.residentSnapshot.map{$0.asset} == [a.asset,b.asset,c.asset])
}

private func headroomCases() throws {
    checked(NGFrameHeadroom(targetHz:60,cpuP95ms:7,gpuP95ms:12.95) == .ample)
    checked(NGFrameHeadroom(targetHz:60,cpuP95ms:7,gpuP95ms:17.27) == .tight)
    checked(NGFrameHeadroom(targetHz:30,cpuP95ms:7,gpuP95ms:17.27) == .ample)
    checked(NGFrameHeadroom(targetHz:60,cpuP95ms:nil,gpuP95ms:12.95) == .unknown)
    checked(NGFrameHeadroom(targetHz:0,cpuP95ms:7,gpuP95ms:12.95) == .unknown)
    let o = NGStreamOwner(ownerID:50,quality:.high)
    try o.replaceDemand([chunk(0,.high),chunk(1,.high),chunk(2,.high)])
    let t = try o.issueLoads()
    t.forEach { checked(o.decoded($0,fitsPreflight:true)) }
    checked(o.issueUploads(frame:1,headroom:.tight) == [t[0]])
    checked(o.uploaded(t[0],success:true))
    for f in 2..<8 { checked(o.issueUploads(frame:UInt64(f),headroom:.tight).isEmpty) }
    checked(o.issueUploads(frame:8,headroom:.tight) == [t[1]])
    checked(o.issueUploads(frame:16,headroom:.tight).isEmpty)
    checked(o.uploaded(t[1],success:true)); checked(o.issueUploads(frame:24,headroom:.tight) == [t[2]])
    checked(o.uploaded(t[2],success:true) && o.residentSnapshot == t)
}

private func quotaEdges() throws {
    let o = NGStreamOwner(ownerID:17,quality:.sharp), max = o.quality.limits.uploadBytes
    let a = chunk(0,.sharp,transfer:max), b = chunk(1,.sharp,transfer:1)
    assertReject(.invalidPlan) { try o.replaceDemand([chunk(0,.sharp,transfer:max+1)]) }
    try o.replaceDemand([a,b])
    let r = try o.issueLoads()
    r.forEach { checked(o.decoded($0,fitsPreflight:true)) }
    checked(o.issueUploads(frame:0,headroom:.ample) == [r[0]])
    checked(o.issueUploads(frame:0,headroom:.ample).isEmpty)
    checked(o.issueUploads(frame:1,headroom:.ample) == [r[1]])
    // Both are in flight; early release and same frame duplicate completion must not pass.
    checked(!o.released(r[0]) && o.usage.uploading == 2 && o.residentSnapshot.isEmpty)
    checked(o.uploaded(r[1],success:true) && !o.uploaded(r[1],success:true))
    checked(o.publication(requiring:[a.asset.id]) == .preparing(missing:[a.asset.id]))
    checked(o.uploaded(r[0],success:true) && o.publication(requiring:[a.asset.id,b.asset.id]) == .ready(r))
}

private struct Receipt { let t: NGStreamTicket; let frame: Int }
private func stress(_ q: NGSceneQuality) throws {
    let owner = NGStreamOwner(ownerID:99, quality:q), limits = q.limits
    var planner = NGStreamPlanner(), loads:[Receipt] = [], uploads:[Receipt] = [], releases:[Receipt] = []
    var maxCPU = 0, maxGPU = 0, maxSlots = 0, maxTransfers = 0, maxTransferBytes = 0, stale = 0, consumed = 0
    var seen = Set<NGChunkID>(), seenResident = Set<NGChunkID>(), submitted = 0
    var plan: [NGChunkDescriptor] = []
    // 48k frames; two reversals/two jumps each 1,000 plus focus cycles.
    let frames = 48000
    for f in 0..<frames+25 {
        let travel = f % 1000, focus = f < frames && f % 223 < 215
        if !focus { planner.clear(); plan = [] }
        else {
            let direction = (travel / 250).isMultiple(of:2) ? 1 : -1
            let pos = (f / 10 + (travel >= 500 ? 113 : 0)) % 324
            let phaseM = Double((f % 10)*4)
            let window = (-2...8).map { offset -> NGRouteSample in
                let id = (324 + pos + direction * offset) % 324
                return sample(id, offset == 0 ? 0 : Double(offset * 48) - phaseM)
            }
            let p = planner.plan(window, speedMps:Double(12+(f/100)%58))!
            plan = p.map { item in
                let n = Int(item.id.district); seen.insert(item.id)
                let cost = item.detail == .near ? 1 : 0
                return chunk(n,q,item.detail,cpu:480000+cost*320000+(n%13)*8000,
                             device:790000+cost*490000+(n%15)*9000,transfer:183000+cost*120000)
            }
        }
        if !owner.closed { try owner.replaceDemand(plan) }
        if f == frames { owner.retire() }
        for r in loads where r.frame == f { if !owner.decoded(r.t,fitsPreflight:true) { stale += 1 } }
        loads.removeAll { $0.frame == f }
        for r in uploads where r.frame == f { if !owner.uploaded(r.t,success:true) { stale += 1 } }
        uploads.removeAll { $0.frame == f }
        // Fences may be slow. Never erase their memory when the plan flips.
        for r in releases where r.frame == f { checked(owner.released(r.t)) }
        releases.removeAll { $0.frame == f }
        for t in owner.awaitingRelease where !releases.contains(where:{$0.t == t}) {
            releases.append(.init(t:t,frame:f+3))
        }
        if !owner.closed {
            let tickets = try owner.issueLoads()
            loads += tickets.map { .init(t:$0,frame:f+2+Int($0.serial%5)) }
        }
        let pressure: NGFrameHeadroom = (f % 240 < 60) ? .tight : (f % 240 < 100) ? .unknown : .ample
        let tx = owner.issueUploads(frame:UInt64(f),headroom:pressure), byteCount = tx.reduce(0) { count, t in
            count + plan.first(where: {$0.asset == t.asset})!.transferBytes
        }
        uploads += tx.map { .init(t:$0,frame:f+1+Int($0.serial%4)) }
        submitted += tx.count
        checked(tx.count <= limits.commands && byteCount <= limits.uploadBytes)
        checked(owner.issueUploads(frame:UInt64(f)).isEmpty)
        let resident = owner.residentSnapshot
        for t in resident {
            checked(plan.contains(where: {$0.asset == t.asset}) && t.asset.quality == q)
            seenResident.insert(t.asset.id)
        }
        consumed += resident.count
        let u = owner.usage
        checked(u.slots <= limits.slots && u.cpuBytes <= limits.cpuBytes && u.gpuBytes <= limits.gpuBytes && u.uploading <= limits.commands)
        maxCPU = max(maxCPU,u.cpuBytes); maxGPU = max(maxGPU,u.gpuBytes); maxSlots = max(maxSlots,u.slots)
        maxTransfers = max(maxTransfers,u.uploading); maxTransferBytes = max(maxTransferBytes,byteCount)
    }
    checked(owner.usage.slots == 0 && loads.isEmpty && uploads.isEmpty && releases.isEmpty)
    checked(seen.count == 324 && seenResident.count == 324 && stale > 0 && consumed > 10000)
    print("quality=\(q) frames=\(frames) reached=\(seenResident.count) issuedUploads=\(submitted) staleCompletions=\(stale) peakSlots=\(maxSlots) peakCPUReserved=\(maxCPU) peakGPUReserved=\(maxGPU) peakInFlight=\(maxTransfers) peakUploadBytesPerFrame=\(maxTransferBytes) finalSlots=0")
}
plannerCases()
try lifecycleCases()
try fixedQualityUnderPressure()
try headroomCases()
try quotaEdges()
for quality in NGSceneQuality.allCases { try stress(quality) }
