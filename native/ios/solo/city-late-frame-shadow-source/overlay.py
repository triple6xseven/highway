#!/usr/bin/env python3
"""Add a compile-flagged read-only pacing observer to exact selected58-R2 or health/send59 controller.
Do not install in product or merge a different controller without review.
"""
from pathlib import Path
import hashlib,sys,difflib
BASES={'11ae8e56d631c5f69dc26c22b021747c612797001eeec781f7866fb76178bedf':'selected58r2','97e2016bcb66ef4bc784e86c206296031fbf71e4ef180a3c6a53df2380302027':'health-send59'}
P='HIGHWAY_CITY_SINGLE_FLIGHT_SHADOW'
# Insertions only (controller logic identical when flag disabled).
ROWS=[
('    private var commandLatency=CityCommandLatency()\n', '''    private var lateShadow=CityLateFrameShadow<CityStageRun,CityStageCommandIdentity>()
'''),
('    private func pause(_ message:String){\n', '''        lateShadow.cut()
'''),
('            drawCadence.reset();budget = .init();drawableWait.reset();commandLatency.reset();observedCommand=nil;lastPresentedTick=nil;metrics.phase(running:true);diagnostics.phase(.running)\n','''            lateShadow.begin(run)
'''),
('                let busy=proof.pending != nil\n','''                // Copy only. The real busy/rate gate below stays unchanged.
                var cadenceShadow=drawCadence
                lateShadow.callback(run:run,tick:step.readout.snapshot.ticks,busy:proof.pending,
                    timestamp:d.timestamp,target:d.targetTimestamp,beforeSource:CACurrentMediaTime(),
                    due:cadenceShadow.permit(at:d.timestamp),enabled:drawCadence.rate != .fps30)
'''),
('                    guard try session.observeDrawableInterval(run:run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}\n','''                    lateShadow.actualObserve(run:run,start:shadowObserveStart,end:CACurrentMediaTime())
'''),
('            let started=CACurrentMediaTime()\n','''            lateShadow.renderStart(run:run,time:started)
'''),
('            guard let f=try session.prepareAsterionSource(run:run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}\n','''            let shadowSourceReady=CACurrentMediaTime()
'''),
('            submitted.command.present(submitted.drawable);submitted.command.commit()\n','''            lateShadow.submitted(run:run,command:i,driving:!first)
            lateShadow.actualEncode(run:run,start:started,sourceReady:shadowSourceReady,committed:CACurrentMediaTime(),first:first)
'''),
('        if result.matched{\n','''            let shadowLive = !closing && actualFocus && layout != nil && configuredExtent==layout?.extent && gpuID==event.identity.ownerID && proof.canDrive && session?.activeRun==proof.run
            lateShadow.terminal(run:shadowLive ? session?.activeRun:nil,tick:shadowLive ? session?.readout.snapshot.ticks:nil,
                                command:event.identity,success:event.completed,consumed:consumedAt)
'''),
('        let actualBudget=budget,tail=metrics.exportTail(),wait=drawableWait.export(),latency=commandLatency.export()\n','''        let shadowReport=lateShadow.report()
'''),
('            if let bytes=try? JSONEncoder().encode(latency),let obj=try? JSONSerialization.jsonObject(with:bytes){report["commandLatencyLastRun"]=obj}\n','''            if let bytes=try? JSONEncoder().encode(shadowReport),let obj=try? JSONSerialization.jsonObject(with:bytes){report["singleFlightShadowLastRun"]=obj}
'''),
('        closing=true;revokeMap();retirement=completion;link?.invalidate();link=nil;stopAudio();proof.stop()\n','''        lateShadow.cut()
'''),
]
PRE=('                    guard try session.observeDrawableInterval(run:run,width:layout.extent.width,height:layout.extent.height)else{throw CityHeliosRenderFailureX43.stale}\n','''                    let shadowObserveStart=CACurrentMediaTime()
''')
def insert(s,anchor,fragment,before=False):
 # started occurs in nested drawable closure, so match complete lines only.
 assert s.splitlines(keepends=True).count(anchor)==1,anchor
 indent=anchor[:len(anchor)-len(anchor.lstrip())]
 # anchors opening scopes must enter one extra indent.
 if anchor in ('    private func pause(_ message:String){\n','        if result.matched{\n'):indent+='    '
 block=f'{indent}#if {P}\n{fragment}{indent}#endif\n'
 return s.replace('\n'+anchor,'\n'+(block+anchor if before else anchor+block),1)
def main():
 b=Path(sys.argv[1]).read_bytes()
 base=hashlib.sha256(b).hexdigest()
 assert base in BASES,'unrecognized controller bytes'
 label=BASES[base]
 o=b.decode();s=o
 for a,f in ROWS:s=insert(s,a,f)
 s=insert(s,*PRE,before=True)
 # Strip only inserted, nonnested flag blocks with a line scanner.
 keep=[];drop=False
 for line in s.splitlines(keepends=True):
  if line.strip()=='#if '+P:
   assert not drop;drop=True
  elif drop and line.strip()=='#endif':drop=False
  elif not drop:keep.append(line)
 assert not drop and ''.join(keep)==o
 out=Path(sys.argv[2]);out.write_text(s)
 print('BASE',label,base,'SHADOW_OWNER',hashlib.sha256(out.read_bytes()).hexdigest())
 print('FLAG_OFF_EXACT_SOURCE',len(ROWS)+1,'insertions; unchanged Stage, driver, drawable, frame grants; no product activation.')
 patch=out.with_suffix('.patch')
 patch.write_text(''.join(difflib.unified_diff(o.splitlines(True),s.splitlines(True),fromfile=label+'/CityAsterionProductController.swift',tofile='single-flight-shadow/CityAsterionProductController.swift')))
if __name__=='__main__':main()
