"""One real Native Lab candidate: the qualified street pass, garage orbit,
startup repair and measured admission optimization; unchanged physical scope."""
import sys
from pathlib import Path
import overlay
HERE=Path(__file__).resolve().parent
STREET='5c7be17f4bb6a065b19b71428b6425a760f6d2c3d299eb0e1fb909bc126d93ca'
LEGACY='b3fa55e73742d77009774d27cdc47741f55e033526995dad7ab2ecdcf0502500'
def edit(s,a,b):return overlay.edit(s,a,b)
def transform(street,fast):
 overlay.need(len(street)==295 and overlay.digest(street)==STREET,'qualified 295 graph')
 overlay.need(len(fast)==286 and overlay.digest(fast)==LEGACY,'measured optimization graph')
 out=dict(street);n='CityAdvancedViewAdmission.swift'
 overlay.need(overlay.sha(out[n])=='3f9b5d77cbbc477e9c0a399124f670033a17aa03ee236b1d307c057f0749ce47','same actual owner')
 out[n]=fast[n]
 # Independently qualified Build40 startup focus; keep both existing
 # compiled-out relic-only insertions, no changes to any other root logic.
 n='UnifiedNativeModeApplication.swift';old=out[n].decode();s=fast[n].decode()
 for a,b in [('    // Candidate only; existing product/IPA keeps this flag OFF until the','    private var settingsAdmission='),
             ('                    #if HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE','                    #if HIGHWAY_CITY_HELIOS_X42_BINDING_DIAGNOSTIC')]:
  fragment=old[old.index(a):old.index(b,old.index(a))]
  s=edit(s,b,fragment+b)
 out[n]=s.encode();out['NativeMenuSceneFocus.swift']=fast['NativeMenuSceneFocus.swift']
 # Use the actual authenticated original 324-district visual pack in the
 # already qualified shared pass. Required package resource: no silent
 # missing asset fallback, duplicate GPU owner, or physical scope widening.
 n='CityPracticeStageAdapter.swift';s=out[n].decode()
 s=edit(s,'    private var liveLandmarks:CityLandmarksMetal.Assets?','    private var liveLandmarks:CityLandmarksMetal.Assets?\n    private var originalStreet:CityX44StreetPlacements?')
 s=edit(s,'        preview=resource','''        guard let root=bundle.resourceURL else{throw Failure.unavailableResources}
        originalStreet=try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements",isDirectory:true))
        preview=resource''')
 s=edit(s,'populationLibraries:preview.populationLibraries,landmarkAssets:liveLandmarks,','populationLibraries:preview.populationLibraries,landmarkAssets:liveLandmarks,streetPlacements:originalStreet,')
 s=edit(s,'preview==nil && !uploadReady','preview==nil && originalStreet==nil && !uploadReady')
 s=edit(s,'preview=nil;liveLandmarks=nil;uploadReady=false','preview=nil;liveLandmarks=nil;originalStreet=nil;uploadReady=false')
 out[n]=s.encode()
 n='CityModeStageController.swift';s=out[n].decode()
 s=edit(s,'    private var diagnostics=CityX33PreviewDiagnostics()','    private var diagnostics=CityX33PreviewDiagnostics()\n    private var cityResources=CityResourceTrace()')
 s=edit(s,'        if capturePacing {diagnostics.pacingEnter(at:CACurrentMediaTime(),pending:adapter.pacingPending)}','''        if capturePacing {
            let time=CACurrentMediaTime()
            cityResources.observe(at:time){NativePracticeDeviceSampler.sample(device:adapter.surface.metalLayer.device)}
            diagnostics.pacingEnter(at:time,pending:adapter.pacingPending)
        }''')
 s=edit(s,'''        if diagnostics.recording {diagnostics.stop(performance:performance)}
        else {unifiedReportCopied=false;diagnostics.start(sourceRevision:build.sourceRevision,version:build.version,build:build.build)}''','''        if diagnostics.recording {
            sampleCityResources(force:true);cityResources.stop()
            diagnostics.stop(performance:performance)
        } else {
            unifiedReportCopied=false
            cityResources.begin(at:CACurrentMediaTime());sampleCityResources(force:true)
            diagnostics.start(sourceRevision:build.sourceRevision,version:build.version,build:build.build)
        }''')
 s=edit(s,'    @objc private func copyDiagnosticsLog() {','''    private func sampleCityResources(force:Bool) {
        let device=adapter?.surface.metalLayer.device
        cityResources.observe(at:CACurrentMediaTime(),force:force){NativePracticeDeviceSampler.sample(device:device)}
    }
    @objc private func copyDiagnosticsLog() {''')
 s=edit(s,'            if diagnostics.recording {diagnostics.stop(performance:performance)}','''            if diagnostics.recording {
                sampleCityResources(force:true);cityResources.stop()
                diagnostics.stop(performance:performance)
            }''')
 s=edit(s,'                augmented["cityStartup"]=startup','''                augmented["cityStartup"]=startup
                if cityResources.totalSamples>0,
                    let bytes=try? JSONEncoder().encode(cityResources),
                    let v=try? JSONSerialization.jsonObject(with:bytes) {augmented["cityResources"]=v}
                if let size=adapter?.surface.metalLayer.drawableSize {
                    augmented["cityRenderExtent"]=["width":Int(size.width),"height":Int(size.height)]
                }
                augmented["cityStreetCatalogue"]="original-324-district-visual"
                augmented["cityPhysicalScope"]="bounded-four-tile-clear-chase"''')
 out[n]=s.encode();out['CityResourceTrace.swift']=(HERE/'CityResourceTrace.swift').read_bytes()
 # Distinguish new diagnostic export provenance from historical captures.
 n='CanyonModeStageController.swift';s=out[n].decode()
 s=edit(s,'let version,build,exportSourceRevision:String;let reports:[NativePracticeReport]}','let version,build,exportSourceRevision:String;let currentSourceReports,historicalReports:Int;let reports:[NativePracticeReport]}')
 s=edit(s,'let envelope=UnifiedPracticeCopy(version:build.version,build:build.build,exportSourceRevision:build.sourceRevision,reports:archive.reports)','''let current=archive.reports.filter{$0.sourceRevision==build.sourceRevision}.count
                let envelope=UnifiedPracticeCopy(version:build.version,build:build.build,exportSourceRevision:build.sourceRevision,
                    currentSourceReports:current,historicalReports:archive.reports.count-current,reports:archive.reports)''')
 s=edit(s,'''                self.copyModeLog.setTitle("Copied",for:.normal)
                UIAccessibility.post(notification:.announcement,argument:"Native Downhill log copied")''','''                self.copyModeLog.setTitle(current==0 ? "Old log":"Copied",for:.normal)
                UIAccessibility.post(notification:.announcement,argument:current==0
                    ? "Historical log copied. Start diagnostics for a new capture."
                    : "Native Downhill log copied")''')
 out[n]=s.encode()
 return out
if __name__=='__main__':
 street,fast,dest=map(lambda p:Path(p).resolve(),sys.argv[1:]);overlay.need(not dest.exists(),'fresh destination')
 load=lambda p:{f.name:f.read_bytes() for f in p.iterdir()}
 out=transform(load(street),load(fast));dest.mkdir()
 for n,b in out.items():(dest/n).write_bytes(b)
 print('ASHLEY_CITY_PLAYABLE_PRODUCT_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+overlay.digest(out)+' fullStreet=true expandedPhysics=false physicalDevice=false')
