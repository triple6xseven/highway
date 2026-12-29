"""Exact X41 Stage (plain host or populated product) additive X43 source seam."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
src=Path(sys.argv[1]);out=Path(sys.argv[2]);raw=src.read_bytes()
pin=sha256(raw).hexdigest()
plain='22a274dc54d616121c2dec4f425a4e56866b91ec369144233b3fddeb982e08cb'
populated='ef17325d71a6f6908c3fb23e8c0c6d78ffdedee54d3ae9c0446210a5b578b554'
if pin not in (plain,populated):raise ValueError('unreviewed exact X41 Stage')
s=raw.decode()
def change(a,b):
    global s
    if s.count(a)!=1:raise ValueError('missing or duplicate Stage anchor '+a[:80])
    s=s.replace(a,b,1)
change('    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?','''    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?
    private var heliosX43Source:HeliosSourceX43?
    private var heliosX43Interval:CityHeliosRenderIntervalX43?
    private var heliosX43Offered=false,heliosX43SeenInterval=false''')
change('        heliosAdmission=nil;raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()',
       '        x43DropSource();heliosX43Offered=false;heliosX43SeenInterval=false\n        heliosAdmission=nil;raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()')
change('        guard live(request) else{return nil}\n        guard seconds.isFinite,seconds>=0,seconds<=Self.maxCallbackGap else {',
       '        guard live(request) else{return nil}\n        x43BeginInterval()\n        guard seconds.isFinite,seconds>=0,seconds<=Self.maxCallbackGap else {')
change('        if done>0 {invalidateStageFrame()}\n        return .init(due:due,committed:done,discarded:0,readout:readout)',
       '        if done>0 {invalidateStageFrame()}\n        x43RecordInterval(seconds:seconds,run:request)\n        return .init(due:due,committed:done,discarded:0,readout:readout)')
if pin==populated:
    # Preserve the actual Stage-private queue, pending slot, encoder, final
    # source check and commit. Share only exact once-claimed target preflight.
    change('''        do{acceptingFrame=true;defer{acceptingFrame=false}
           guard let got=layer.nextDrawable()else{throw CityStageError.drawableUnavailable};drawable=got}''',
'''        do {
            drawable=try CityHeliosTargetAttemptX43.acquire(current:{self.x33CurrentView(frame,source:source) && self.pendingMetal==nil},next:{
                self.acceptingFrame=true;defer{self.acceptingFrame=false}
                return layer.nextDrawable()
            })
        }catch CityHeliosRenderFailureX43.drawableUnavailable{throw CityStageError.drawableUnavailable}
         catch{throw CityStageError.staleSubmission}''')
s+='\n'+(q/'StageBridge.swift.txt').read_text()
with out.open('x') as f:f.write(s)
print('X43 Stage',pin,sha256(out.read_bytes()).hexdigest())
