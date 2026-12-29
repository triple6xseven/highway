#if canImport(UIKit) && canImport(AVFoundation)
import Foundation
import UIKit
import AVFoundation

/// The existing unified app host owns ONE reusable engine and one source.
/// A controller receives only its own lease. A stopped/predecessor/pause
/// callback cannot reactivate it. Audio failure never changes gameplay.
@MainActor final class NativeDriveAudioOwner {
    typealias Lease=NativeDriveAudioAdmission.Lease
    private var admission=NativeDriveAudioAdmission()
    private var live:Lease?
    private var ticket:VehicleAudioSession.Ticket?
    private var engine:AVAudioEngine?
    private var source:NativeVehicleAudioSource?
    private var bank:VehicleWaveBank?
    private var activated=false
    private var observers:[NSObjectProtocol]=[]
    init() {
        let center=NotificationCenter.default
        for name in [UIApplication.willResignActiveNotification,UIApplication.didEnterBackgroundNotification,AVAudioSession.interruptionNotification] {
            observers.append(center.addObserver(forName:name,object:nil,queue:.main){[weak self] _ in
                MainActor.assumeIsolated {self?.stopAll()}
            })
        }
    }
    deinit{for o in observers{NotificationCenter.default.removeObserver(o)}}
    func begin(_ mode:NativeDriveAudioMode)->Lease? {
        stopAll()
        guard UIApplication.shared.applicationState == .active else{return nil}
        do {
            // These are vehicle SFX only. Ambient honors silent switch and
            // mixes instead of taking other apps' music/audio away.
            let session=AVAudioSession.sharedInstance()
            try session.setCategory(.ambient,mode:.default)
            if engine==nil {
                let e=AVAudioEngine(),waves=bank ?? VehicleWaveBank()
                bank=waves
                let s=try NativeVehicleAudioSource(engine:e,output:e.mainMixerNode,waveBank:waves)
                source=s;engine=e
            }
            guard let source,let engine else{return nil}
            try session.setActive(true);activated=true
            let t=try source.begin(variant:31)
            engine.prepare();try engine.start()
            let lease=admission.begin(mode);live=lease;ticket=t
            return lease
        } catch {stopAll();return nil}
    }
    func sample(_ value:NativeDriveAudioSample,lease:Lease) {
        guard admission.owns(lease),let source,let ticket,let engine,engine.isRunning,
              UIApplication.shared.applicationState == .active else {
            if admission.owns(lease){stopAll()}
            return
        }
        guard let a=admission.accept(value,lease:lease) else{return}
        do {
            try source.submit(a.sample.input,t:Double(a.sample.tick)/120,ticket:ticket)
            if let impact=a.collision {try source.crash(force:impact,ticket:ticket)}
        } catch {stopAll()}
    }
    func stop(_ token:Lease?) {guard let token,admission.owns(token) else{return};stopAll()}
    func stopAll() {
        if let live {_=admission.stop(live)}
        live=nil;ticket=nil
        // Mute the source before stopping the graph. Reuse prepared buffers
        // and graph; no AV node allocation on the simulation tick.
        source?.stop();engine?.stop()
        if activated {activated=false;try? AVAudioSession.sharedInstance().setActive(false,options:.notifyOthersOnDeactivation)}
    }
}
#endif
