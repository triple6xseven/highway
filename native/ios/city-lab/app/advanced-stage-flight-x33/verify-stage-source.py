"""Real Swift host compiler gate against original raw City source input; no fake GPU."""
from pathlib import Path
import hashlib, argparse, importlib.util, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
HERE=Path(__file__).resolve().parent;LAB=HERE.parents[1];ROOT=LAB.parents[2]
BASE='fa816bd5069f6e05a76e22c346bb45e296877b43';ASH='fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f';STAGE=LAB/'stage/CityPracticeStage.swift'
sys.dont_write_bytecode=True
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def git(*a):return subprocess.check_output(['git','-C',str(ROOT),*a])
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('legacy',type=Path);p.add_argument('advanced',type=Path);p.add_argument('composed',type=Path);p.add_argument('obstacles',type=Path);p.add_argument('--negative-controls',action='store_true');p.add_argument('--observe-negative-controls',action='store_true');p.add_argument('--jobs',type=int,choices=(1,2,3),default=1);a=p.parse_args()
 if sha(a.source)!='773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736' or sha(a.obstacles)!='ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182':raise ValueError('exact source witness required')
 if git('rev-parse',ASH+':native/ios/appearance').decode().strip()!='6bd93c11701b2041c759f6105c1597246fc93d60':raise ValueError('wrong Ashley owner')
 for verify,root in [('prepare_city_assets.py',a.legacy),('advanced-v1/prepare_advanced_city_assets.py',a.advanced),('composed-visual-v1/stage_visual_assets.py',a.composed)]:run(sys.executable,LAB/'package'/verify,'verify',root)
 spec=importlib.util.spec_from_file_location('x30_sources',LAB/'frame/x30-composition-qualification/verify-perspective-scene.py');mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
 fs=[f for f in mod.sources(False) if f.name not in {'PerspectiveSceneChecks.swift','CityPracticeStage.swift'}]
 fs += [HERE.parent/'stage-composed-source-binding/CityStageComposedSourceBinding.swift',HERE.parent/'advanced-view-admission-x32/CityAdvancedViewAdmission.swift']
 for path in ['advanced-pose-x32','advanced-chase-world-x32','advanced-look-x32']:fs+=sorted((LAB/'frame'/path).glob('City*.swift'))
 for f in fs+[STAGE]:
  if f.is_symlink() or f.read_bytes()!=git('show',BASE+':'+str(f.relative_to(ROOT))):raise ValueError('exact source drift: '+str(f))
 flags=[x for f in ('HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY','HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY','HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY','HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK','HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE','HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE') for x in ('-D',f)]
 with tempfile.TemporaryDirectory(prefix='x33-source-') as d:
  tmp=Path(d);stage=tmp/'CityPracticeStage.swift';run(sys.executable,HERE/'make-stage-overlay.py',stage)
  for name in ['BodyKitSelection.swift','BodyLookBook.swift','ZxcAppearanceSelectionOwner.swift','tests/ZxcSelectionHostChecks.swift']:
   raw=git('show',ASH+':native/ios/appearance/'+name)
   if name.startswith('tests/'):
    anchor=b'@main @MainActor enum ZxcSelectionHostChecks'
    if raw.count(anchor)!=1:raise ValueError('Ashley host fixture drift')
    raw=raw.split(anchor)[0];name='StoreFixture.swift'
   f=tmp/name;f.write_bytes(raw);fs.append(f)
  swift=os.environ.get('SWIFTC','swiftc');run(swift,'--version')
  test=tmp/'StageAdvancedSourceChecks.swift';test.write_bytes((HERE/test.name).read_bytes())
  def build(stage,bin):run(swift,'-Onone','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-cache-path',tmp/(bin.name+'-modules'),*flags,*fs,stage,test,'-o',bin)
  args=[a.source,a.legacy,a.advanced,a.composed,a.obstacles];build(stage,tmp/'test');run(tmp/'test',*args)
  if a.negative_controls or a.observe_negative_controls:
   mutations=[('lostEpoch','        x33InvalidateView()','        // x33InvalidateView()', 'actual Stage epoch cut revokes advanced pose run'),
              ('lostRestartUnlock','        x33ViewBlocked=false','        // x33ViewBlocked=false','Restart retires visual authority'),
              ('failedStreamReopen','x33ViewOwners=nil;x33ViewBlocked=true','x33ViewOwners=nil;x33ViewBlocked=false','failed advanced stream blocked'),
              ('foreignBinder','        guard x33ViewOwners==nil || x33OpeningBinding else{return nil}','        // missing external binding replacement guard','external binder replacement denied'),
              ('prematureRelease','guard let terminal=latch.terminal else{return nil}\n        owners=nil;frame=nil;return terminal','owners=nil;frame=nil;return latch.terminal','custody retains old resources without terminal'),
              ('repeatDrawableAttempt','x33CurrentView(frame,source:source) && source.lastAttemptedReceipt != frame.stamp.receiptID','x33CurrentView(frame,source:source)','consumed Stage receipt cannot reacquire target')]
   if not a.negative_controls:mutations=[]
   if a.observe_negative_controls:
    mutations += [
      ('busyStillJoins','return try x33SampleMaterial(source,run:request,dt:dt,width:width,height:height) != nil','guard let material=try x33SampleMaterial(source,run:request,dt:dt,width:width,height:height)else{return false}\n        return try x33JoinMaterial(source,run:request,material:material) != nil','busy interval performed no terrain projection'),
      ('busyDropsClock','return try x33SampleMaterial(source,run:request,dt:dt,width:width,height:height) != nil','return true','busy interval consumed exact source clock but no physics')]
   text=stage.read_text()
   def mutate(item):
    name,old,new,expected=item
    if text.count(old)!=1:raise ValueError('mutant Stage seam drift: '+name)
    q=tmp/(name+'.swift');q.write_text(text.replace(old,new,1));exe=tmp/name;build(q,exe)
    out=subprocess.run(list(map(str,[exe,*args])),capture_output=True,text=True)
    if out.returncode==0 or expected not in out.stdout+out.stderr:raise ValueError('wrong compiled mutant: '+name+' '+out.stdout+out.stderr)
    return ('X33_STAGE_COMPILED_MUTANT_RED',name,expected)
   with ThreadPoolExecutor(max_workers=a.jobs) as pool:
    for result in pool.map(mutate,mutations):print(*result,flush=True)
if __name__=='__main__':main()
