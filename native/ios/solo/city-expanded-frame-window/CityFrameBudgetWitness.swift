import Foundation

/// In-memory, fixed-size counts for the last driving run. Each callback
/// picks one disposition. Never used to alter rendering or quality.
struct CityFrameBudgetWitness: Encodable, Equatable {
    private(set) var callbacks=0,waitingFirst=0,attemptedFirst=0
    private(set) var gpuBusy=0,rateLimited=0,attemptedDriving=0,interrupted=0
    private(set) var extentUnavailable=0,submissionFailed=0
    private(set) var saturated=false
    enum Disposition {case waitingFirst,attemptedFirst,gpuBusy,rateLimited,attemptedDriving,interrupted}
    static let cap=2_000_000
    mutating func record(_ disposition:Disposition) {
        guard callbacks<Self.cap else{saturated=true;return}
        callbacks+=1
        switch disposition {
        case .waitingFirst:waitingFirst+=1
        case .attemptedFirst:attemptedFirst+=1
        case .gpuBusy:gpuBusy+=1
        case .rateLimited:rateLimited+=1
        case .attemptedDriving:attemptedDriving+=1
        case .interrupted:interrupted+=1
        }
    }
    mutating func drawableUnavailable(){if extentUnavailable<Self.cap{extentUnavailable+=1}}
    mutating func failed(){if submissionFailed<Self.cap{submissionFailed+=1}}
    var valid:Bool {callbacks==waitingFirst+attemptedFirst+gpuBusy+rateLimited+attemptedDriving+interrupted}
}

/// Nearest-rank percentile in milliseconds, only during report export.
/// No sorting or allocation in the frame update or the HUD.
struct CityFrameTail:Encodable,Equatable {
    let count:Int
    let p95Ms,p99Ms,maxMs:Double?
    static func sample(_ values:[Double],scale:Double=1)->Self {
        let sorted=values.filter{$0.isFinite && $0>=0}.sorted()
        func rounded(_ n:Double)->Double {(n*scale*1000).rounded()/1000}
        func rank(_ q:Double)->Double? {
            guard !sorted.isEmpty else{return nil}
            return rounded(sorted[max(0,Int(ceil(Double(sorted.count)*q))-1)])
        }
        return .init(count:sorted.count,p95Ms:rank(0.95),p99Ms:rank(0.99),maxMs:sorted.last.map(rounded))
    }
}

/// Bounded circular buffer of actual synchronous drawable acquisition
/// durations. Memory is allocated once, with no removeFirst or sorting
/// until the report is exported.
struct CityDrawableWaitSamples {
    private var values=Array(repeating:0.0,count:60)
    private var next=0,count=0
    mutating func record(seconds:Double) {
        guard seconds.isFinite,seconds>=0,seconds<=10 else{return}
        values[next]=seconds
        next=(next+1)%values.count
        count=min(count+1,values.count)
    }
    func export()->CityFrameTail {.sample(Array(values.prefix(count)),scale:1000)}
    mutating func reset(){next=0;count=0}
}
