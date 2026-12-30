"""Post-build43 expanded City collection; old owner and package stay pinned."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='122e76d6f1c6fe5a4cfc46a876f901eac2c401f727ad494de7acca24023c3bb5'
FLAG='HIGHWAY_CITY_EXPANDED_RELICS'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def need(v,m):
 if not v:raise ValueError(m)
def edit(s,a,b):
 need(s.count(a)==1,'seam '+a);return s.replace(a,b,1)
def transform(out):
 need(len(out)==309 and digest(out)==BASE,'exact delivered Build43 source')
 out=dict(out)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityPracticeStage.swift',[
 ('    private var run:CityStageRun?\n    private var epoch=UUID()', '''    #if HIGHWAY_CITY_EXPANDED_RELICS
    fileprivate func installExpandedRelicProgress(_ progress:NativeCityRelicProgress)->Bool {
        guard relicProgress==nil,recoveryResources?.archive.scope == .qualifiedAsterionX44,
              phase == .paused(.initial),session.paused,session.snapshot.ticks==0,!acceptingFrame else{return false}
        relicProgress=progress;return true
    }
    #endif
    private var run:CityStageRun?
    private var epoch=UUID()'''),
 ('    func beginDrawablePreview()throws->CityStageRun {','''    #if HIGHWAY_CITY_EXPANDED_RELICS
    func installExpandedRelicProgress(_ progress:NativeCityRelicProgress)->Bool {
        guard gate == .asterionDrawablePreview,!closed,run==nil else{return false}
        return stage.installExpandedRelicProgress(progress)
    }
    var expandedRelicStatus:NativeCityRelicProgress.Status? {stage.relicStatus}
    #endif
    func beginDrawablePreview()throws->CityStageRun {'''),
 ('        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,draw:Bool=true)throws->CityAsterionSourceFrame{',
  '        func prepare(_ i:CityHeliosRenderIntervalX43,width:Int,height:Int,draw:Bool=true,hunt:NativeRelicHunt?=nil)throws->CityAsterionSourceFrame{'),
 ('population?.prepare(actual,snapshot:s,air:particles):nil','population?.prepare(actual,snapshot:s,air:particles,hunt:hunt):nil'),
 ('        do{\n            let result=try source.prepare(i,width:width,height:height)\n            guard result.camera.pose.physicalOwner', '''        do{
            #if HIGHWAY_CITY_EXPANDED_RELICS
            let result=try source.prepare(i,width:width,height:height,hunt:relicProgress?.visualHunt)
            #else
            let result=try source.prepare(i,width:width,height:height)
            #endif
            guard result.camera.pose.physicalOwner'''),
 ('func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?)throws->CityAsterionPopulationFrame',
  'func prepare(_ camera:CityAdvancedChaseFrame,snapshot s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil)throws->CityAsterionPopulationFrame'),
 ('decor?.prepare(camera,s:s,air:air))','decor?.prepare(camera,s:s,air:air,hunt:hunt))')])
 patch('CityAsterionDecoration.swift',[
 ('func prepare(_ cam:CityAdvancedChaseFrame,s:CitySessionSnapshot,air:CityBiomeAir.Sample?)throws->CityAsterionDecorationFrame',
  'func prepare(_ cam:CityAdvancedChaseFrame,s:CitySessionSnapshot,air:CityBiomeAir.Sample?,hunt:NativeRelicHunt?=nil)throws->CityAsterionDecorationFrame'),
 ('planes:i.planes,hunt:assets.hunt)','planes:i.planes,hunt:hunt ?? assets.hunt)')])
 patch('UnifiedNativeModeApplication.swift',[
 ('    #if HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE\n    private lazy var localRelics:',
  '    #if HIGHWAY_CITY_LIVE_RELIC_LEDGER_CANDIDATE || HIGHWAY_CITY_EXPANDED_RELICS\n    private lazy var localRelics:'),
 ('                    let city=CityAsterionProductController(preferences:preferences,audio:preferences.permitsAudio(driveAudio))',
  '''                    let city=CityAsterionProductController(preferences:preferences,audio:preferences.permitsAudio(driveAudio))
                    #if HIGHWAY_CITY_EXPANDED_RELICS
                    city.localRelicProgress=localRelics
                    #endif''')])
 patch('CityAsterionProductController.swift',[
 ('    var onUnifiedReturn:(()->Void)?','''    var onUnifiedReturn:(()->Void)?
    #if HIGHWAY_CITY_EXPANDED_RELICS
    var localRelicProgress:NativeCityRelicProgress?
    #endif'''),
 ('            queue=q;resources=r;session=s','''            #if HIGHWAY_CITY_EXPANDED_RELICS
            if let progress=localRelicProgress {
                guard s.installExpandedRelicProgress(progress)else{throw CityHeliosProductSession.Failure.invalidStage}
            }
            #endif
            queue=q;resources=r;session=s'''),
 ('        play.setTitle(run != nil ? "Pause"', '''        #if HIGHWAY_CITY_EXPANDED_RELICS
        if let status=session?.expandedRelicStatus {label.text=(label.text ?? "")+" · "+status.label}
        #endif
        play.setTitle(run != nil ? "Pause"'''),
 ('        session=nil;resources=nil;gpu=nil;', '''        #if HIGHWAY_CITY_EXPANDED_RELICS
        localRelicProgress=nil
        #endif
        session=nil;resources=nil;gpu=nil;''')])
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);need(not b.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in result.items():(b/n).write_bytes(v)
 print('ASHLEY_EXPANDED_RELIC_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=flaggedCandidate')
