import Foundation
@main enum ResourceChecks {
    static func main()throws {
        var trace=CityResourceTrace(),calls=0
        func sample()->PracticeDiagnosticResource {
            calls+=1
            return .init(physicalFootprintBytes:UInt64(calls*10),residentBytes:nil,metalAllocatedBytes:UInt64(calls),thermal:.nominal)
        }
        trace.observe(at:0,sample)
        precondition(calls==0)
        trace.begin(at:100)
        for i in 0...1200 {trace.observe(at:100+Double(i)/120,sample)}
        precondition(calls==3 && trace.samples.map(\.atMs)==[0,5000,10000])
        trace.observe(at:109,force:true,sample)
        trace.observe(at:.nan,force:true,sample)
        trace.observe(at:110,force:true,sample)
        precondition(calls==3)
        trace.observe(at:110.5,force:true,sample)
        trace.stop()
        trace.observe(at:300,force:true,sample)
        precondition(calls==4 && trace.totalSamples==4 && trace.maxPhysicalFootprintBytes==40 && trace.maxResidentBytes==nil && trace.maxMetalAllocatedBytes==4)
        let json=try JSONSerialization.jsonObject(with:JSONEncoder().encode(trace)) as! [String:Any]
        precondition(json["start"]==nil && json["last"]==nil && json["maxResidentBytes"] is NSNull)
        trace.begin(at:200)
        for i in 0...1000 {trace.observe(at:200+Double(i)*5,sample)}
        precondition(trace.totalSamples==720 && trace.samples.count==720 && calls==724 && trace.samples.last!.atMs==3595000)
        print("ASHLEY_CITY_RESOURCE_TRACE_PASS callbacks=1201 samples=3 maximum=720 explicitStop=true reversedRefused=true privacy=true actualDevice=false")
    }
}
