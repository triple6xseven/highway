"""Exact X35 generated shell owner pins; additive conditional diagnostic only."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
src=Path(sys.argv[1]);out=Path(sys.argv[2])
def sha(b):return sha256(b).hexdigest()
pins={
'CityModeStageController.swift':'2a374682a0328edc2e97cd3f72c3b84da0daba31b90769901984ff89351ca620',
'UnifiedNativeModeApplication.swift':'3687b7a1d6a7a60de727cd2dad2db6ca6fa3c60c95b6fa05f0ca9509eae779e6'
}
def read(name):
    b=(src/name).read_bytes()
    if sha(b)!=pins[name]:raise ValueError("unreviewed shell owner "+name)
    return b.decode()
def change(s,a,b):
    if s.count(a)!=1:raise ValueError("missing or duplicate shell anchor "+a[:80])
    return s.replace(a,b,1)
a=read('CityModeStageController.swift')
a=change(a,'    private var adapter: CityPracticeStageAdapter?',
'''    private var adapter: CityPracticeStageAdapter?
    #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
    private var heliosRequest:CityHeliosDiagnosticRequestX42 = .none
    private var heliosBinding:CityHeliosProductBindingX42?
    private var heliosControls:NativeArrowTouchSurface?
    private var heliosLayout=false,heliosProbeFailed=false
    #endif''')
a=change(a,'        guard let device = MTLCreateSystemDefaultDevice()',
'''        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        if heliosRequested {openHeliosDiagnostic();return}
        #endif
        guard let device = MTLCreateSystemDefaultDevice()''')
a=change(a,'        super.viewDidLayoutSubviews()\n        guard !closing, let adapter',
'''        super.viewDidLayoutSubviews()
        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        if heliosRequested {if !closing{certifyHeliosControls()};return}
        #endif
        guard !closing, let adapter''')
a=change(a,'        adapter?.setFocused(value)\n',
'''        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        if heliosRequested {
            heliosBinding?.setFocused(heliosActualFocus)
            if isViewLoaded {view.setNeedsLayout();renderedHeliosDiagnostic()}
            return
        }
        #endif
        adapter?.setFocused(value)
''')
a=change(a,'    @objc private func toggleRun() {\n',
'''    @objc private func toggleRun() {
        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        if heliosRequested {probeHeliosResume();return}
        #endif
''')
a=change(a,'    private func renderedStatus() {\n',
'''    private func renderedStatus() {
        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        if heliosRequested {renderedHeliosDiagnostic();return}
        #endif
''')
# The existing HUD, diagnostic schema/copy behavior and all performance
# measurements remain the same for the ordinary City.
a=change(a,'        let status:String\n        if let adapter {',
'''        var status:String
        if let adapter {''')
a=change(a,'        } else {status="No scene"}\n        let log=',
'''        } else {status="No scene"}
        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        if heliosRequested {
            switch heliosRequest {
            case .none:break
            case .rejected:status="Helios invalid"
            case .route(let route):
                let detail=heliosProbeFailed ? " blocked":heliosBinding==nil ? " assets missing":heliosBinding?.attachmentConfirmed != true ? " touch detached":" renderer gated"
                status="Helios "+String(route.sourceTileID)+detail
            }
        }
        #endif
        let log=''')
# The actual existing sole mode owner receives completion only after a
# successful real binding retirement or the diagnostic never opened.
a=change(a,'            self.unifiedRetirement=nil\n            done(.drained(',
'''            #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
            guard self.heliosBinding==nil,self.heliosControls==nil else{return}
            #endif
            self.unifiedRetirement=nil
            done(.drained(''')
a=change(a,'        guard let adapter else { release(); return }\n',
'''        #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
        if heliosRequested {retireHeliosDiagnostic(release:release);return}
        #endif
        guard let adapter else { release(); return }
''')
a=change(a,'    private func finishRetirement(_ receipt: CityStageDrainReceipt) {',
         (q/'CityControllerMethods.swift.txt').read_text()+'\n    private func finishRetirement(_ receipt: CityStageDrainReceipt) {')
b=read('UnifiedNativeModeApplication.swift')
b=change(b,'                    let city=CityDevController();city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city',
'''                    let city=CityDevController()
                    #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC
                    city.configureHeliosDiagnostic(CityHeliosDiagnosticRequestX42.parse(ProcessInfo.processInfo.arguments))
                    #endif
                    city.onUnifiedReturn={[weak self] in self?.requestReturn(lease)};controller=city''')
out.mkdir(parents=True,exist_ok=True)
for name,value in [('CityModeStageController.swift',a),('UnifiedNativeModeApplication.swift',b)]:
    path=out/name
    with path.open('x') as f:f.write(value)
    print(name,sha(path.read_bytes()),path.stat().st_size)
