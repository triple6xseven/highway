import Foundation

@main @MainActor enum SharedPassHostChecks {
    enum Intentional:Error {case layer}
    @MainActor final class Harness {
        var events:[String]=[],current=true,fail:String?,invalidate:String?,negative:String?
        func event(_ label:String)throws->Int {
            events.append(label)
            if fail==label { throw Intentional.layer }
            if invalidate==label { current=false }
            return negative==label ? -1 : 1
        }
        func run()throws->CityX30SharedPassCounts {
            let id=UUID()
            func draw(_ s:String,_ e:UUID)throws->Int { precondition(e==id);return try event(s) }
            return try CityX30SharedPassTransaction.encode(current:{self.current},preflight:{_=try self.event("preflight")},
                open:{_=try self.event("open");return id},close:{e in precondition(e==id);self.events.append("close")},
                terrain:{try draw("terrain",$0)},movingTraffic:{try draw("traffic",$0)},
                streetOpaque:{try draw("opaque",$0)},streetGlow:{try draw("glow",$0)})
        }
    }
    static func main()throws {
        let order=["preflight","open","terrain","traffic","opaque","glow","close"]
        let good=Harness();let counts=try good.run();precondition(good.events==order && counts == .init(terrain:1,movingTraffic:1,streetOpaque:1,streetGlow:1),"real ordering")
        var rejected=0
        for label in order.dropLast() {
            let h=Harness();h.fail=label
            do { _ = try h.run();fatalError("layer error accepted: \(label)") } catch Intentional.layer {}
            let expected=Array(order.prefix(through:order.firstIndex(of:label)!)) + ((label=="preflight" || label=="open") ? []:["close"])
            precondition(h.events==expected,"failure did not stop subsequent layers: \(label) \(h.events)");rejected+=1
        }
        for label in order.dropLast() {
            let h=Harness();h.invalidate=label
            do { _ = try h.run();fatalError("stale accepted: \(label)") } catch CityX30SharedPassFailure.stale {}
            let expected=Array(order.prefix(through:order.firstIndex(of:label)!)) + (label=="preflight" ? []:["close"])
            precondition(h.events==expected,"stale did not stop: \(label) \(h.events)");rejected+=1
        }
        for label in order[2...5] {
            let h=Harness();h.negative=label
            do { _ = try h.run();fatalError("negative count accepted: \(label)") } catch CityX30SharedPassFailure.invalidCount {}
            precondition(h.events==Array(order.prefix(through:order.firstIndex(of:label)!))+["close"]);rejected+=1
        }
        let stale=Harness();stale.current=false
        do { _ = try stale.run();fatalError("initial stale accepted") } catch CityX30SharedPassFailure.stale {}
        precondition(stale.events.isEmpty,"initial stale did side effects");rejected+=1
        print("X30_SHARED_PASS_HOST_OK ordered four layers, 1 open/close, \(rejected) exact failures; no GPU or submit")
    }
}
