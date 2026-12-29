#if canImport(AVFoundation)
import Foundation
import AVFoundation
import os.lock
#if canImport(UIKit)
import UIKit
#endif

/// One bounded latest-control mailbox. The render thread only tries this lock
/// and never waits on game state, disk, AVAudioSession or any other owner.
/// Independent transient families coalesce to newest while the callback is
/// busy; stale ownership clears all of them. No growing command queue.
final class VehicleAudioMailbox: @unchecked Sendable {
    private let lock:UnsafeMutablePointer<os_unfair_lock>
    private var frame:VehicleAudioFrame?,moments=AudioMoments(),dirty=true
    init(){lock = .allocate(capacity:1);lock.initialize(to:os_unfair_lock())}
    deinit{lock.deinitialize(count:1);lock.deallocate()}
    func submit(_ u:VehicleAudioUpdate){
        os_unfair_lock_lock(lock);defer{os_unfair_lock_unlock(lock)}
        if frame?.epoch != u.frame.epoch {moments=AudioMoments()}
        frame=u.frame;dirty=true
        let m=u.moments
        if let v=m.powertrain{moments.powertrain=v};if let v=m.ignite{moments.ignite=v}
        if let v=m.splash{moments.splash=v};if let v=m.land{moments.land=v}
        if let v=m.tread{moments.tread=v};if let v=m.crash{moments.crash=v}
    }
    func crash(_ pair:(SoundShot,SoundShot)){
        os_unfair_lock_lock(lock);defer{os_unfair_lock_unlock(lock)}
        guard frame != nil else{return};moments.crash=pair;dirty=true
    }
    func clear(){
        os_unfair_lock_lock(lock);frame=nil;moments=AudioMoments();dirty=true;os_unfair_lock_unlock(lock)
    }
    func applyIfReady(_ dsp:VehicleAudioDSP){
        guard os_unfair_lock_trylock(lock) else{return}
        let changed=dirty,f=frame,m=moments
        if changed{moments=AudioMoments();dirty=false};os_unfair_lock_unlock(lock)
        if changed{
            if let f{dsp.apply(.init(frame:f,moments:m))}else{dsp.silence()}
        }
    }
}

/// A reusable SFX source node and independent output gate in the owner's ONE
/// AVAudioEngine. Does not change audio session categories, play music, start
/// an app/service, request microphone capture or rewire an existing graph.
/// The scene/audio owner may call prepare once before opening the garage.
/// Audio-session interruptions retire the drive lease; explicit begin plus a
/// fresh solver sample is required to re-open the gate (never autoresume).
@MainActor final class NativeVehicleAudioSource {
    private let mailbox:VehicleAudioMailbox
    private let node:AVAudioSourceNode,gate:AVAudioMixerNode
    private let format:AVAudioFormat
    private weak var graph:AVAudioEngine?
    private var session=VehicleAudioSession()
    private var activeTicket:VehicleAudioSession.Ticket?
    private var observers:[NSObjectProtocol]=[]
    private var lastSubmission:Double?
    private var disconnected=false

    init(engine:AVAudioEngine,output:AVAudioNode,sampleRate:Double=48000,waveBank:VehicleWaveBank)throws{
        guard sampleRate.isFinite,(16000...192000).contains(sampleRate),
              let fmt=AVAudioFormat(standardFormatWithSampleRate:sampleRate,channels:1) else{throw VehicleSoundFailure.invalidInput}
        let box=VehicleAudioMailbox(),dsp=VehicleAudioDSP(bank:waveBank,rate:sampleRate)
        mailbox=box;format=fmt
        node=AVAudioSourceNode(format:fmt){_,_,frameCount,outputData in
            let list=UnsafeMutableAudioBufferListPointer(outputData)
            guard list.count==1,let data=list[0].mData,
                  list[0].mNumberChannels==1,Int(list[0].mDataByteSize)>=Int(frameCount)*MemoryLayout<Float>.stride else{return -50}
            box.applyIfReady(dsp)
            let ptr=data.assumingMemoryBound(to:Float.self)
            dsp.render(.init(start:ptr,count:Int(frameCount)))
            return 0
        }
        let m=AVAudioMixerNode();m.outputVolume=0;gate=m
        graph=engine;engine.attach(node);engine.attach(m)
        engine.connect(node,to:m,format:fmt);engine.connect(m,to:output,format:fmt)
        let center=NotificationCenter.default
        #if canImport(UIKit)
        observers.append(center.addObserver(forName:UIApplication.willResignActiveNotification,object:nil,queue:.main){[weak self] _ in
            MainActor.assumeIsolated {self?.stop()}
        })
        observers.append(center.addObserver(forName:AVAudioSession.interruptionNotification,object:nil,queue:.main){[weak self] _ in
            MainActor.assumeIsolated {self?.stop()}
        })
        #endif
        observers.append(center.addObserver(forName:Notification.Name.AVAudioEngineConfigurationChange,object:engine,queue:.main){[weak self] _ in
            MainActor.assumeIsolated {self?.stop()}
        })
    }

    /// Does not start the AVAudioEngine or activate AVAudioSession. The host
    /// makes that separately authorized transition and opens the drive lease.
    func begin(variant:Int)throws->VehicleAudioSession.Ticket{
        guard !disconnected else{throw VehicleSoundFailure.inactive}
        stop()
        let t=try session.begin(variant:variant);activeTicket=t;return t
    }
    func submit(_ input:VehicleSoundInput,t:Double,rain:Double=0,water:Double=0,mix:VehicleAudioMix = .original,
                ticket:VehicleAudioSession.Ticket,driving:Bool=true)throws{
        guard activeTicket==ticket,!disconnected else{throw VehicleSoundFailure.staleOwner}
        // Session consumes edges at full game tick rate. Publish at most
        // newest sustained values and bounded coalesced moments; no per-tick
        // AVFoundation parameter automation or graph allocations.
        let u=try session.update(input,t:t,rain:rain,water:water,mix:mix,ticket:ticket,driving:driving)
        mailbox.submit(u);lastSubmission=t
        if gate.outputVolume==0 {gate.outputVolume=1}
    }
    func crash(force:Double,ticket:VehicleAudioSession.Ticket)throws{
        guard activeTicket==ticket,lastSubmission != nil else{throw VehicleSoundFailure.staleOwner}
        mailbox.crash(try session.crash(force,ticket:ticket))
    }
    /// Immediate mixer mute BEFORE clearing the mailbox; in-flight callback
    /// may finish its buffer but has no open output gate. AV engine/session
    /// remains the shared owner's resource.
    func stop(){gate.outputVolume=0;activeTicket=nil;session.stop();mailbox.clear();lastSubmission=nil}
    func disconnect(){
        guard !disconnected else{return}
        stop();disconnected=true
        for o in observers{NotificationCenter.default.removeObserver(o)};observers.removeAll()
        if let graph {graph.disconnectNodeOutput(node);graph.disconnectNodeOutput(gate);graph.detach(node);graph.detach(gate)}
    }
    deinit{for o in observers{NotificationCenter.default.removeObserver(o)};mailbox.clear()}
}
#endif
