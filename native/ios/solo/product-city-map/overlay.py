"""One map overlay on the actual frozen Expanded City owner."""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a'
def digest(files):return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('map owner seam drift: '+a)
 return s.replace(a,b,1)
def transform(files):
 if len(files)!=311 or digest(files)!=BASE:raise ValueError('exact Garage46 source graph required')
 out=dict(files);n='CityAsterionProductController.swift';s=out[n].decode()
 for a,b in [
 ('    private let controls=NativeArrowTouchSurface(frame:.zero)', '''    private let controls=NativeArrowTouchSurface(frame:.zero)
    private var mapAdmission=NativeCityMapAdmission()
    private var mapOverlay:NativeCityMapOverlay?
    private let mapButton=UIButton(type:.system)'''),
 ('guard actualFocus,attached,layout != nil,let session,session.activeRun==nil,proof.pending==nil,!uploadPending,','guard mapAdmission.ticket==nil,mapOverlay==nil,actualFocus,attached,layout != nil,let session,session.activeRun==nil,proof.pending==nil,!uploadPending,'),
 ('(reset,"Restart","city.expanded.restart",#selector(restart)),(record,"Record"', '(reset,"Restart","city.expanded.restart",#selector(restart)),(mapButton,"Map","city.expanded.map",#selector(openMap)),(record,"Record"'),
 ('play.isEnabled=false;reset.isEnabled=false;recover.isEnabled=false','play.isEnabled=false;reset.isEnabled=false;recover.isEnabled=false;mapButton.isEnabled=false'),
 ('        guard !closing,let surface,let session,let queue,attached else{return}', '        guard !closing,mapAdmission.ticket==nil,mapOverlay==nil,let surface,let session,let queue,attached else{return}'),
 ('        pause("Orientation changed")','        revokeMap();pause("Orientation changed")'),
 ('if !value{initialRequested=false;pause("Paused · focus lost")}', 'if !value{initialRequested=false;revokeMap();pause("Paused · focus lost")}'),
 ('    @objc private func toggle(){\n        initialRequested=false','    @objc private func toggle(){\n        guard mapAdmission.ticket==nil else{return}\n        initialRequested=false'),
 ('        guard let session,let run=session.activeRun,proof.canDrive,proof.pending==nil else{return}', '        guard mapAdmission.ticket==nil,let session,let run=session.activeRun,proof.canDrive,proof.pending==nil else{return}'),
 ('        guard let session,session.activeRun==nil,proof.pending==nil,!uploadPending,actualFocus else{return}', '        guard mapAdmission.ticket==nil,let session,session.activeRun==nil,proof.pending==nil,!uploadPending,actualFocus else{return}'),
 ('    @objc private func toggleRecording(){\n        guard proof.pending==nil else{return}', '    @objc private func toggleRecording(){\n        guard mapAdmission.ticket==nil,proof.pending==nil else{return}'),
 ('    @objc private func copyReport(){\n        let perf=', '    @objc private func copyReport(){\n        guard mapAdmission.ticket==nil else{return}\n        let perf='),
 ('    @objc private func returnModes(){onUnifiedReturn?()}', '''    @objc private func openMap(){
        guard actualFocus,!uploadPending,mapOverlay==nil,mapAdmission.ticket==nil,let session else{return}
        initialRequested=false
        // Explicit map action stops the live clock, revokes driving input
        // and audio. A pending Metal frame may drain normally; the map
        // does not change or allocate render surfaces.
        pause("Map · Paused")
        guard session.activeRun==nil,session.readout.phase != .retired,
              let atlas=NativeCityMapAtlas.shared else{notice="City map unavailable";refresh();return}
        let readout=session.readout,b=readout.snapshot.pose.body
        guard let frozen=try? NativeCityMapSnapshot(x:b.x,z:b.z,azimuth:b.azimuth,tick:readout.snapshot.ticks,
                sealed:CityTileGrid.qualifiedAsterionX44IDs,resident:readout.physicsTileIDs,atlas:atlas),
              let ticket=mapAdmission.begin(focused:actualFocus,paused:session.activeRun==nil) else{
            notice="City map unavailable · paused";refresh();return
        }
        let panel=NativeCityMapOverlay(atlas:atlas,snapshot:frozen,interfaceScale:scale.factor,onClose:{[weak self] in self?.closeMap(ticket)})
        mapOverlay=panel;panel.frame=view.bounds;panel.autoresizingMask=[.flexibleWidth,.flexibleHeight]
        hud.accessibilityElementsHidden=true;controls.accessibilityElementsHidden=true
        view.addSubview(panel);view.bringSubviewToFront(panel)
        UIAccessibility.post(notification:.screenChanged,argument:panel)
        refresh()
    }
    private func closeMap(_ ticket:UUID){
        guard mapAdmission.close(ticket)else{return}
        removeMap()
        if case .paused = session?.readout.phase,session?.readout.phase != .paused(.materialUnavailable){notice="Map closed · Resume"}
        else{notice="Map closed · Restart required"}
        view.setNeedsLayout();refresh()
    }
    private func removeMap(){
        mapOverlay?.removeFromSuperview();mapOverlay=nil
        hud.accessibilityElementsHidden=false;controls.accessibilityElementsHidden=false
    }
    private func revokeMap(){mapAdmission.revoke();removeMap()}
    @objc private func returnModes(){guard mapAdmission.ticket==nil else{return};onUnifiedReturn?()}'''),
 ('        play.isEnabled=run != nil || canStart','        mapButton.isEnabled=actualFocus && session != nil && !uploadPending && mapAdmission.ticket==nil\n        play.isEnabled=mapAdmission.ticket==nil && (run != nil || canStart)'),
 ('        reset.isEnabled=session != nil && run==nil && proof.pending==nil && !uploadPending && actualFocus','        reset.isEnabled=mapAdmission.ticket==nil && session != nil && run==nil && proof.pending==nil && !uploadPending && actualFocus'),
 ('        recover.isEnabled=run != nil && proof.canDrive && proof.pending==nil','        recover.isEnabled=mapAdmission.ticket==nil && run != nil && proof.canDrive && proof.pending==nil'),
 ('closing=true;retirement=completion;link?.invalidate();link=nil;stopAudio();proof.stop()', 'closing=true;revokeMap();retirement=completion;link?.invalidate();link=nil;stopAudio();proof.stop()')
 ]:s=edit(s,a,b)
 out[n]=s.encode()
 for n in ('NativeCityMap.swift','NativeCityMapSource.generated.swift','NativeCityMapOverlay.swift'):out[n]=(HERE/n).read_bytes()
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:])
 if b.exists():raise ValueError('fresh output required')
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_MAP_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' changedOwner=1 noPhysicsChanges=true')
