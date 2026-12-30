import Foundation

/// Local opt-in City memory and thermal observations. No background timer,
/// per-frame allocation or network; the existing display callback samples
/// only when its recording is active and a five-second interval is due.
struct CityResourceTrace:Encodable {
    static let maxSamples=720
    private(set) var samples:[PracticeDiagnosticResourceRow]=[]
    private(set) var totalSamples=0
    private(set) var maxPhysicalFootprintBytes:UInt64?,maxResidentBytes:UInt64?,maxMetalAllocatedBytes:UInt64?
    private var start:Double?,last:Double?
    private(set) var stopped=false
    mutating func begin(at time:Double) {
        self=Self()
        guard time.isFinite,time>=0 else{stopped=true;return}
        start=time;samples.reserveCapacity(Self.maxSamples)
    }
    mutating func observe(at time:Double,force:Bool=false,_ sample:()->PracticeDiagnosticResource) {
        guard !stopped,let start,time.isFinite,time>=start,time-start<=86_400,last.map({time>=$0}) ?? true,
              totalSamples<Self.maxSamples else{return}
        if let last,!force,time-last<5{return}
        if last==time{return}
        let r=sample()
        samples.append(.init(atMs:UInt64((time-start)*1000),reading:r))
        totalSamples+=1;last=time
        func maxValue(_ a:UInt64?,_ b:UInt64?)->UInt64?{if let b{return max(a ?? 0,b)};return a}
        maxPhysicalFootprintBytes=maxValue(maxPhysicalFootprintBytes,r.physicalFootprintBytes)
        maxResidentBytes=maxValue(maxResidentBytes,r.residentBytes)
        maxMetalAllocatedBytes=maxValue(maxMetalAllocatedBytes,r.metalAllocatedBytes)
    }
    mutating func stop(){stopped=true}
    enum Keys:String,CodingKey{case samples,totalSamples,maxPhysicalFootprintBytes,maxResidentBytes,maxMetalAllocatedBytes,stopped}
    func encode(to e:Encoder)throws {
        var c=e.container(keyedBy:Keys.self)
        try c.encode(samples,forKey:.samples);try c.encode(totalSamples,forKey:.totalSamples)
        try c.encode(maxPhysicalFootprintBytes,forKey:.maxPhysicalFootprintBytes)
        try c.encode(maxResidentBytes,forKey:.maxResidentBytes)
        try c.encode(maxMetalAllocatedBytes,forKey:.maxMetalAllocatedBytes)
        try c.encode(stopped,forKey:.stopped)
    }
}
