import Foundation
@main struct CityFirstFrameChecks {
    static func main(){
        var x=CityFirstPresentationGate();let id=UUID(),foreign=UUID()
        precondition(x.poll(at:10,uploadReady:false,gpuPending:true) == .wait)
        precondition(x.poll(at:17,uploadReady:false,gpuPending:true) == .wait)
        precondition(x.poll(at:18.01,uploadReady:false,gpuPending:true) == .uploadTimeout)
        x.reset()
        precondition(x.poll(at:2,uploadReady:true,gpuPending:false) == .draw)
        precondition(x.submitted(id))
        precondition(!x.submitted(foreign))
        precondition(x.poll(at:3,uploadReady:true,gpuPending:false) == .wait)
        precondition(!x.displayed(foreign,time:3) && !x.displayed(id,time:0) && !x.displayed(id,time:.nan))
        precondition(x.poll(at:7.01,uploadReady:true,gpuPending:false) == .displayTimeout)
        precondition(!x.displayed(id,time:7.1))
        x.reset();precondition(x.poll(at:7.2,uploadReady:true,gpuPending:false) == .draw)
        precondition(x.submitted(id) && x.displayed(id,time:7.3))
        precondition(x.poll(at:7.4,uploadReady:true,gpuPending:false) == .drive)
        x.reset();precondition(!x.displayed(id,time:8))
        precondition(x.poll(at:8,uploadReady:true,gpuPending:true) == .wait)
        precondition(x.poll(at:8.1,uploadReady:true,gpuPending:false) == .draw)
        precondition(x.poll(at:8.05,uploadReady:true,gpuPending:false) == .invalidClock)
        let cap=8.0/120.0
        precondition(CityForegroundInterval.classify(previous:nil,current:10,cap:cap) == .step(seconds:0,dropped:0))
        guard case .step(let dt,let dropped)=CityForegroundInterval.classify(previous:0,current:0.5,cap:cap) else{fatalError()}
        precondition(dt==cap && dropped==0.5-cap)
        precondition(CityForegroundInterval.classify(previous:0,current:1.0/60,cap:cap) == .step(seconds:1.0/60,dropped:0))
        for bad in [Double.nan,.infinity,-1]{precondition(CityForegroundInterval.classify(previous:0,current:bad,cap:cap) == .invalid)}
        precondition(CityForegroundInterval.classify(previous:2,current:1,cap:cap) == .invalid)
        print("CITY_FIRST_PRESENTATION_GATE_PASS noInputBeforeMatchedDisplay=true oldReceiptRefused=true boundedLongFrame=true")
    }
}
