import Foundation

private struct Vectors: Decodable {
    let schema: Int
    let sources: [String: String]
    let id: UInt32
    let cityProtocol: String
    let queues, bytes: [Int]
    let pressures: [PressureVector]
    let lengthWitness: [LengthRow]
    let tandem: [TandemVector]
    let probeRows: [ProbeRow]
    let away: [AwayVector]
    let roadRows: [RoadRow]
    let cityRows: [CityRow]
}
private struct PressureVector: Decodable {
    let raw: String; let traffic: RoomTraffic; let party, hotspot: [Bool]
}
private struct LengthRow: Decodable { let chars, bytes: Int; let party, hotspot: Bool }
private struct TandemConfig: Decodable {
    let id: UInt32; let version: String; let versus, practice: Bool; let sent: Int
}
private struct TandemVector: Decodable { let config: TandemConfig; let rows: [TandemRow] }
private struct TandemRow: Decodable {
    let raw: String; let ok: Bool; let received, confirmed: Int64; let pending: Int; let peerFinal: Int64?
}
private struct ProbeRow: Decodable {
    let kind: String; let t, now: Double?; let raw: String?; let accepted: Bool?
}
private struct AwayVector: Decodable { let host: Bool; let seat: Int; let rows: [AwayRow] }
private struct AwayRow: Decodable { let raw: String; let accepted: Bool; let seq: Int64; let away: Bool }
private struct RoadRow: Decodable { let raw: String; let accepted: Bool; let time: Double; let warp: Int64 }
private struct CityRow: Decodable { let raw: String; let accepted: Bool; let seq: Int64 }
private struct CheckFailure: Error, CustomStringConvertible {
    let description: String
    init(_ message: String) { description = message }
}

@main
struct RoomContractTest {
    private static var checks = 0

    private static func check(_ condition: @autoclosure () throws -> Bool, _ label: String) throws {
        checks += 1
        guard try condition() else { throw CheckFailure(label) }
    }
    private static func rejected(_ reason: RoomWireError, _ raw: String) throws {
        checks += 1
        do { _ = try RoomPacket(raw) }
        catch let e as RoomWireError { if e == reason { return }; throw CheckFailure("wrong parse rejection: \(e)") }
        throw CheckFailure("expected parse rejection")
    }

    private static func pressureParity(_ vectors: Vectors) throws {
        var decisions = 0
        for row in vectors.pressures {
            let packet = try RoomPacket(row.raw)
            try check(packet.raw.utf8.elementsEqual(row.raw.utf8), "original raw packet bytes")
            try check(packet.traffic == row.traffic, "JS movement/print/control classification: " + row.raw)
            var cursor = 0
            for queue in vectors.queues {
                for bytes in vectors.bytes {
                    let party = RoomPressure.evaluate(packet.traffic, flavor:.party, open:true, queue:queue, bytes:bytes)
                    let qr = RoomPressure.evaluate(packet.traffic, flavor:.hotspot, open:true, queue:queue, bytes:bytes)
                    try check((party == .allowed) == row.party[cursor], "party decision q\(queue),b\(bytes): " + row.raw)
                    try check((qr == .allowed) == row.hotspot[cursor], "hotspot decision q\(queue),b\(bytes): " + row.raw)
                    cursor += 1; decisions += 2
                }
            }
        }
        try check(decisions == 1960, "complete JS decision matrix")
        try check(RoomPressure.evaluate(.control,flavor:.party,open:false,queue:0,bytes:0) == .closed &&
                  RoomPressure.evaluate(.control,flavor:.hotspot,open:false,queue:0,bytes:0) == .closed,
                  "closed channels admit nothing")
        try check(RoomPressure.evaluate(.control,flavor:.party,open:true,queue:-1,bytes:0) == .invalidMetrics,
                  "invalid local counters fail closed")
        let empty = #"{"type":"state","done":false}"#
        let hard = #"{"type":"ping","t":1}"#
        let print = #"{"type":"print"}"#
        let queue = RoomOutboundQueue(), token = queue.attach()!
        var tickets: [RoomWriteTicket] = [], builds = 0
        for _ in 0..<3 {
            guard case .admitted(let ticket) = queue.offer(token, traffic:.motion,socketBytes:0,makeRaw:{empty}) else {
                throw CheckFailure("healthy pose not admitted")
            }
            tickets.append(ticket)
        }
        try check(queue.offer(token, traffic:.motion,socketBytes:0,makeRaw:{builds += 1; return empty}) == .pressure(.movementPressure),
                  "fourth motion refuses before serialization")
        try check(queue.offer(token,traffic:.printSlice,socketBytes:0,makeRaw:{builds += 1; return print}) == .pressure(.printPressure),
                  "artwork does not fill the control reserve")
        try check(builds == 0, "pressure never calls raw builder")
        for _ in 0..<14 {
            guard case .admitted(let ticket)=queue.offer(token,traffic:.control,socketBytes:4097,makeRaw:{hard})
            else {throw CheckFailure("control reserve was lost")}
            tickets.append(ticket)
        }
        try check(queue.count==17, "source pre-admission count boundary allows 17")
        try check(queue.offer(token,traffic:.control,socketBytes:65536,makeRaw:{builds += 1; return hard}) == .pressure(.controlPressure),
                  "hard queue cap before encoding")
        try check(queue.retainedBytes <= 17*8192*3&&builds==0, "bounded retained queue")
        // A reliable send stays in its original FIFO order (control frames
        // reserve space, not permission to jump already admitted motion).
        let first = queue.beginWrite(token)!
        try check(first.ticket==tickets[0]&&first.raw==empty, "FIFO head still original motion")
        try check(queue.beginWrite(token)==nil, "one ordered in-flight write")
        try check(queue.complete(tickets[1],outcome:.written) == .outOfOrder, "no out-of-order local completion")
        try check(queue.complete(first.ticket,outcome:.written) == .localWrite&&queue.count==16, "local receipt only")
        try check(queue.complete(first.ticket,outcome:.written) == .outOfOrder, "duplicate completion")
        let pending=queue.beginWrite(token)!
        try check(queue.disconnect(token)&&queue.count==0&&queue.retainedBytes==0, "disconnect releases backlog")
        let next=queue.attach()!
        try check(next.isNewer(than:token), "fresh local generation")
        try check(queue.complete(pending.ticket,outcome:.written) == .stale, "late prior send callback")
        try check(queue.offer(token,traffic:.control,socketBytes:0,makeRaw:{builds += 1; return hard}) == .stale&&builds==0,
                  "old sender cannot enqueue into replacement")
        try check(queue.offer(next,traffic:.motion,socketBytes:0,makeRaw:{hard}) == .invalid,
                  "traffic hint cannot disguise a control packet")
        try check(queue.offer(next,traffic:.control,socketBytes:65537,makeRaw:{builds += 1; return hard}) == .pressure(.controlPressure),
                  "hard socket bound")
        guard case .admitted(let last)=queue.offer(next,traffic:.control,socketBytes:65536,makeRaw:{hard})
        else {throw CheckFailure("exact hard boundary unexpectedly refused")}
        try check(queue.beginWrite(next)?.ticket==last, "write bound to current lease")
        try check(queue.complete(last,outcome:.failed) == .closed&&queue.lease==nil&&queue.count==0,
                  "failed ordered write retires all pending state, no replay")
        let reentrance=queue.attach()!
        try check(queue.offer(reentrance,traffic:.control,socketBytes:0,makeRaw:{
            queue.disconnect(reentrance);_ = queue.attach();return hard
        }) == .stale&&queue.count==0, "reentrant disconnect cannot migrate packet to new lease")

        let prefix = #"{"type":"note","data":""#, suffix = #""}"#
        let raw = prefix + String(repeating:"界",count:8192-prefix.utf16.count-suffix.utf16.count) + suffix
        try check(raw.utf16.count==8192&&raw.utf8.count>8192, "UTF16 source limit is not a UTF8 byte ceiling")
        try check((try RoomPacket(raw)).raw==raw,"exact UTF16 maximum parsed")
        try check(raw.utf16.count==vectors.lengthWitness[0].chars&&raw.utf8.count==vectors.lengthWitness[0].bytes &&
                  vectors.lengthWitness[0].party&&vectors.lengthWitness[0].hotspot,"exact original JS length witness")
        try check(vectors.lengthWitness[1].chars==8193 && !vectors.lengthWitness[1].party && !vectors.lengthWitness[1].hotspot,
                  "both original senders refused next UTF16 unit")
        let over = prefix + String(repeating:"界",count:8193-prefix.utf16.count-suffix.utf16.count) + suffix
        try check(over.utf8.count==vectors.lengthWitness[1].bytes,"exact oversized UTF8 witness")
        try rejected(.tooLarge,over)
        try rejected(.malformed,"[{}]")
        try rejected(.malformed,"{bad")
        try rejected(.malformed,#"{"type":"note","x":"# + String(repeating:"[",count:100) + String(repeating:"]",count:100) + "}")
    }

    private static func tandemParity(_ vectors: Vectors) throws {
        for fixture in vectors.tandem {
            let config=fixture.config,queue=RoomOutboundQueue(),lease=queue.attach()!,gate=RoomInboundOrder()
            let binding=RoomSeatBinding(host:true,remoteSeat:1,match:RoomMatchBinding(id:config.id,
                mode:.tandem(version:config.version,versus:config.versus,practice:config.practice)))!
            try check(gate.attach(lease,binding:binding,queue:queue)&&gate.noteSentInputs(lease,count:config.sent),"initialize admitted input fixture")
            for row in fixture.rows {
                let found=gate.read(lease,packet:try RoomPacket(row.raw),now:1000)
                let accepted: Bool
                if case .tandem = found { accepted=true } else { accepted=false }
                try check(accepted==row.ok,"JS Tandem.receive acceptance: "+row.raw)
                try check(gate.received==row.received&&gate.confirmed==row.confirmed &&
                          gate.pendingInputs.count==row.pending&&gate.peerFinal==row.peerFinal,
                          "ordered input window and ack state")
            }
            try check(gate.pendingInputs.count==360, "hard 360 undelivered input cap")
            try check(gate.consumeInputs(lease,count:60)&&gate.consumed==60&&gate.pendingInputs.count==300,
                      "explicit simulation owner consumes prefix")
            let next="{\"type\":\"tandem\",\"id\":\(config.id),\"version\":\"\(config.version)\",\"from\":\(gate.received),\"ack\":\(gate.confirmed),\"inputs\":[127]}"
            let packet=try RoomPacket(next)
            if case .tandem = gate.read(lease,packet:packet,now:1001) { checks += 1 }
            else {throw CheckFailure("consume must allow next new ordered word")}
            gate.finishMatch(lease)
            try check(gate.read(lease,packet:packet,now:1002) == .ignored(.finished),"finished round forbids new inputs")
            let ping=try RoomPacket(#"{"type":"ping","t":321}"#)
            try check(gate.read(lease,packet:ping,now:1003) == .ping(321),"ping belongs to live room despite finished round")
            try check(gate.disconnect(lease)&&queue.disconnect(lease)&&gate.pendingInputs.isEmpty&&gate.received==0,
                      "disconnect invalidates pending input store")
            let reused=queue.attach()!
            try check(!gate.attach(lease,binding:binding,queue:queue)&&gate.attach(reused,binding:binding,queue:queue), "same seat requires new connection generation")
            try check(gate.read(lease,packet:packet,now:1004) == .ignored(.staleLease),"stale input from old sender")
        }
    }

    private static func pongParity(_ vectors: Vectors) throws {
        let q=RoomOutboundQueue(),lease=q.attach()!,gate=RoomInboundOrder()
        try check(gate.attach(lease,binding:RoomSeatBinding(host:true,remoteSeat:1,match:nil)!,queue:q), "probe lobby binding")
        for row in vectors.probeRows {
            switch row.kind {
            case "issue": try check(gate.issueProbe(lease,time:row.t!),"issued token")
            case "foreground": gate.foreground(lease)
            case "pong":
                let result=gate.read(lease,packet:try RoomPacket(row.raw!),now:row.now!)
                let accepted: Bool
                if case .pong(let t,_,let rtt)=result {
                    accepted=true;try check(rtt==row.now!-t,"RTT receipt covers original timestamp")
                }else{accepted=false}
                try check(accepted==row.accepted!,"JS RoomProbes acceptance: "+row.raw!)
            default: throw CheckFailure("unknown probe fixture")
            }
        }
        let malformed=try RoomPacket(#"{"type":"ping","t":true}"#)
        try check(gate.read(lease,packet:malformed,now:0) == .ignored(.malformed),"bool is not a timestamp")
        let unknown=try RoomPacket(#"{"type":"profile","data":{}}"#)
        try check(gate.read(lease,packet:unknown,now:0) == .ignored(.unsupported),"unported lobby profile not dispatched")
    }

    private static func awayParity(_ vectors: Vectors) throws {
        for fixture in vectors.away {
            let q=RoomOutboundQueue(),lease=q.attach()!,gate=RoomInboundOrder()
            try check(gate.attach(lease,binding:RoomSeatBinding(host:fixture.host,remoteSeat:fixture.seat,
                match:RoomMatchBinding(id:vectors.id,mode:.road(roam:true,arcade:true)))!,queue:q),
                "explicit admitted seat binding")
            for row in fixture.rows {
                let result=gate.read(lease,packet:try RoomPacket(row.raw),now:1000)
                let accepted:Bool
                if case .away = result { accepted=true } else { accepted=false }
                try check(accepted==row.accepted,"JS receiveAway sender/order check: "+row.raw)
                try check(gate.away==row.away&&gate.awaySequence==row.seq,"away revision and status")
            }
        }
    }

    private static func motionParity(_ vectors: Vectors) throws {
        let roadQ=RoomOutboundQueue(), roadLease=roadQ.attach()!,road=RoomInboundOrder()
        let roadBinding=RoomSeatBinding(host:true,remoteSeat:1,match:RoomMatchBinding(id:vectors.id,
            mode:.road(roam:true,arcade:true)))!
        try check(road.attach(roadLease,binding:roadBinding,queue:roadQ),"road binding")
        for row in vectors.roadRows {
            let before=road.lastRoadTime
            if case .needsPoseValidation(let candidate)=road.read(roadLease,packet:try RoomPacket(row.raw),now:1000){
                try check(row.accepted&&candidate.raw==row.raw&&road.lastRoadTime==before,
                          "road preflight not a pose acceptance")
                // Source oracle's real Duel.receive accepted this valid pose.
                // Simulate that independent approval only in this offline fixture.
                try check(road.confirmExternallyValidatedMotion(candidate),"validated road header receipt")
            }else{try check(!row.accepted,"unexpected road header refusal")}
            try check(road.lastRoadTime==row.time&&road.lastRoadWarp==row.warp,"JS road ordering state")
        }
        let cityQ=RoomOutboundQueue(), cityLease=cityQ.attach()!,city=RoomInboundOrder()
        let cityBinding=RoomSeatBinding(host:true,remoteSeat:1,match:RoomMatchBinding(id:vectors.id,
            mode:.city(version:vectors.cityProtocol)))!
        try check(city.attach(cityLease,binding:cityBinding,queue:cityQ),"city binding")
        for row in vectors.cityRows {
            let before=city.lastCitySequence
            if case .needsPoseValidation(let candidate)=city.read(cityLease,packet:try RoomPacket(row.raw),now:1000){
                try check(row.accepted&&candidate.raw==row.raw&&city.lastCitySequence==before,
                          "city preflight not a pose acceptance")
                try check(city.confirmExternallyValidatedMotion(candidate),"validated city header receipt")
            }else{try check(!row.accepted,"unexpected city header refusal")}
            try check(city.lastCitySequence==row.seq,"JS City header ordering; no monotone-warp rule added")
        }
        // A plausible header around an invalid/unported car is deliberately
        // NOT accepted. Do not commit unless a future independent validator
        // checks the exact raw payload and world/route state.
        let bogus="{\"type\":\"cityPose\",\"id\":\(vectors.id),\"version\":\"\(vectors.cityProtocol)\",\"seq\":6,\"warp\":0,\"car\":[99]}"
        let replacement="{\"type\":\"cityPose\",\"id\":\(vectors.id),\"version\":\"\(vectors.cityProtocol)\",\"seq\":7,\"warp\":0,\"car\":[0]}"
        // These malformed arrays are used only to exercise preflight; neither
        // is independently confirmed or credited to world state.
        guard case .needsPoseValidation(let candidate)=city.read(cityLease,packet:try RoomPacket(bogus),now:1001)
        else {throw CheckFailure("unported motion payload must be deferred")}
        guard case .needsPoseValidation = city.read(cityLease,packet:try RoomPacket(replacement),now:1002)
        else {throw CheckFailure("later header can also be preflighted")}
        try check(city.lastCitySequence==5,"unvalidated candidate cannot advance sequence")
        try check(city.disconnect(cityLease)&&cityQ.disconnect(cityLease)&&city.lastCitySequence==0,
                  "disconnect clears motion watermark")
        let reused=cityQ.attach()!
        try check(city.attach(reused,binding:cityBinding,queue:cityQ) && !city.confirmExternallyValidatedMotion(candidate),
                  "late validator from previous connection cannot update new owner")
        let validated=vectors.cityRows.filter{$0.accepted}
        // Both candidate raw poses came from the JS oracle's accepted
        // ordinary City stream. Confirm the later independent validation
        // first; the older in-flight validation must no longer commit.
        guard case .needsPoseValidation(let earlier)=city.read(reused,packet:try RoomPacket(validated[validated.count-2].raw),now:2000),
              case .needsPoseValidation(let later)=city.read(reused,packet:try RoomPacket(validated.last!.raw),now:2001)
        else {throw CheckFailure("source-validated candidates should preflight")}
        try check(city.confirmExternallyValidatedMotion(later) && !city.confirmExternallyValidatedMotion(earlier),
                  "late older validation receipt cannot roll back newer City sequence")
        try check(cityQ.disconnect(reused) && !city.confirmExternallyValidatedMotion(later),
                  "queue departure immediately invalidates inbound before the cleanup callback")
        try check(city.disconnect(reused),"late inbox cleanup remains idempotently scoped")

    }

    static func main() throws {
        guard CommandLine.arguments.count==2 else {throw CheckFailure("pass pinned RoomVectors.json")}
        let vectors=try JSONDecoder().decode(Vectors.self,from:Data(contentsOf:URL(fileURLWithPath:CommandLine.arguments[1])))
        try check(vectors.schema==1&&vectors.sources.count==7&&vectors.sources.values.allSatisfy({$0.count==40}),"pinned JS source blobs")
        try pressureParity(vectors)
        try tandemParity(vectors)
        try pongParity(vectors)
        try awayParity(vectors)
        try motionParity(vectors)
        print("Native room codec/queue/order: \(checks) assertions passed (offline)")
    }
}
