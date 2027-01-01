#!/usr/bin/env python3
"""Scratch only: actual Build56 source owner, no product call site or GPU changes."""
import hashlib,json,sys
from pathlib import Path
src,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
original={p.name:p.read_bytes() for p in src.iterdir()}
assert len(original)==344 and digest(original)=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
def replace(s,a,b):
 assert s.count(a)==1,a[:200]
 return s.replace(a,b)
d=(src/'CityAsterionDecoration.swift').read_text()
d=replace(d,'    let matrices:[SIMD4<Float>]\n}', '''    let matrices:[SIMD4<Float>]
    // Snapshot of the original first-visible rail sort. Speculative source
    // work cannot seed the committed sphere before an actual attempt.
    fileprivate let plannedRailSort:CityLandmarkRailSort
}''')
d=replace(d,'    func prepare(_ cam:CityAdvancedChaseFrame,s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil)throws->CityAsterionDecorationFrame {',
 '''    func prepare(_ cam:CityAdvancedChaseFrame,s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil,speculative:Bool=false)throws->CityAsterionDecorationFrame {''')
d=replace(d,'''        let key=try railSort.key(rows:rail,clip:v.glClip)
        return .init(rail:rail,relic:relic,railKey:key,glow:selected,order:order,matrices:matrices)
    }''','''        var planned=railSort
        let key=try planned.key(rows:rail,clip:v.glClip)
        if !speculative{railSort=planned}
        return .init(rail:rail,relic:relic,railKey:key,glow:selected,order:order,matrices:matrices,plannedRailSort:planned)
    }
    // Called only by the actual Stage after revalidating its sole draft.
    func adoptPreplannedRail(_ frame:CityAsterionDecorationFrame){railSort=frame.plannedRailSort}''')
(out/'CityAsterionDecoration.swift').write_text(d)
s=(src/'CityPracticeStage.swift').read_text()
s=replace(s,'        heliosX43Source?.receipt=nil;asterionFrameSource?.receipt=nil', '        heliosX43Source?.receipt=nil;asterionFrameSource?.beginInterval()')
s=replace(s,'extension CityPracticeStage {\n    @MainActor private final class AsterionFrameSource {','''/// One opaque current-interval ticket, not a source or command receipt.
/// Only the same private Stage can obtain or select a complete packet.
struct CityAsterionPreplanTicket:Equatable {
    fileprivate let interval,owner,stage,epoch:UUID
    fileprivate let run:CityStageRun
}
enum CityAsterionPreplanResult {
    case unavailableInterval,observedWithoutPacket,planned(CityAsterionPreplanTicket)
}
extension CityPracticeStage {
    @MainActor private final class AsterionFrameSource {''')
s=replace(s,'        var attempted:UUID?\n        private var air=CityBiomeAir()', '''        var attempted:UUID?
        // At most one immutable CPU packet. No descriptor/target, command
        // buffer, duplicated GPU resources or second camera clock enters
        // either slot. The normal immutable look retains its existing store.
        var draft:CityAsterionScenePacket?
        var selectedPacket:CityAsterionScenePacket?
        private var air=CityBiomeAir()''')
s=replace(s,'        func retire(){receipt=nil;population?.retire();try? camera.retire();try? pose.retire()}', '''        func beginInterval(){receipt=nil;draft=nil;selectedPacket=nil}
        func retire(){beginInterval();population?.retire();try? camera.retire();try? pose.retire()}''')
s=replace(s,'''        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{
            let s=i.readout.snapshot,c=try sample(i,width:width,height:height)
            let palette=c.palette,particles=c.particles,next=c.clock,tide=c.tide''','''        private func build(_ i:CityHeliosRenderIntervalX43,_ c:Sampled,hunt:NativeRelicHunt?,speculative:Bool)throws->CityAsterionSourceFrame{
            let s=i.readout.snapshot
            let palette=c.palette,particles=c.particles,next=c.clock,tide=c.tide''')
s=replace(s,'''population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt),biomeAir:particles''','''population:try population?.prepare(actual,snapshot:s,air:particles,hunt:hunt,speculative:speculative),biomeAir:particles''')
s=replace(s,'''            commit(c);receipt=result
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            materialFrames+=1
            #endif
            return result
        }
    }
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    func observeDrawableInterval''','''            return result
        }
        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{
            let c=try sample(i,width:width,height:height)
            let result=try build(i,c,hunt:hunt,speculative:false)
            commit(c);receipt=result
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            materialFrames+=1
            #endif
            return result
        }
        // Exactly the observe interval even if optional render planning
        // cannot finish. The base camera/sample/acceptance can still fail
        // and must retain the existing failure path. Crucially, a rejected
        // speculative packet is not the reason to halt physics.
        func preplan(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,hunt:NativeRelicHunt?=nil)throws->Bool {
            let c=try sample(i,width:width,height:height)
            guard try camera.withAccepted(c.frame,{_ in true})==true else{throw CityHeliosRenderFailureX43.stale}
            commit(c);receipt=nil;draft=nil;selectedPacket=nil
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            observedFrames+=1
            #endif
            do {
                let f=try build(i,c,hunt:hunt,speculative:true)
                draft=try CityAsterionScenePacket(source:f,mesh:terrain)
                return true
            }catch{
                // Only immutable render decode/cache calculations were
                // attempted after the base observe cut. No rail history
                // commits; do not produce a fake/downgraded render packet.
                draft=nil;return false
            }
        }
        func selectDraft()->CityAsterionSourceFrame? {
            guard let packet=draft,let pop=packet.source.population,
                  population?.adoptPreplanned(pop)==true else{return nil}
            draft=nil;selectedPacket=packet;receipt=packet.source
            #if HIGHWAY_CITY_STAGE_HOST_ONLY
            observedFrames-=1;materialFrames+=1
            #endif
            return packet.source
        }
        func dropDraft(){draft=nil}
        func takeSelected(_ f:CityAsterionSourceFrame)->CityAsterionScenePacket? {
            guard let p=selectedPacket,p.source.sourceID==f.sourceID else{return nil}
            selectedPacket=nil;return p
        }
    }
    #if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW
    func observeDrawableInterval''')
s=replace(s,'''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{
        guard live(receipt.interval.run) else{return false}
        return asterionSceneCurrent(receipt)
    }
    private func asterionSceneCurrent(_ receipt:CityAsterionSourceFrame)->Bool{
        guard phase == .running,run==receipt.interval.run,let source=asterionFrameSource,source.id==receipt.owner,
              source.receipt?.interval.id==receipt.interval.id,receipt.interval.stageID==stageID,''','''    /// Consume exactly the same real callback once. This method cannot
    /// admit a frame, touch a target or change the driver's pending proof.
    func preplanAsterionInterval(run request:CityStageRun,width:Int,height:Int)throws->CityAsterionPreplanResult{
        guard live(request),let source=asterionFrameSource,let i=heliosX43Interval,source.run==request,
              i.run==request,i.stageID==stageID,i.epoch==epoch,i.readout==readout else{return .unavailableInterval}
        heliosX43Interval=nil
        acceptingFrame=true;defer{acceptingFrame=false}
        do{
            #if HIGHWAY_CITY_EXPANDED_RELICS
            let ready=try source.preplan(i,width:width,height:height,hunt:relicProgress?.visualHunt)
            #else
            let ready=try source.preplan(i,width:width,height:height)
            #endif
            guard ready,let packet=source.draft,asterionFrameCurrent(packet.source,source:source) else{source.dropDraft();return .observedWithoutPacket}
            return .planned(.init(interval:i.id,owner:source.id,stage:stageID,epoch:epoch,run:request))
        }catch{x43DropSource();throw error}
    }
    /// Coordinator must already have consumed the actual terminal for the
    /// last flight AND admitted cadence. It cannot use an old draft after
    /// any new callback (even zero ticks), epoch/focus or changed extent.
    /// This selects a CPU packet; the existing attempt/present proof remain
    /// the only path to a physical command. No new proof or authority.
    func selectAsterionPreplan(_ ticket:CityAsterionPreplanTicket,width:Int,height:Int)->CityAsterionSourceFrame?{
        guard live(ticket.run),let source=asterionFrameSource,source.id==ticket.owner,
              ticket.stage==stageID,ticket.epoch==epoch,let p=source.draft,
              p.source.sourceID==ticket.interval else{return nil}
        acceptingFrame=true;defer{acceptingFrame=false}
        guard p.source.camera.width==width,p.source.camera.height==height,
              asterionFrameCurrent(p.source,source:source) else{source.dropDraft();return nil}
        return source.selectDraft()
    }
    // A foreign/stale cancellation cannot clear the next candidate.
    func dropAsterionPreplan(_ ticket:CityAsterionPreplanTicket)->Bool {
        guard live(ticket.run),let source=asterionFrameSource,source.id==ticket.owner,
              ticket.stage==stageID,ticket.epoch==epoch,source.draft?.source.sourceID==ticket.interval else{return false}
        source.dropDraft();return true
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Source-only inspection; no current frame or drawable authority.
    func preplanForHost(_ ticket:CityAsterionPreplanTicket)->CityAsterionScenePacket?{
        guard live(ticket.run),let source=asterionFrameSource,source.id==ticket.owner,
              ticket.stage==stageID,ticket.epoch==epoch,let draft=source.draft,draft.source.sourceID==ticket.interval else{return nil}
        return draft
    }
    #endif
    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{
        guard live(receipt.interval.run) else{return false}
        return asterionSceneCurrent(receipt)
    }
    private func asterionSceneCurrent(_ receipt:CityAsterionSourceFrame)->Bool{
        guard let source=asterionFrameSource,source.receipt?.interval.id==receipt.interval.id else{return false}
        return asterionFrameCurrent(receipt,source:source)
    }
    private func asterionFrameCurrent(_ receipt:CityAsterionSourceFrame,source:AsterionFrameSource)->Bool{
        guard phase == .running,run==receipt.interval.run,asterionFrameSource===source,source.id==receipt.owner,
              receipt.interval.stageID==stageID,''')
s=replace(s,'        let packet=try CityAsterionScenePacket(source:receipt,mesh:source.terrain)\n        let result=try pop.withTraffic(receipt.population?.traffic)',
'''        let packet=try source.takeSelected(receipt) ?? CityAsterionScenePacket(source:receipt,mesh:source.terrain)
        let result=try pop.withTraffic(receipt.population?.traffic)''')
s=replace(s,'''    func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil)throws->CityAsterionPopulationFrame {''',
'''    func adoptPreplanned(_ frame:CityAsterionPopulationFrame)->Bool {
        guard current(frame),(decor==nil)==(frame.decoration==nil) else{return false}
        if let d=frame.decoration{decor?.adoptPreplannedRail(d)}
        return true
    }
    func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil,speculative:Bool=false)throws->CityAsterionPopulationFrame {''')
s=replace(s,'''decoration:try decor?.prepare(camera,s:s,air:air,hunt:hunt))''',
'''decoration:try decor?.prepare(camera,s:s,air:air,hunt:hunt,speculative:speculative))''')
# Actual consumer forwarding statements remain private to its existing Stage.
s=replace(s,'''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{stage.acceptsAsterionSource(receipt)}''',
'''    func acceptsAsterionSource(_ receipt:CityAsterionSourceFrame)->Bool{stage.acceptsAsterionSource(receipt)}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    func preplanAsterionHost(run:CityStageRun,width:Int,height:Int)throws->CityAsterionPreplanResult {
        guard gate == .physicalQualificationOnly,activeRun==run else{return .unavailableInterval}
        return try stage.preplanAsterionInterval(run:run,width:width,height:height)
    }
    func selectAsterionHost(_ ticket:CityAsterionPreplanTicket,width:Int,height:Int)->CityAsterionSourceFrame?{
        guard gate == .physicalQualificationOnly,activeRun==ticket.run else{return nil}
        return stage.selectAsterionPreplan(ticket,width:width,height:height)
    }
    func dropAsterionHost(_ ticket:CityAsterionPreplanTicket)->Bool{
        stage.dropAsterionPreplan(ticket)
    }
    func inspectAsterionPreplanHost(_ ticket:CityAsterionPreplanTicket)->CityAsterionScenePacket?{
        stage.preplanForHost(ticket)
    }
    #endif''')
(out/'CityPracticeStage.swift').write_text(s)
for n in ('CityPracticeStage.swift','CityAsterionDecoration.swift'):
 original[n]=(out/n).read_bytes()
 print(n,hashlib.sha256(original[n]).hexdigest())
print("candidate graph",digest(original))
