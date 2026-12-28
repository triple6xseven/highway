import Foundation
#if canImport(CoreGraphics)
import CoreGraphics
#endif

// Host tests use the actual reducer exactly once behind an intentionally
// small fake epoch owner. This is a dispatch/geometry fixture, not a second
// physics or live-frame implementation and not synthetic UIKit touch input.
@main
enum ArrowSurfaceChecks {
    struct Failure: Error, CustomStringConvertible { let description: String }
    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(description:why) }
    }
    static let p = NativeInputPoint(x:100,y:100)
    static let swipe = NativeInputPoint(x:100,y:142)
    static let neutral = NativeArrowCommand.neutral
    static let throttle = NativeArrowCommand(steer:0,throttle:1,brake:0,handbrake:0,nitro:false)

    final class Owner {
        private(set) var reducer=LandscapeArrowInput()
        private(set) var lease: Int?
        private var generation=0
        private(set) var primary: [Int] = []
        private(set) var allEnded: [(Int,NativeTouchTerminal)] = []
        private(set) var interrupts: [NativeArrowSurfaceInterruption] = []
        private(set) var invalidLeases=0
        func fresh() { generation += 1; lease=generation; reducer.beginRide() }
        func resume() { generation += 1; if reducer.resume() { lease=generation } }
        func sample() -> NativeArrowCommand { reducer.sample() }
        func check(_ got: Int) -> Bool {
            guard lease == got else { invalidLeases += 1; return false }
            return true
        }
        var handlers: NativeArrowSurfaceHandlers<Int> {
            NativeArrowSurfaceHandlers(currentLease:{ self.lease },newPrimary:{ epoch in
                guard self.check(epoch) else { return }
                self.primary.append(epoch); self.reducer.newPrimarySequence()
            },begin:{ control,point,epoch in
                guard self.check(epoch) else { return nil }
                return self.reducer.begin(control,at:point)
            },move:{ receipt,point,over,epoch in
                guard self.check(epoch) else { return }
                self.reducer.move(receipt,to:point,over:over)
            },end:{ receipt,kind,point,epoch in
                guard self.check(epoch) else { return }
                self.reducer.end(receipt,terminal:kind,at:point)
            },allEnded:{ kind,epoch in
                guard self.check(epoch) else { return }
                self.allEnded.append((epoch,kind)); self.reducer.allTouchesEnded(terminal:kind)
            },layoutChanged:{ invalidated,epoch in
                guard self.check(epoch) else { return }
                self.reducer.layoutChanged(coordinatesInvalidated:invalidated)
            },interrupted:{ reason in
                self.interrupts.append(reason); self.lease=nil
                if reason == .backgrounded { self.reducer.backgrounded() }
                else { self.reducer.focusLost() }
            })
        }
    }

    static func main() throws {
        try multiTouch()
        try tapCancelAndUnknown()
        try lockAndLifecycle()
        try staleGenerations()
        try physicalCensus()
        try capacity()
        let count = try geometry()
        let dockCount = try sourceDockChecks()
        print("Native arrow surface dispatch: 6 scenario groups; \(count) measured-shape/safe-area layout checks; \(dockCount) source dock parity cases; one actual reducer")
    }

    static func multiTouch() throws {
        let o=Owner(); var d=NativeArrowTouchDispatch<Int,Int>(handlers:o.handlers)
        try require(d.begin(1,control:.gas,point:p),"inactive physical census")
        try require(o.sample() == neutral,"inactive permits drive")
        d.end(1,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        o.fresh()
        try require(d.begin(2,control:nil,point:p),"unrelated HUD not observed")
        d.move(2,point:p,over:.gas)
        try require(o.sample() == neutral && o.primary.count == 1,"HUD move creates gas / missed primary")
        try require(d.begin(3,control:.left,point:p) && d.begin(4,control:.gas,point:p),"simultaneous secondary contacts missing")
        try require(!d.begin(4,control:.brake,point:p),"duplicate identity accepted")
        try require(o.sample() == NativeArrowCommand(steer:-1,throttle:1,brake:0,handbrake:0,nitro:false),"unrelated HUD released secondary owners")
        d.end(3,terminal:.cancelled,point:nil)
        try require(o.sample() == throttle && o.allEnded.count == 0,"cancelled one released all")
        d.move(4,point:NativeInputPoint(x:100,y:70),over:nil)
        try require(o.sample().throttle == 0.5,"logical-point pressure")
        d.move(4,point:NativeInputPoint(x:200,y:80),over:.brake)
        try require(o.sample() == NativeArrowCommand(steer:0,throttle:0,brake:1,handbrake:0,nitro:false),"pedal transfer no source receipt")
        d.end(4,terminal:.ended,point:NativeInputPoint(x:400,y:310))
        try require(o.sample() == neutral && o.allEnded.isEmpty && d.trackedCount == 1,"outside release or HUD ownership")
        d.end(2,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        try require(o.allEnded.count == 1 && d.trackedCount == 0,"physical final callback not respected")
        d.end(4,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        try require(o.allEnded.count == 1 && o.sample() == neutral,"duplicate final callback")
    }

    static func tapCancelAndUnknown() throws {
        let o=Owner(); o.fresh(); var d=NativeArrowTouchDispatch<Int,Int>(handlers:o.handlers)
        d.begin(1,control:.gas,point:p); d.end(1,terminal:.ended,point:p)
        d.finishPhysicalSequence(terminal:.ended)
        try require(o.sample() == throttle && o.sample() == neutral,"buffered real tap")
        d.begin(2,control:.gas,point:p); d.end(2,terminal:.cancelled,point:nil)
        d.finishPhysicalSequence(terminal:.cancelled)
        try require(o.sample() == neutral,"cancel synthesized tap")
        d.begin(3,control:.left,point:p)
        d.finishPhysicalSequence(terminal:.ended) // OS all-up but missing per-ID terminal
        try require(o.allEnded.last?.1 == .lostCapture && o.sample() == neutral,"unknown terminal fabricated tap")
        d.begin(4,control:.right,point:p); d.begin(5,control:.nitro,point:p); d.begin(6,control:.brake,point:p)
        try require(o.sample() == NativeArrowCommand(steer:1,throttle:0,brake:1,handbrake:0,nitro:false),"brake+nitro arbitration")
        d.end(6,terminal:.ended,point:p)
        try require(o.sample() == NativeArrowCommand(steer:1,throttle:1,brake:0,handbrake:0,nitro:true),"nitro hold after independent brake")
        d.end(4,terminal:.ended,point:p); d.end(5,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        try require(o.sample() == neutral,"held release synthesized an extra sample")
    }

    static func lockAndLifecycle() throws {
        let o=Owner(); o.fresh(); var d=NativeArrowTouchDispatch<Int,Int>(handlers:o.handlers)
        d.begin(1,control:.gasLock,point:p); d.move(1,point:swipe,over:.gas)
        try require(!o.reducer.gasLocked && o.reducer.gasLockArming && o.sample() == neutral,"swipe before actual terminal drives")
        d.end(1,terminal:.ended,point:swipe); d.finishPhysicalSequence(terminal:.ended)
        try require(o.reducer.gasLocked && o.sample() == throttle,"real source threshold not latched")
        d.interrupt(.focusLost)
        try require(o.reducer.gasLocked && o.sample() == neutral && o.lease == nil,"latch drives while focus lost")
        d.begin(2,control:.gas,point:p); d.end(2,terminal:.ended,point:p)
        d.finishPhysicalSequence(terminal:.ended)
        try require(o.sample() == neutral,"foreground touch auto-resumed")
        o.resume()
        try require(o.sample() == throttle,"explicit same-ride resume changed deliberate lock")
        d.begin(3,control:.gasLock,point:p); d.end(3,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        try require(!o.reducer.gasLocked && o.sample() == neutral,"tap off transformed to latch")
        d.begin(4,control:.gasLock,point:p); d.move(4,point:swipe,over:nil)
        d.interrupt(.backgrounded); d.end(4,terminal:.ended,point:swipe); d.finishPhysicalSequence(terminal:.ended)
        o.resume()
        try require(!o.reducer.gasLocked && o.sample() == neutral,"late swipe crossed background")
        d.begin(5,control:.gasLock,point:p); d.end(5,terminal:.ended,point:swipe); d.finishPhysicalSequence(terminal:.ended)
        d.begin(6,control:.handbrake,point:p)
        try require(o.sample().handbrake == 1 && !o.reducer.gasLocked && o.sample().throttle == 0,"handbrake refused lock release")
        d.end(6,terminal:.cancelled,point:nil); d.finishPhysicalSequence(terminal:.cancelled)
        d.begin(7,control:.gasLock,point:p); d.layoutChanged(coordinatesInvalidated:true)
        d.end(7,terminal:.ended,point:swipe); d.finishPhysicalSequence(terminal:.ended)
        try require(!o.reducer.gasLocked && !o.reducer.gasLockArming && o.sample() == neutral,"old geometry latched lock")
    }

    static func staleGenerations() throws {
        let o=Owner(); o.fresh(); var d=NativeArrowTouchDispatch<Int,Int>(handlers:o.handlers)
        d.begin(1,control:.gasLock,point:p)
        d.begin(2,control:.left,point:p)
        o.fresh() // owner replaces the ride while old fingers remain
        d.begin(3,control:.right,point:p)
        d.move(2,point:swipe,over:.gas); d.end(1,terminal:.ended,point:swipe); d.end(2,terminal:.ended,point:swipe)
        try require(o.invalidLeases == 3 && !o.reducer.gasLocked && o.sample().steer == 1,"late events rebound onto fresh lease")
        d.end(3,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        try require(o.allEnded.count == 1 && o.allEnded[0].0 == o.lease && o.sample() == neutral,"all-ended bound to wrong generation")
        d.begin(4,control:.gas,point:p); o.fresh()
        d.end(4,terminal:.cancelled,point:nil); d.finishPhysicalSequence(terminal:.cancelled)
        try require(o.invalidLeases == 5 && o.allEnded.count == 1,"old-only fallback fetched new lease")
    }

    static func physicalCensus() throws {
        let o=Owner(); o.fresh(); var d=NativeArrowTouchDispatch<Int,Int>(handlers:o.handlers)
        d.begin(1,control:.left,point:p)
        d.abandonPreviousSequence(ifDisjointWith:[1])
        try require(!d.begin(1,control:.gas,point:p) && o.sample().steer == -1,"duplicate new-primary revoked held owner")
        d.abandonPreviousSequence(ifDisjointWith:[2])
        d.begin(2,control:nil,point:p) // OS proves new sole touch on non-driving HUD
        d.end(1,terminal:.ended,point:p)
        try require(o.sample() == neutral && o.primary.count == 2,"missing terminal leaked control into new primary")
        d.end(2,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        d.begin(3,control:.gas,point:p); d.layoutChanged(coordinatesInvalidated:false)
        try require(o.sample() == throttle,"noninvalidating toolbar geometry revoked gas")
        d.layoutChanged(coordinatesInvalidated:true)
        d.move(3,point:p,over:.brake)
        try require(o.sample() == neutral && d.trackedCount == 1,"rotation permits old coordinates")
        d.begin(4,control:.brake,point:p)
        d.end(3,terminal:.ended,point:p)
        try require(o.sample().brake == 1,"old terminal released new secondary contact")
        d.end(4,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        d.begin(5,control:.gas,point:p)
        try require(d.observerReset() && o.interrupts.last == .captureLost && o.sample() == neutral,"unexpected observer reset failed closed")
        try require(!d.observerReset(),"second observer reset signaled duplicate")
        o.resume()
        try require(o.sample() == neutral,"observer reset stale gas")
    }

    static func capacity() throws {
        let o=Owner(); o.fresh(); var d=NativeArrowTouchDispatch<Int,Int>(handlers:o.handlers)
        for id in 0..<NativeArrowTouchDispatch<Int,Int>.identityLimit {
            try require(d.begin(id,control:id<8 ? .gas:nil,point:p),"early dispatch capacity")
        }
        try require(d.trackedCount == 16 && o.reducer.liveCount == 8 && o.sample() == throttle,"independent dispatch and driving bounds")
        try require(!d.begin(16,control:.gas,point:p) && d.overflowed && d.trackedCount == 0 && o.sample() == neutral,"overflow not fail closed")
        try require(!d.begin(17,control:.brake,point:p) && o.interrupts == [.captureLost],"overflow accepted or signaled twice")
        d.end(0,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
        try require(o.allEnded.isEmpty,"overflow asserted false all-up")
        try require(!d.observerReset() && !d.overflowed,"overflow reset not clean")
        o.resume()
        try require(o.sample() == neutral && d.begin(18,control:.right,point:p) && o.sample().steer == 1,"fresh explicit resume after overflow")
        d.end(18,terminal:.ended,point:p); d.finishPhysicalSequence(terminal:.ended)
    }

    struct DockOracle: Decodable { let version: Int; let sourceRevision: String; let fixtures: [DockCase] }
    struct DockCase: Decodable {
        let id: String; let safe: DockBox; let card: DockBox?; let occupied: [DockBox]
        let width,height,reference: Double; let point: [Double]?
    }
    struct DockBox: Decodable {
        let left,top,width,height: Double
        var rect: CGRect { CGRect(x:CGFloat(left),y:CGFloat(top),width:CGFloat(width),height:CGFloat(height)) }
    }
    static func sourceDockChecks() throws -> Int {
        try require(CommandLine.arguments.count == 2,"usage: checks dock-oracle.json")
        let url=URL(fileURLWithPath:CommandLine.arguments[1])
        let len=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
        try require(len>0 && len<=32_768,"source dock oracle byte bound")
        let oracle=try JSONDecoder().decode(DockOracle.self,from:Data(contentsOf:url))
        try require(oracle.version == 1 && oracle.sourceRevision == LandscapeArrowData.sourceRevision && oracle.fixtures.count == 8,"source dock revision/coverage")
        for c in oracle.fixtures {
            let placement=NativeArrowSurfaceLayout.dockGasLock(width:CGFloat(c.width),height:CGFloat(c.height),safe:c.safe.rect,
                                occupied:c.occupied.map { $0.rect },heading:c.card?.rect,reference:CGFloat(c.reference))
            if let expected=c.point {
                guard expected.count == 2,let placement else { throw Failure(description:"source dock missing \(c.id)") }
                try require(abs(Double(placement.minX)-expected[0])<1e-8 && abs(Double(placement.minY)-expected[1])<1e-8,"source dock mismatch \(c.id): \(placement)")
            } else { try require(placement == nil,"source dock false fit \(c.id)") }
        }
        return oracle.fixtures.count
    }

    static func geometry() throws -> Int {
        let screens: [(CGFloat,CGFloat,CGFloat,CGFloat,CGFloat)] = [
            // viewport width/height, left/right notch/safe margin, bottom
            (568,320,12,12,8), (667,375,12,12,8), (736,414,12,12,8),
            (812,375,56,56,29), (896,414,56,56,29), (844,390,59,12,29),
            (844,390,12,59,29), (932,430,71,71,29), (1024,768,12,12,29)
        ]
        var count=0
        for (w,h,l,r,b) in screens {
            let viewport=CGRect(x:0,y:0,width:w,height:h), safe=CGRect(x:l,y:8,width:w-l-r,height:h-8-b)
            for titleW in [CGFloat(142),CGFloat(214)] {
                // Shapes reflect the actual preview scene's heading, mode,
                // metrics and 74x44-minimum bottom actions, with additional
                // longer text. These are geometry witnesses, not captured
                // native HUD frames; the simulator still needs a real check.
                let heading=CGRect(x:safe.minX,y:safe.minY,width:titleW,height:46)
                let metrics=CGRect(x:safe.minX,y:safe.maxY-32,width:180,height:32)
                let badge=CGRect(x:safe.maxX-184,y:safe.minY,width:184,height:28)
                let actions=CGRect(x:safe.maxX-184,y:safe.maxY-44,width:184,height:44)
                let bars=[heading,badge,metrics,actions]
                guard let layout=NativeArrowSurfaceLayout.make(viewport:viewport,safe:safe,occupied:bars,heading:heading) else {
                    throw Failure(description:"layout missing \(w)x\(h) \(titleW)")
                }
                try require(layout == NativeArrowSurfaceLayout.make(viewport:viewport,safe:safe,occupied:Array(bars.reversed()),heading:heading),"obstacle order changed layout")
                let frames=NativeArrowControl.allCases.compactMap { layout.frames[$0] }
                try require(frames.count == 7,"not all controls")
                for (i,c) in NativeArrowControl.allCases.enumerated() {
                    let f=frames[i]
                    try require(f.width >= 44 && f.height >= 44 && safe.contains(f),"hit target/safe area \(w)x\(h) \(c)")
                    try require(!bars.contains(where:{ $0.intersects(f) }) && !frames.dropFirst(i+1).contains(where:{ $0.intersects(f) }),"HUD overlap \(w)x\(h) \(c)")
                    try require(layout.control(at:CGPoint(x:f.midX,y:f.midY)) == c,"control hit")
                }
                for rect in bars {
                    try require(layout.control(at:CGPoint(x:rect.midX,y:rect.midY)) == nil,"unrelated HUD steals")
                }
                try require(layout.control(at:CGPoint(x:safe.midX,y:safe.midY)) == nil,"road-center overlay steals")
                try require(frames[0].maxX < safe.midX && frames[1].maxX < safe.midX &&
                            frames[2].minX > safe.midX && frames[3].minX > safe.midX &&
                            frames[4].minX > safe.midX && frames[5].minX > safe.midX,"thumb lanes")
                count += 1
            }
        }
        let b=CGRect(x:0,y:0,width:896,height:414)
        guard let clear=NativeArrowSurfaceLayout.make(viewport:b,safe:b,occupied:[],heading:nil) else { throw Failure(description:"unobstructed wide") }
        let left=clear.frames[.left]!,right=clear.frames[.right]!
        try require(abs(left.midX-0.086*b.width)<1e-8 && abs(left.midY-0.875*b.height)<1e-8 &&
                    abs(right.midX-0.192*b.width)<1e-8 && abs(right.midY-0.875*b.height)<1e-8,"unobstructed source arrow anchors")
        let a=clear.frames[.gasLock]!
        try require(abs(a.minY-b.minY)<1e-8 && abs(a.midX-0.205*b.width)<1e-8,"source no-card gas dock reference")
        count += 1
        try require(NativeArrowSurfaceLayout.make(viewport:b,safe:b,occupied:[b],heading:nil) == nil,"covered landscape accepted")
        try require(NativeArrowSurfaceLayout.make(viewport:b,safe:CGRect(x:0,y:0,width:80,height:70),occupied:[],heading:nil) == nil,"tiny safe region accepted")
        try require(NativeArrowSurfaceLayout.make(viewport:CGRect(x:0,y:0,width:414,height:896),safe:CGRect(x:0,y:0,width:414,height:896),occupied:[],heading:nil) == nil,"portrait accepted")
        try require(NativeArrowSurfaceLayout.make(viewport:b,safe:b,occupied:[CGRect(x:CGFloat.nan,y:0,width:45,height:45)],heading:nil) == nil,"malformed obstacle accepted")
        try require(NativeArrowSurfaceLayout.make(viewport:b,safe:b,occupied:Array(repeating:CGRect(x:0,y:0,width:1,height:1),count:25),heading:nil) == nil,"unbounded obstacle input")
        try require(NativeArrowSurfaceLayout.make(viewport:b,safe:b,occupied:[CGRect(x:-1,y:0,width:10,height:10)],heading:nil) == nil,"outside obstacle accepted")
        try require(clear.control(at:CGPoint(x:CGFloat.nan,y:0)) == nil,"nonfinite hit test")
        return count+7
    }
}
