import Foundation
@main enum BeforeGateChecks {
 static func main(){var up=CityFirstPresentationGate(),display=CityFirstPresentationGate(),clock=CityFirstPresentationGate()
  precondition(up.poll(at:0,uploadReady:false,gpuPending:false) == .wait)
  precondition(up.poll(at:8,uploadReady:false,gpuPending:false) == .wait)
  precondition(up.poll(at:8.001,uploadReady:false,gpuPending:false) == .uploadTimeout)
  precondition(display.poll(at:0,uploadReady:true,gpuPending:false) == .draw)
  precondition(display.poll(at:5,uploadReady:true,gpuPending:false) == .draw)
  precondition(display.poll(at:5.001,uploadReady:true,gpuPending:false) == .displayTimeout)
  precondition(clock.poll(at:1,uploadReady:true,gpuPending:false) == .draw)
  precondition(clock.poll(at:0.9,uploadReady:true,gpuPending:false) == .invalidClock)
  print("CITY_BASE_GATE_DISTINCT_TERMINALS_PASS uploadTimeout=8.001 displayTimeout=5.001 invalidClock=backward")
 }
}
