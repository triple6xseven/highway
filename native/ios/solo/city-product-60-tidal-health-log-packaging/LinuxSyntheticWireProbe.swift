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
private enum ProbeFailure:Error {case invalid, unavailable, http(Int), timedOut, oversize, wrongReceipt}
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
private func ackPlan(_ body:Data,_ id:String,_ serial:Int,_ raw:Data)throws->Data {
    try json(["schema":"highway-native-wire-probe-ack-v1","transport":"Linux Foundation","sourceGraphSHA256":graph,"sourceRevision":revision,"endpoint":endpoint,"httpMethod":"POST","httpStatus":200,"contentType":"application/json","receipt":id,"serial":serial,"stored":true,"requestBytes":body.count,"responseBytes":raw.count,"syntheticOnly":true,"signedApp":false,"physicalIPhone":false,"noAutomaticRetry":true])
}
private final class BoundedResponse:NSObject,URLSessionDataDelegate,@unchecked Sendable {
    let completed=DispatchSemaphore(value:0)
    private var response:HTTPURLResponse?, buffer=Data(), failure:Error?
    private(set) var result:Result<Data,Error>?
    // Serial delegate queue; the caller reads result only after completion semaphore.
    func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping(URLRequest?)->Void){
        failure=ProbeFailure.invalid;completionHandler(nil)
    }
    func urlSession(_ session:URLSession,dataTask:URLSessionDataTask,didReceive response:URLResponse,completionHandler:@escaping(URLSession.ResponseDisposition)->Void){
        guard failure==nil,let h=response as? HTTPURLResponse,h.url?.absoluteString==endpoint else{failure=ProbeFailure.invalid;completionHandler(.cancel);return}
        guard h.statusCode==200 else{failure=ProbeFailure.http(h.statusCode);completionHandler(.cancel);return}
        guard h.mimeType=="application/json",h.expectedContentLength<=1024 else{failure=ProbeFailure.invalid;completionHandler(.cancel);return}
        self.response=h;completionHandler(.allow)
    }
    func urlSession(_ session:URLSession,dataTask:URLSessionDataTask,didReceive data:Data){
        guard failure==nil,buffer.count+data.count<=1024 else{failure=ProbeFailure.oversize;dataTask.cancel();return};buffer.append(data)
    }
    func urlSession(_ session:URLSession,task:URLSessionTask,didCompleteWithError error:Error?){
        if let failure{result = .failure(failure)}else if let error{result = .failure(error)}else if response==nil{result = .failure(ProbeFailure.invalid)}else{result = .success(buffer)}
        completed.signal()
    }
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
    guard delegate.completed.wait(timeout:.now()+20) == .success else{task.cancel();throw ProbeFailure.timedOut}
    guard let result=delegate.result else{throw ProbeFailure.unavailable};return try result.get()
}
@main enum LinuxSyntheticWireProbe {
    static func main()throws {
        #if !os(Linux)
        throw ProbeFailure.invalid
        #else
        let a=CommandLine.arguments
        if a.count==3 && a[1]=="--prepare-no-network" {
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
            let r=try actualRequest(body,id),raw=try oneSend(r),serial=try NativeRideLogWire.serial(raw,receipt:id)
            if let firstSerial{guard firstSerial==serial else{throw ProbeFailure.wrongReceipt}}
            let ack=try ackPlan(body,id,serial,raw)
            try raw.write(to:rawOut,options:.withoutOverwriting);try ack.write(to:ackOut,options:.withoutOverwriting)
            print("LINUX_NATIVE_WIRE_SYNTHETIC_ACTUAL_ACK receipt=\(id) serial=\(serial) retry=\(kind=="retry") signedApp=false physicalIPhone=false syntheticOnly=true")
        }else{throw ProbeFailure.invalid}
        #endif
    }
}
