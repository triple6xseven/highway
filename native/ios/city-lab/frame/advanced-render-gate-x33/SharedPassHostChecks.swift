import Foundation

/// Independent observer of the ACTUAL X33 transaction closure seam.
/// These are host callback identities, not simulated Metal, GPU status,
/// production frame acceptance, or a terminal/presentation receipt.
@main @MainActor enum X33SharedPassHostChecks {
    struct Fault:Error,CustomStringConvertible {let description:String;init(_ d:String){description=d}}
    enum Deliberate:Error {case layer}
    final class Handle {}
    @MainActor final class Harness {
        let handle=Handle()
        let order:CityX33TransparentOrder
        var events=[String](),checks=0,current=true,fail:String?,cut:String?,bad:(String,Int)?,cutAtCheck:Int?
        var counts=["playerOpaque":5,"streetOpaque":15,"movingTraffic":2,"terrain":3,"sky":1,"streetGlow":1,"playerOptics":1]
        init(_ order:CityX33TransparentOrder){self.order=order}
        func action(_ label:String)throws {
            events.append(label)
            if cut==label{current=false}
            if fail==label{throw Deliberate.layer}
        }
        func draw(_ label:String,_ encoder:Handle)throws->Int {
            if encoder !== handle{throw Fault("foreign encoder identity")}
            try action(label)
            return bad?.0==label ? bad!.1 : counts[label]!
        }
        func run()throws->CityX33SharedPassCounts {
            try CityX33SharedPassTransaction.encode(current:{
                self.checks+=1
                if self.checks==self.cutAtCheck {self.current=false}
                return self.current
            },preflight:{try self.action("preflight")},transparentOrder:order,open:{
                try self.action("open");return self.handle
            },close:{e in
                // Close cannot throw; any mismatch is recorded and will
                // fail the independently expected complete event sequence.
                self.events.append(e===self.handle ? "close":"foreignClose")
                if self.cut=="close"{self.current=false}
            },terrain:{try self.draw("terrain",$0)},movingTraffic:{try self.draw("movingTraffic",$0)},
            streetOpaque:{try self.draw("streetOpaque",$0)},playerOpaque:{try self.draw("playerOpaque",$0)},
            sky:{try self.draw("sky",$0)},streetGlow:{try self.draw("streetGlow",$0)},
            playerOptics:{try self.draw("playerOptics",$0)})
        }
    }
    static func main(){do{try test()}catch{print("X33_PASS_FAIL \(error)");exit(1)}}
    static func test()throws {
        func require(_ yes:Bool,_ what:String)throws {if !yes{throw Fault(what)}}
        var rejected=0,guards=0
        for transparent in [CityX33TransparentOrder.glowThenOptics,.opticsThenGlow] {
            // Exact scoped original order from source (not X30's historical
            // terrain-first reduced lane). Sky preserves opaque depth and
            // executes before both original sorted transparent objects.
            let alpha=transparent == .glowThenOptics ? ["streetGlow","playerOptics"]:["playerOptics","streetGlow"]
            let layers=["playerOpaque","streetOpaque","movingTraffic","terrain","sky"]+alpha
            let expected=["preflight","open"]+layers+["close"]
            let normal=Harness(transparent)
            let counts=try normal.run()
            try require(normal.events==expected,"exact original opaque and transparent order")
            try require(counts == .init(terrain:3,movingTraffic:2,streetOpaque:15,playerOpaque:5,sky:1,streetGlow:1,playerOptics:1),
                "exact named layer count mapping")
            try require(normal.events.filter{$0=="open"}.count==1&&normal.events.filter{$0=="close"}.count==1,"one encoder and close")
            let empty=Harness(transparent)
            for x in ["streetOpaque","movingTraffic","terrain","streetGlow"] {empty.counts[x]=0}
            let sparse=try empty.run()
            try require(sparse == .init(terrain:0,movingTraffic:0,streetOpaque:0,playerOpaque:5,sky:1,streetGlow:0,playerOptics:1)
                && empty.events==expected,"valid sparse still visits all fixed layers")
            // Rejection stops every later layer; only the one opened
            // encoder receives its matching close on a throw.
            for label in expected.dropLast() {
                let h=Harness(transparent);h.fail=label
                do{_=try h.run();throw Fault("throw accepted at "+label)}
                catch Deliberate.layer {}
                let suffix=(label=="preflight"||label=="open") ? []:["close"]
                try require(h.events==Array(expected.prefix(through:expected.firstIndex(of:label)!))+suffix,
                    "thrown layer closed wrong prefix "+label+" \(h.events)")
                rejected+=1
            }
            for label in expected.dropLast() {
                let h=Harness(transparent);h.cut=label
                do{_=try h.run();throw Fault("stale accepted at "+label)}
                catch CityX33SharedPassFailure.stale {}
                let suffix=label=="preflight" ? []:["close"]
                try require(h.events==Array(expected.prefix(through:expected.firstIndex(of:label)!))+suffix,
                    "stale layer closed wrong prefix "+label+" \(h.events)")
                rejected+=1
            }
            // Independent cuts at every currentness check, not just within
            // layer closures, including before allocation and after the
            // final transparent draw.
            for i in 1...normal.checks {
                let h=Harness(transparent);h.cutAtCheck=i
                do{_=try h.run();throw Fault("currentness check bypassed at \(i)")}
                catch CityX33SharedPassFailure.stale {}
                let opened=h.events.contains("open"), closed=h.events.filter{$0=="close"}.count
                let prefix=h.events.filter{$0 != "close"}
                try require(prefix==Array(expected.prefix(prefix.count)) &&
                    closed==(opened ? 1:0) && h.events.filter{$0=="open"}.count<2,
                    "currentness cut encoder lifetime \(i): \(h.events)")
                guards+=1
            }
            // A real fixed-player/sky/optics lane cannot report success
            // when an owner encoded zero, a partial batch or an extra draw.
            let invalid:[(String,Int)]=[("terrain",-1),("movingTraffic",-1),("streetOpaque",-1),("streetGlow",-1),
                ("playerOpaque",-1),("playerOpaque",0),("playerOpaque",4),("playerOpaque",6),
                ("sky",-1),("sky",0),("sky",2),("playerOptics",-1),("playerOptics",0),("playerOptics",2)]
            for (layer,count) in invalid {
                let h=Harness(transparent);h.bad=(layer,count)
                do{_=try h.run();throw Fault("invalid count accepted "+layer+" \(count)")}
                catch CityX33SharedPassFailure.invalidCount {}
                try require(h.events==Array(expected.prefix(through:expected.firstIndex(of:layer)!))+["close"],
                    "invalid count did not stop subsequent layers "+layer)
                rejected+=1
            }
            // A close callback is the final ownership barrier. The real
            // Stage resource wrapper also must recheck current() AFTER
            // this transaction returns, before any future commit. The host
            // seam cannot infer actual Metal completion or presentability.
            let closeCut=Harness(transparent);closeCut.cut="close"
            _=try closeCut.run()
            try require(closeCut.events==expected && !closeCut.current,"post-close source cut visible to outer owner")
        }
        print("X33_SHARED_PASS_HOST_PASS two original alpha orders, exact fixed layer counts, \(rejected) throws/cuts/count denials, \(guards) independent currentness checks; one host encoder identity per attempt; no GPU or submit")
    }
}
