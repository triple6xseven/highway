import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

// A separate synthetic availability probe for the exact shipped wire builder.
// This is not a UIKit/physical-device proof or an app installation.
// Compile together with the exact selected NativeRideLogSend.swift source.
private let graph = "edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34"
private let revision = "dc9a18871a5c1e309b51377f7bb41771dbfd0f8b"
private let bundle = "io.github.triple6xseven.highway.nativeprototype"
private let endpoint = "https://highway-rides.triple6xseven.workers.dev/v1/native-ride"
private enum ProbeFailure:Error,Equatable {
    case invalid,unavailable,http(Int),timedOut,oversize,wrongReceipt
    case unexpectedURL,unexpectedMIME,declaredOversize,redirect,duplicateResponse,dataBeforeResponse,nonHTTPResponse
    case duplicateProvisional,missingFinalResponse,dataBeforeFinalResponse
    var code:String {
        switch self {
        case .invalid:return "invalid"
        case .unavailable:return "unavailable"
        case .http(let s):return "http-\(s)"
        case .timedOut:return "timed-out"
        case .oversize:return "actual-body-oversize"
        case .wrongReceipt:return "wrong-receipt"
        case .unexpectedURL:return "unexpected-response-url"
        case .unexpectedMIME:return "unexpected-response-mime"
        case .declaredOversize:return "declared-body-oversize"
        case .redirect:return "redirect-refused"
        case .duplicateResponse:return "duplicate-response"
        case .dataBeforeResponse:return "data-before-response"
        case .nonHTTPResponse:return "non-http-response"
        case .duplicateProvisional:return "duplicate-provisional-response"
        case .missingFinalResponse:return "missing-final-json-response"
        case .dataBeforeFinalResponse:return "data-before-final-json-response"
        }
    }
}
private func safeWord(_ s:String?)->String {
    guard let s else{return "nil"}
    return String(s.prefix(96).map{c in
        c.isASCII && (c.isLetter || c.isNumber || "/+.-_;= ".contains(c)) ? c : "?"
    }).replacingOccurrences(of:" ",with:"_")
}
private func require(_ yes:Bool)throws {if !yes{throw ProbeFailure.invalid}}
private func json(_ o:[String:Any])throws->Data {try JSONSerialization.data(withJSONObject:o,options:[.sortedKeys,.withoutEscapingSlashes])}
private func payload()throws->Data {
    try json(["schema":"highway-tidal-live-v1","build":"60","sourceRevision":revision,"committedTick":0,"actualTicks":0,"counts":["callback":0,"submitted":0,"presented":0],"physicsRefusals":[],"firstFrameDisplayed":false,"status":"SYNTHETIC authorized wire availability probe; no physical-device data"])
}
private func validReceipt(_ id:String)->Bool {
    id.range(of:"^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$",options:.regularExpression) != nil
}
private func actualRequest(_ body:Data,_ id:String)throws->URLRequest {
    try require(validReceipt(id));let r=try NativeRideLogWire.request(body,receipt:id)
    try require(r.url?.absoluteString==endpoint && r.httpMethod=="POST" && r.httpBody==body && r.value(forHTTPHeaderField:"Content-Type")=="application/json" && r.value(forHTTPHeaderField:"X-Ride-Receipt")==id && !r.httpShouldHandleCookies)
    try require(["Origin","Cookie","Authorization","Content-Encoding"].allSatisfy{r.value(forHTTPHeaderField:$0)==nil})
    return r
}
private func requestPlan(_ body:Data,_ id:String)throws->Data {
    let r=try actualRequest(body,id)
    return try json(["schema":"highway-native-wire-probe-v1","transport":"Linux Foundation","sourceGraphSHA256":graph,"sourceRevision":revision,"bundleID":bundle,"build":"60","endpoint":r.url!.absoluteString,"httpMethod":r.httpMethod!,"contentType":r.value(forHTTPHeaderField:"Content-Type")!,"receipt":id,"requestBytes":body.count,"syntheticOnly":true,"liveRequestPerformed":false,"signedApp":false,"physicalIPhone":false])
}
private func parsedSerial(_ raw:Data,_ id:String,_ knownSerial:Int?)throws->Int {
    let serial=try NativeRideLogWire.serial(raw,receipt:id)
    if let knownSerial{guard knownSerial==serial else{throw ProbeFailure.wrongReceipt}}
    return serial
}
private func ackPlan(_ body:Data,_ id:String,_ serial:Int,_ raw:Data)throws->Data {
    try json(["schema":"highway-native-wire-probe-ack-v1","transport":"Linux Foundation","sourceGraphSHA256":graph,"sourceRevision":revision,"endpoint":endpoint,"httpMethod":"POST","httpStatus":200,"contentType":"application/json","receipt":id,"serial":serial,"stored":true,"requestBytes":body.count,"responseBytes":raw.count,"syntheticOnly":true,"signedApp":false,"physicalIPhone":false,"noAutomaticRetry":true])
}
// Keep the first rejection immutable. Linux Foundation can deliver a final
// data/cancellation callback after .cancel; that is NOT evidence of oversize.
private struct ResponseState {
    private(set) var buffer=Data(),failure:ProbeFailure?,observedBytes=0,responseEvents=0
    private(set) var accepted=false,provisionalSeen=false,observations:[String]=[]
    private mutating func fail(_ reason:ProbeFailure){if failure==nil{failure=reason}}
    private mutating func observe(_ response:HTTPURLResponse?,event:String){
        if responseEvents<Int.max{responseEvents+=1}
        guard observations.count<4 else{return}
        if let h=response {
            observations.append("event=\(event),status=\(h.statusCode),mime=\(safeWord(h.mimeType)),contentType=\(safeWord(h.value(forHTTPHeaderField:"Content-Type"))),expectedContentLength=\(h.expectedContentLength),declaredContentLength=\(safeWord(h.value(forHTTPHeaderField:"Content-Length"))),transferEncoding=\(safeWord(h.value(forHTTPHeaderField:"Transfer-Encoding"))),contentEncoding=\(safeWord(h.value(forHTTPHeaderField:"Content-Encoding"))),urlMatches=\(h.url?.absoluteString==endpoint)")
        }else{observations.append("event=\(event),nonHTTP=true")}
    }
    mutating func redirect(_ response:HTTPURLResponse){observe(response,event:"redirect");fail(.redirect)}
    mutating func receive(_ response:URLResponse)->Bool {
        let h=response as? HTTPURLResponse;observe(h,event:"response")
        guard failure==nil else{return false}
        guard let h else{fail(.nonHTTPResponse);return false}
        guard !accepted else{fail(.duplicateResponse);return false}
        guard h.url?.absoluteString==endpoint else{fail(.unexpectedURL);return false}
        guard h.statusCode==200 else{fail(.http(h.statusCode));return false}
        // Linux Foundation's delegate exposed a proxy-like first response
        // in actual R2: exact canonical URL/status200 but no MIME/length.
        // Only ONE exactly headerless, unframed provisional response is
        // allowed. It never grants bytes or ACK authority. Final success
        // still needs original exact JSON MIME/length and receipt parser.
        let provisional=h.mimeType==nil && h.value(forHTTPHeaderField:"Content-Type")==nil && h.expectedContentLength == -1 && h.value(forHTTPHeaderField:"Content-Length")==nil && h.value(forHTTPHeaderField:"Transfer-Encoding")==nil && h.value(forHTTPHeaderField:"Content-Encoding")==nil
        if provisional {
            guard !provisionalSeen else{fail(.duplicateProvisional);return false}
            guard responseEvents==1 && observedBytes==0 && buffer.isEmpty else{fail(.duplicateResponse);return false}
            provisionalSeen=true;return true
        }
        // Intentionally identical final success gate to prior probe/iOS client.
        guard h.mimeType=="application/json" else{fail(.unexpectedMIME);return false}
        guard h.expectedContentLength<=1024 else{fail(.declaredOversize);return false}
        accepted=true;return true
    }
    mutating func receive(_ data:Data)->Bool {
        let (sum,overflow)=observedBytes.addingReportingOverflow(data.count);observedBytes=overflow ? Int.max:sum
        guard failure==nil else{return false} // NEVER overwrite the first reason.
        guard accepted else{fail(provisionalSeen ? .dataBeforeFinalResponse:.dataBeforeResponse);return false}
        // Subtraction avoids overflow and never retains a partial bad chunk.
        guard buffer.count<=1024 && data.count<=1024-buffer.count else{fail(.oversize);return false}
        buffer.append(data);return true
    }
    func completed(_ error:Error?)->Result<Data,Error>{
        if let failure{return .failure(failure)}
        if let error{return .failure(error)}
        guard accepted else{return .failure(provisionalSeen ? ProbeFailure.missingFinalResponse:ProbeFailure.invalid)}
        return .success(buffer)
    }
    func diagnostic()->String {
        "LINUX_NATIVE_WIRE_RESPONSE_DIAGNOSTIC responseEvents=\(responseEvents) observedBodyBytes=\(observedBytes) retainedBodyBytes=\(buffer.count) firstFailure=\(failure?.code ?? "none") acceptedHeaders=\(accepted) provisionalSeen=\(provisionalSeen) observations=[\(observations.joined(separator:";"))] noBodyLogged=true"
    }
}
private final class BoundedResponse:NSObject,URLSessionDataDelegate,@unchecked Sendable {
    let completed=DispatchSemaphore(value:0)
    private var state=ResponseState()
    private(set) var result:Result<Data,Error>?,diagnostic:String?
    // Serial delegate queue; caller reads completed outputs after semaphore.
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){
        state.redirect(response);completionHandler(nil)
    }
    func urlSession(_ session:URLSession,dataTask:URLSessionDataTask,didReceive response:URLResponse,completionHandler:@escaping(URLSession.ResponseDisposition)->Void){
        completionHandler(state.receive(response) ? .allow:.cancel)
    }
    func urlSession(_ session:URLSession,dataTask:URLSessionDataTask,didReceive data:Data){
        if !state.receive(data){dataTask.cancel()}
    }
    func urlSession(_ session:URLSession,task:URLSessionTask,didCompleteWithError error:Error?){
        result=state.completed(error);diagnostic=state.diagnostic();completed.signal()
    }
}
private func offlineResponseChecks()throws {
    let url=URL(string:endpoint)!
    func http(_ status:Int=200,_ mime:String="application/json",_ bytes:Int=80,_ at:URL?=nil)->HTTPURLResponse {
        HTTPURLResponse(url:at ?? url,statusCode:status,httpVersion:"HTTP/1.1",headerFields:["Content-Type":mime,"Content-Length":"\(bytes)"])!
    }
    // Pure mock callbacks: no URLSession task, socket, or network.
    var status=ResponseState();try require(!status.receive(http(429)));try require(!status.receive(Data(repeating:1,count:80)) && status.failure == .http(429) && status.observedBytes==80 && status.buffer.isEmpty)
    var mime=ResponseState();try require(!mime.receive(http(200,"text/plain")));try require(!mime.receive(Data(repeating:2,count:80)) && mime.failure == .unexpectedMIME && mime.buffer.isEmpty)
    var size=ResponseState();try require(!size.receive(http(200,"application/json",1025)));try require(!size.receive(Data(repeating:3,count:20)) && size.failure == .declaredOversize && size.buffer.isEmpty)
    var urlMismatch=ResponseState();try require(!urlMismatch.receive(http(200,"application/json",80,URL(string:"https://example.test/")!)));try require(!urlMismatch.receive(Data(repeating:4,count:10)) && urlMismatch.failure == .unexpectedURL)
    var redirect=ResponseState();redirect.redirect(http(302));try require(!redirect.receive(http()) && !redirect.receive(Data(repeating:5,count:8)) && redirect.failure == .redirect)
    var early=ResponseState();try require(!early.receive(Data(repeating:6,count:2)) && !early.receive(http()) && early.failure == .dataBeforeResponse)
    var body=ResponseState();try require(body.receive(http(200,"application/json",1024)) && body.receive(Data(repeating:7,count:1024)));try require(!body.receive(Data([8])) && body.failure == .oversize && body.buffer.count==1024 && body.observedBytes==1025)
    var good=ResponseState();let valid=Data("{\"stored\":true,\"receipt\":\"1670c852-6b9c-4d3c-844c-70e741840cc3\",\"serial\":1}".utf8)
    try require(good.receive(http(200,"application/json",valid.count)) && good.receive(valid));let captured=try good.completed(nil).get()
    try require(captured==valid && good.failure==nil && (try NativeRideLogWire.serial(captured,receipt:"1670c852-6b9c-4d3c-844c-70e741840cc3"))==1)
    // No prior response rejection may be recast as oversize.
    print(status.diagnostic());print(mime.diagnostic());print(size.diagnostic());print(urlMismatch.diagnostic());print(redirect.diagnostic());print(early.diagnostic());print(body.diagnostic());print(good.diagnostic())
    func unframed()->HTTPURLResponse {HTTPURLResponse(url:url,statusCode:200,httpVersion:"HTTP/1.1",headerFields:[:])!}
    func jsonUnknownLength()->HTTPURLResponse {HTTPURLResponse(url:url,statusCode:200,httpVersion:"HTTP/1.1",headerFields:["Content-Type":"application/json"])!}
    let mockID="00000000-0000-4000-8000-000000000001",ack=Data("{\"stored\":true,\"receipt\":\"00000000-0000-4000-8000-000000000001\",\"serial\":42}".utf8)
    func refusedCompletion(_ v:ResponseState,_ expected:ProbeFailure)throws {
        switch v.completed(nil){case .success:throw ProbeFailure.invalid;case .failure(let e):try require((e as? ProbeFailure)==expected)}
    }
    var two=ResponseState();try require(two.receive(unframed()) && two.provisionalSeen && !two.accepted && two.buffer.isEmpty)
    try require(two.receive(jsonUnknownLength()) && two.accepted && two.receive(ack));try require((try parsedSerial(two.completed(nil).get(),mockID,42))==42)
    var only=ResponseState();try require(only.receive(unframed()));try refusedCompletion(only,.missingFinalResponse)
    var interimBody=ResponseState();try require(interimBody.receive(unframed()) && !interimBody.receive(Data([1])) && !interimBody.receive(jsonUnknownLength()) && interimBody.failure == .dataBeforeFinalResponse && interimBody.buffer.isEmpty)
    var duplicate=ResponseState();try require(duplicate.receive(unframed()) && !duplicate.receive(unframed()) && duplicate.failure == .duplicateProvisional)
    var third=ResponseState();try require(third.receive(unframed()) && third.receive(jsonUnknownLength()) && !third.receive(jsonUnknownLength()) && third.failure == .duplicateResponse)
    var non200=ResponseState();try require(non200.receive(unframed()) && !non200.receive(http(429)) && !non200.receive(Data([2])) && non200.failure == .http(429))
    var wrongMime=ResponseState();try require(wrongMime.receive(unframed()) && !wrongMime.receive(http(200,"text/plain")) && wrongMime.failure == .unexpectedMIME)
    var framed=ResponseState();let contentLength=HTTPURLResponse(url:url,statusCode:200,httpVersion:"HTTP/1.1",headerFields:["Content-Length":"0"])!;try require(!framed.receive(contentLength) && framed.failure == .unexpectedMIME && !framed.provisionalSeen)
    var transfer=ResponseState();let chunked=HTTPURLResponse(url:url,statusCode:200,httpVersion:"HTTP/1.1",headerFields:["Transfer-Encoding":"chunked"])!;try require(!transfer.receive(chunked) && transfer.failure == .unexpectedMIME && !transfer.provisionalSeen)
    var prefRedirect=ResponseState();try require(prefRedirect.receive(unframed()));prefRedirect.redirect(http(302));try require(!prefRedirect.receive(jsonUnknownLength()) && prefRedirect.failure == .redirect)
    var prefSize=ResponseState();try require(prefSize.receive(unframed()) && !prefSize.receive(http(200,"application/json",1025)) && prefSize.failure == .declaredOversize)
    var prefBody=ResponseState();try require(prefBody.receive(unframed()) && prefBody.receive(jsonUnknownLength()) && !prefBody.receive(Data(repeating:1,count:1025)) && prefBody.failure == .oversize && prefBody.buffer.isEmpty)
    do{_=try parsedSerial(ack,mockID,43);throw ProbeFailure.invalid}catch ProbeFailure.wrongReceipt{}
    try require((try? parsedSerial(ack,"00000000-0000-4000-8000-000000000002",nil))==nil)
    for t in [two,only,interimBody,duplicate,third,non200,wrongMime,framed,transfer,prefRedirect,prefSize,prefBody]{print(t.diagnostic())}
    print("LINUX_NATIVE_WIRE_R3_RESPONSE_NEGATIVES_PASS controls=20 validMocks=2 oneHeaderlessProvisional=true finalJSONBeforeBody=true firstFailureStable=true exactMIMEGate=true exactReceiptAndRetrySerial=true maxRetained=1024 noNetwork=true")
}
private func oneSend(_ request:URLRequest)throws->Data {
    let config=URLSessionConfiguration.ephemeral;config.httpShouldSetCookies=false;config.httpCookieStorage=nil;config.urlCredentialStorage=nil;config.urlCache=nil
    config.requestCachePolicy = .reloadIgnoringLocalCacheData
    #if !os(Linux)
    config.waitsForConnectivity=false
    #endif
    config.timeoutIntervalForRequest=12;config.timeoutIntervalForResource=18
    let delegate=BoundedResponse(),queue=OperationQueue();queue.maxConcurrentOperationCount=1
    let session=URLSession(configuration:config,delegate:delegate,delegateQueue:queue);defer{session.invalidateAndCancel()}
    let task=session.dataTask(with:request);task.resume()
    guard delegate.completed.wait(timeout:.now()+20) == .success else{task.cancel();print("LINUX_NATIVE_WIRE_RESPONSE_DIAGNOSTIC timeout=true noBodyLogged=true");throw ProbeFailure.timedOut}
    if let diagnostic=delegate.diagnostic{print(diagnostic)}
    guard let result=delegate.result else{throw ProbeFailure.unavailable};return try result.get()
}
@main enum LinuxSyntheticWireProbe {
    static func main(){
        do{try run()}catch{
            let code=(error as? ProbeFailure)?.code ?? "transport-or-receipt-error"
            let e=NSError(domain:(error as NSError).domain,code:(error as NSError).code)
            print("LINUX_NATIVE_WIRE_SYNTHETIC_FAILED reason=\(code) errorDomain=\(safeWord(e.domain)) errorCode=\(e.code) noBodyLogged=true")
            exit(1)
        }
    }
    static func run()throws {
        #if !os(Linux)
        throw ProbeFailure.invalid
        #else
        let a=CommandLine.arguments
        if a.count==2 && a[1]=="--check-response-state-no-network" {
            try offlineResponseChecks()
        }else if a.count==3 && a[1]=="--prepare-no-network" {
            let out=URL(fileURLWithPath:a[2],isDirectory:true),body=try payload(),id=UUID().uuidString.lowercased(),plan=try requestPlan(body,id)
            try require(!FileManager.default.fileExists(atPath:out.path));try FileManager.default.createDirectory(at:out,withIntermediateDirectories:false)
            try body.write(to:out.appendingPathComponent("payload.json"));try plan.write(to:out.appendingPathComponent("request-plan.json"))
            print("LINUX_NATIVE_WIRE_SYNTHETIC_PLAN_PASS noNetwork=true signedApp=false physicalIPhone=false receipt=\(id) requestBytes=\(body.count)")
        }else if a.count==5 && a[1]=="--send-live" && a[4]=="--authorized-synthetic-one-request" {
            // Deliberate external side effect. Never invoked by an offline check;
            // requires integrator's verified separate authorization to run.
            let root=URL(fileURLWithPath:a[2],isDirectory:true),kind=a[3];try require(kind=="first" || kind=="retry")
            let rawPlan=try Data(contentsOf:root.appendingPathComponent("request-plan.json")),body=try Data(contentsOf:root.appendingPathComponent("payload.json"))
            let parsed=try JSONSerialization.jsonObject(with:rawPlan) as? [String:Any];guard let id=parsed?["receipt"] as? String else{throw ProbeFailure.invalid}
            try require(body == (try payload()) && rawPlan == (try requestPlan(body,id)))
            let ackOut=root.appendingPathComponent(kind+"-ack.json"),rawOut=root.appendingPathComponent(kind+"-ack-raw.json")
            try require(!FileManager.default.fileExists(atPath:ackOut.path) && !FileManager.default.fileExists(atPath:rawOut.path))
            var firstSerial:Int?
            if kind=="retry" {
                let earlier=try Data(contentsOf:root.appendingPathComponent("first-ack-raw.json"));let s=try NativeRideLogWire.serial(earlier,receipt:id)
                let earlierPlan=try Data(contentsOf:root.appendingPathComponent("first-ack.json"));try require(earlierPlan == (try ackPlan(body,id,s,earlier)));firstSerial=s
            }
            // This constructs the exact original native wire request again, no
            // custom origin, credentials, endpoint override or hidden retry.
            let r=try actualRequest(body,id),raw=try oneSend(r),serial=try parsedSerial(raw,id,firstSerial)
            let ack=try ackPlan(body,id,serial,raw)
            try raw.write(to:rawOut,options:.withoutOverwriting);try ack.write(to:ackOut,options:.withoutOverwriting)
            print("LINUX_NATIVE_WIRE_SYNTHETIC_ACTUAL_ACK receipt=\(id) serial=\(serial) retry=\(kind=="retry") signedApp=false physicalIPhone=false syntheticOnly=true")
        }else{throw ProbeFailure.invalid}
        #endif
    }
}
