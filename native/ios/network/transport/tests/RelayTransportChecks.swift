import Foundation
private struct Scenario:Decodable {
    let channels:Int,ops:[Op]
    struct Op:Decodable {
        let type:String,now:UInt64,writes:[String]
        let peer,key,opcode,payload:String?
        let urgent:Bool?
    }
}
@main struct RelayTransportChecks {
    static func main() throws {
        let scenarios=try JSONDecoder().decode([Scenario].self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        let room=RelayEndpoint("r0")!,guest=RelayEndpoint("gtest1")!,key=String(repeating:"7",count:24)
        var operations=0,writes=0
        for sc in scenarios {
            var window=RelaySendWindow(local:room)
            for op in sc.ops {
                if op.type=="post" {
                    let e=RelayEnvelope(peer:RelayEndpoint(op.peer!)!,key:op.key!,opcode:RelayOpcode(rawValue:op.opcode!)!,payload:op.payload!)!
                    try window.post(e,urgent:op.urgent!,channels:sc.channels,now:op.now)
                }else{try window.poll(channels:sc.channels,now:op.now)}
                var actual=[String]()
                while let item=window.take() {
                    actual.append(item.text)
                    precondition(window.take()==nil)
                    precondition(window.finished(item,success:true))
                    precondition(!window.finished(item,success:true))
                }
                precondition(actual==op.writes,"write parity at \(op.now), \(sc.channels)")
                writes+=actual.count;operations+=1
                precondition(window.bufferedBytes<=RelaySendWindow.maxBytes)
            }
        }
        let max=RelayEnvelope(peer:guest,key:key,opcode:.data,payload:Data(repeating:1,count:35_250).base64EncodedString())!
        var congested=RelaySendWindow(local:room)
        try congested.post(max,urgent:true,channels:1,now:0)
        let flight=congested.take()!
        try congested.post(max,urgent:true,channels:1,now:1)
        do{try congested.post(max,urgent:true,channels:1,now:2);fatalError("unbounded socket")}
        catch RelaySendWindow.Failure.backpressure{}
        precondition(congested.closed && congested.bufferedBytes==0 && !congested.finished(flight,success:true))
        var fail=RelaySendWindow(local:room)
        try fail.post(max,urgent:true,channels:1,now:10)
        let failedWrite=fail.take()!
        precondition(fail.finished(failedWrite,success:false) && fail.closed)
        var reversed=RelaySendWindow(local:room)
        try reversed.post(max,urgent:true,channels:1,now:10)
        do{try reversed.poll(channels:1,now:9);fatalError("reversed clock")}
        catch RelaySendWindow.Failure.invalidClock{}
        var pulse=RelayHubPulse(endpoint:room)
        precondition(pulse.admitted(now:100))
        pulse.reply(.heartbeat,now:145)
        precondition(pulse.hubRTT(now:146)==45 && pulse.hubRTT(now:17_645)==nil)
        precondition(pulse.poll(now:7_700) == .probe)
        precondition(pulse.poll(now:15_300) == .idle)
        precondition(pulse.poll(now:56_146) == .timedOut)
        print("NATIVE_RELAY_TRANSPORT_PASS sourceOperations=\(operations) exactWrites=\(writes) boundedBackpressure=true staleCompletionRefused=true separateHubRTT=true liveServer=false")
    }
}
