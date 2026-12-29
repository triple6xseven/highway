import Foundation
@main @MainActor enum NativeGarageReceiptChecks {
    enum Failure:Error {case bad(String)}
    static func check(_ yes:Bool,_ what:String)throws {if !yes {throw Failure.bad(what)}}
    static func main()throws {
        let scope=NativeGaragePreviewReceiptGate.Scope(stage:UUID(),resourceOwner:UUID(),frameEpoch:UUID())
        let gate=NativeGaragePreviewReceiptGate(scope:scope)
        var ordinal:UInt64=0
        func sub(_ g:UInt64,_ s:NativeGaragePreviewReceiptGate.Scope?=nil,_ displayed:Bool=true)->NativeGaragePreviewReceiptGate.Submission {
            ordinal+=1
            return .init(scope:s ?? scope,generation:g,view:UUID(),material:UUID(),command:UUID(),ordinal:ordinal,presentationRequested:displayed)
        }
        try check(gate.select(0) && !gate.hasPresented(0),"selection alone")
        let a=sub(0),b=sub(0),foreign=sub(0,.init(stage:UUID(),resourceOwner:scope.resourceOwner,frameEpoch:scope.frameEpoch))
        try check(!gate.submitted(foreign) && !gate.submitted(sub(0,nil,false)) && gate.submitted(a) && !gate.submitted(b),"foreign or overlapping submission")
        try check(!gate.presented(a,actualTime:0) && !gate.presented(a,actualTime:.nan),"fake presentation")
        try check(gate.terminal(a,completed:true) && !gate.hasPresented(0),"terminal alone")
        try check(gate.submitted(b) && !gate.presented(a,actualTime:1),"late dropped frame")
        try check(gate.presented(b,actualTime:2) && !gate.hasPresented(0),"presentation alone")
        try check(gate.terminal(b,completed:true) && gate.hasPresented(0),"matching receipt")
        try check(!gate.terminal(b,completed:true) && !gate.presented(b,actualTime:3),"duplicate event")
        try check(gate.select(1) && !gate.hasPresented(0) && !gate.hasPresented(1),"new generation")
        let c=sub(1),d=sub(1)
        try check(gate.submitted(c) && gate.presented(c,actualTime:3) && gate.terminal(c,completed:false),"failed command")
        try check(!gate.hasPresented(1) && !gate.terminal(c,completed:true) && !gate.submitted(c) && gate.submitted(d),"failed command revived")
        let e=sub(1,.init(stage:scope.stage,resourceOwner:scope.resourceOwner,frameEpoch:UUID()))
        try check(!gate.presented(e,actualTime:4) && gate.presented(d,actualTime:4) && gate.terminal(d,completed:true),"wrong epoch")
        try check(gate.hasPresented(1) && gate.select(1) && gate.hasPresented(1) && !gate.select(0),"same generation and stale selection")
        gate.retire()
        try check(!gate.hasPresented(1) && !gate.select(2) && !gate.submitted(sub(2)),"retired scope")
        print("NATIVE_GARAGE_RECEIPT_PASS terminalOnly=0 presentationOnly=0 mismatched=0 late=0 failed=0 staleGeneration=0 retired=0 (synthetic receipt ordering; not physical display)")
    }
}
