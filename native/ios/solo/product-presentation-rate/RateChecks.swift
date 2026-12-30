import Foundation
private enum Fail:Error {case check(String)}
private func need(_ valid:Bool,_ what:String)throws {if !valid{throw Fail.check(what)}}
@main @MainActor enum RateChecks {
    static func main()throws{
        let fm=FileManager.default,root=fm.temporaryDirectory.appendingPathComponent("hwy-rate-"+UUID().uuidString,isDirectory:true)
        try fm.createDirectory(at:root,withIntermediateDirectories:false);defer{try? fm.removeItem(at:root)}
        let store=NativeSoloSettingsStore(directory:root,reducedMotion:false)
        let initial=try store.read()
        try need(initial.settings.graphics.target == .auto && !fm.fileExists(atPath:root.appendingPathComponent("Highway.SoloSettings.v1").path),"fresh read is inert")
        var saved=initial
        for rate in NativeSoloSettings.FPS.allCases {
            var next=saved.settings;next.graphics.target=rate
            saved=try store.save(next,replacing:saved)
            let reopened=try NativeSoloSettingsStore(directory:root,reducedMotion:false).read()
            try need(reopened==saved,"exact persistence")
            let actual=NativeSoloAppliedPreferences(reopened.settings)
            try need(actual.presentationRate.rawValue==(rate == .f30 ? 30:rate == .f60 ? 60:0),"only qualified target")
            try need(actual.presentationRate.canyonPreferredFPS==(rate == .f30 ? 30:60),"actual selected MTKView rate")
            try need(actual.interfaceScale==100 && actual.vehicleEffects,"settings unrelated unchanged")
        }
        let edit=try NativeSoloSettingsSession(store:store,isCurrent:{true})
        var changed=edit.settings;changed.graphics.target = .f30
        let discarded=try edit.preview(changed,using:edit.draft);edit.cancel()
        do{_=try edit.confirm(discarded);throw Fail.check("cancelled draft accepted")}catch NativeSoloSettings.Fault.scope{}
        try need(try store.read()==saved,"cancel does not write")
        let current=try NativeSoloSettingsSession(store:store,isCurrent:{true})
        var scaleOnly=current.settings;scaleOnly.interfaceScale=90
        _=try current.preview(scaleOnly,using:current.draft);let applied=try current.confirm(current.draft)
        try need(applied.settings.graphics.target == .unlimited && applied.settings.interfaceScale==90,"unavailable old target preserved")
        var checks=0
        for sourceHz in [30,60,120]{
            for rate in NativePresentationRate.allCases {
                var cadence=NativeDrawCadence(rate),last:Double?,clock=TickClock(),count=0
                let t=10.0,period=1.0/Double(sourceHz)
                for i in 0...sourceHz*10 {
                    let ts=t+Double(i)*period
                    if i>0{_=clock.add(period)}
                    if cadence.permit(at:ts) {
                        if let prior=last,rate != .automatic{try need(ts-prior+0.00025>=1/Double(rate.rawValue),"no render burst")}
                        last=ts;count+=1
                    }
                    checks+=1
                }
                let expected=(rate == .automatic ? sourceHz:min(sourceHz,rate.rawValue))*10+1
                try need(count==expected && clock.ticks==1200,"exact presentation count and reference physics clock")
            }
        }
        var gate=NativeDrawCadence(.fps30)
        try need(gate.permit(at:1) && !gate.permit(at:1) && !gate.permit(at:0.9) && !gate.permit(at:.nan),"duplicate reversed invalid")
        try need(gate.permit(at:100) && !gate.permit(at:100.001),"no catch-up")
        gate.reset();try need(gate.permit(at:0.1),"new run reset")
        try need(NativePresentationRate.offered==[.auto,.f30,.f60],"only real controls offered")
        print("ASHLEY_PRESENTATION_RATE_HOST_PASS callbacks=\(checks) savedChoices=5 unsupportedPreserved=true cancelledNoWrites=true exactClock=true noCatchup=true noGPU=true")
    }
}
