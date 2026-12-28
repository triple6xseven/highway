import Foundation

@main struct DiagnosticStoreTests {
    static func main() throws {
        // Original red: independent smoke evaluating flag and production
        // pending-request slot both admit during startup. The shared lane
        // enforces exactly one physical evaluateJavaScript across both.
        var lane = HighwayDiagnosticEvaluationLane()
        let first = lane.admit(.smoke)!
        precondition(lane.admit(.production) == nil && lane.admit(.smoke) == nil)
        precondition(lane.finish(first) && !lane.finish(first))
        let old = lane.admit(.production)!
        lane.terminatedProcess()
        let successor = lane.admit(.smoke)!
        precondition(!lane.finish(old) && lane.current == successor)
        precondition(lane.admit(.production) == nil && lane.finish(successor))
        for i in 0..<10_000 {
            let token = lane.admit(i % 2 == 0 ? .smoke : .production)!
            precondition(lane.admit(.production) == nil && lane.finish(token))
        }
        // A genuine external document is never treated as initial blank.
        precondition(HighwayWrapperOrigin.classify(nil) == .missing)
        precondition(HighwayWrapperOrigin.classify(URL(string:"about:blank")) == .blank)
        for url in ["https://localhost/","capacitor://localhost.evil/","capacitor://user@localhost/","capacitor://localhost:0/","capacitor://localhost:42/","about:blank#redirected","file:///private/secret"] {
            precondition(HighwayWrapperOrigin.classify(URL(string:url)) == .foreign)
        }
        precondition(HighwayWrapperOrigin.classify(URL(string:"capacitor://localhost/index.html")) == .local)
        var navigation = HighwayWrapperNavigationWitness()
        precondition(navigation.admission(for:.missing) == .pending && navigation.admission(for:.blank) == .pending)
        precondition(navigation.admission(for:.foreign) == .wrongOrigin)
        navigation.observe(.navigationPolicy,origin:.local)
        navigation.observe(.navigationFinish,origin:.blank) // initial about:blank can finish late
        precondition(navigation.admission(for:.blank) == .pending)
        navigation.observe(.navigationStart,origin:.missing)
        precondition(navigation.admission(for:.local) == .pending)
        navigation.observe(.navigationFinish,origin:.local)
        precondition(navigation.admission(for:.local) == .evaluate)
        precondition(navigation.admission(for:.blank) == .wrongOrigin && navigation.admission(for:.missing) == .wrongOrigin)
        navigation.observe(.webProcessTerminated,origin:.local)
        precondition(navigation.admission(for:.blank) == .pending)
        navigation.observe(.navigationFinish,origin:.blank)
        precondition(navigation.admission(for:.blank) == .pending)
        navigation.observe(.navigationPolicy,origin:.local);navigation.observe(.navigationStart,origin:.blank);navigation.observe(.navigationFinish,origin:.local)
        precondition(navigation.admission(for:.local) == .evaluate)
        navigation.observe(.navigationStart,origin:.local);navigation.observe(.navigationFinish,origin:.blank)
        precondition(navigation.admission(for:.blank) == .wrongOrigin)
        var failed = HighwayWrapperNavigationWitness()
        failed.observe(.navigationStart,origin:.missing);failed.observe(.provisionalFailed,origin:.missing,error:(.webKit,2))
        precondition(failed.admission(for:.missing) == .navigationFailed)
        let navReceipt = failed.receipt(origin:.missing,loading:false)
        precondition(navReceipt["errorCategory"] as? String == "webKit" && navReceipt["errorCode"] as? Int == 2)
        let revision = HighwayDiagnosticRevision(game: String(repeating:"a",count:40),wrapper:String(repeating:"b",count:40))
        precondition(revision.valid)
        precondition(!HighwayDiagnosticRevision.valid("private-token"))
        let bad: [String:Any] = ["status":"ready","phase":"peer-secret","fps100":5000,"frameP95":1500,
            "lost":1,"draws":true,"width": Double.infinity,"height":16385,"triangles":3.25,"peer":"secret"]
        let projected = HighwayDiagnosticWebSample(bad)!
        precondition(projected.phase == .other && projected.fps100 == nil && projected.frameP95 == nil && projected.lost == nil)
        precondition(projected.draws == nil && projected.width == nil && projected.height == nil && projected.triangles == nil && projected.valid)
        let drive = HighwayDiagnosticWebSample(["status":"ready","phase":"drive","timings":180,"lost":false,
            "fps100":5500,"callbacks100":6000,"frameP50":1666,"frameP95":3333,"frameMax":75000,"simP95":500,
            "submitP95":300,"gpuP95":400,"draws":71,"triangles":200000,"width":1792,"height":828,"loadLevel":1,
            "targetFPS":60,"reportCost":20])!
        precondition(drive.valid && drive.fps100 == 5500 && drive.frameMax == 75000)
        precondition(HighwayDiagnosticWebSample(["status":"ready","phase":"pause","timings":180,"frameP95":123])!.frameP95 == nil)
        precondition(HighwayDiagnosticWebSample(["status":"some private error"]) == nil)
        precondition(HighwayDiagnosticEvent(ms:0,kind:.navigationFailed,value:-999,error:.cancelled).valid)
        precondition(!HighwayDiagnosticEvent(ms:0,kind:.navigationFailed,value:12,error:.other).valid)
        var j = HighwayDiagnosticJournal(revision:revision,previous:nil)
        for i in 0..<1024 { j.current.append(.init(ms:i,kind:.webSample,web:drive)) }
        precondition(j.current.events.count==256 && j.current.dropped==768 && j.current.events.first!.ms==768)
        precondition(j.valid)
        let saved = j.encoded()!
        precondition(saved.count < HighwayDiagnosticJournal.byteLimit)
        var restarted = HighwayDiagnosticJournal(revision:revision,previous:saved)
        precondition(restarted.current.events.isEmpty && restarted.previous?.events.count==256)
        precondition(HighwayDiagnosticJournal(revision:revision,previous:Data(repeating:1,count:262145)).previous==nil)
        precondition(HighwayDiagnosticJournal(revision:revision,previous:Data("{broken".utf8)).previous==nil)
        // Bounded full history with both prior and current process retained.
        for i in 0..<1024 { restarted.current.append(.init(ms:i,kind:.webSample,web:drive)) }
        let both = restarted.encoded()!
        precondition(both.count <= 256 * 1024 && restarted.valid)
        let text = String(decoding:both,as:UTF8.self)
        precondition(!text.contains("peer-secret") && !text.contains("private-token"))
        let menu = HighwayDiagnosticWebSample(["status":"ready","phase":"menu","draws":19,"lost":false,
            "timings":180,"fps100":99999])!
        restarted.current.events.removeAll()
        restarted.current.dropped=0
        for (i,kind) in [HighwayDiagnosticEventKind.launch,.navigationPolicy,.navigationStart,.active,.navigationFinish].enumerated() {
            restarted.current.append(.init(ms:i,kind:kind))
        }
        restarted.current.append(.init(ms:5,kind:.thermal,value:0))
        restarted.current.append(.init(ms:6,kind:.webSample,web:menu))
        try restarted.encoded()!.write(to:URL(fileURLWithPath:CommandLine.arguments[1]))
        print("Swift store tests passed: 1,024 samples × two processes; \(both.count) bytes max fixture; prior/run separation and privacy controls.")
    }
}
