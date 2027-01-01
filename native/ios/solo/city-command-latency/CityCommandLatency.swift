import Foundation

/// Local observation only; never releases a command or grants a frame.
struct CityCommandLatency {
    enum Status { case queued, scheduled, terminal, unavailable }
    private var queued=0, scheduled=0, terminal=0, unavailable=0
    private var invalid=0
    private var saturated=false
    private var delivery=CityDrawableWaitSamples(), gpuToHandler=CityDrawableWaitSamples(), commitToGPU=CityDrawableWaitSamples()
    private static let cap=2_000_000
    mutating func skipped(_ status:Status) {
        guard queued+scheduled+terminal+unavailable<Self.cap else{saturated=true;return}
        switch status {
        case .queued:queued+=1
        case .scheduled:scheduled+=1
        case .terminal:terminal+=1
        case .unavailable:unavailable+=1
        }
    }
    private mutating func reject(){if invalid<Self.cap{invalid+=1}else{saturated=true}}
    mutating func matchedTerminal(commit:Double, gpuStart:Double, gpuEnd:Double, handler:Double, consumed:Double, success:Bool) {
        guard commit.isFinite,commit>0,handler.isFinite,handler>=commit,consumed.isFinite,consumed>=handler,consumed-handler<=10 else{reject();return}
        delivery.record(seconds:consumed-handler)
        // Failed commands and unavailable GPU counters are NOT GPU samples.
        guard success,gpuStart.isFinite,gpuEnd.isFinite,gpuStart>=commit,gpuEnd>gpuStart,handler>=gpuEnd,
              gpuStart-commit<=10,handler-gpuEnd<=10 else{reject();return}
        commitToGPU.record(seconds:gpuStart-commit)
        gpuToHandler.record(seconds:handler-gpuEnd)
    }
    struct Report:Encodable {
        let queued,scheduled,terminalAwaitingConsume,unavailable:Int
        let invalidOrUnavailableTiming:Int
        let saturated:Bool
        let mainActorDeliveryLast60,gpuEndToHandlerLast60,submitToGPUStartLast60:CityFrameTail
    }
    func export()->Report {
        .init(queued:queued,scheduled:scheduled,terminalAwaitingConsume:terminal,unavailable:unavailable,
              invalidOrUnavailableTiming:invalid,saturated:saturated,mainActorDeliveryLast60:delivery.export(),
              gpuEndToHandlerLast60:gpuToHandler.export(),submitToGPUStartLast60:commitToGPU.export())
    }
    mutating func reset(){queued=0;scheduled=0;terminal=0;unavailable=0;invalid=0;saturated=false;delivery.reset();gpuToHandler.reset();commitToGPU.reset()}
}
