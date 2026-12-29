"""Actual advanced pose source qualification; no GPU or Stage activation."""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse,hashlib,platform,resource,subprocess,sys
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
FRAME=HERE.parent
WORLD=FRAME.parent/'world'
BASE='6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c'
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def seal(path,sha):
    if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest()!=sha:raise ValueError('source evidence differs: '+str(path))
def files():
    src=[]
    for line in (WORLD/'platform-qualification/swift-sha256.txt').read_text().splitlines():
        sha,rel=line.split('  ')
        if rel.endswith('/vehicle-session/tests/CityVehicleSessionChecks.swift'):continue
        f=ROOT/rel;seal(f,sha);src.append(f)
    if len(src)!=32:raise ValueError('exact original physical compile list')
    src += [ROOT/'native/ios/renderer/NativeRendererMath.swift',FRAME/'vehicle-pose/CityVehiclePose.swift']
    for f in src:
        p=str(f.relative_to(ROOT))
        old=subprocess.check_output(['git','-C',str(ROOT),'show',BASE+':'+p])
        if f.read_bytes()!=old:raise ValueError('original owner source changed: '+p)
    return src
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['host','mutants','api-negative','apple-sdk'])
    p.add_argument('east',type=Path);p.add_argument('west',type=Path);p.add_argument('registry',type=Path)
    p.add_argument('physical',type=Path);p.add_argument('pose',type=Path);a=p.parse_args()
    if a.action=='apple-sdk' and platform.system()!='Darwin':raise ValueError('actual Apple SDK required')
    if a.action!='apple-sdk' and platform.system()!='Linux':raise ValueError('actual Linux qualification host required')
    args=[p.absolute() for p in (a.east,a.west,a.registry,a.physical,a.pose)]
    for f,sha in zip(args,[
      '4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0',
      'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8',
      '913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5',
      '02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7',
      'af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e']):
        seal(f,sha)
    src=files();wrapper=HERE/'CityAdvancedVehiclePoseBinding.swift';checks=HERE/'AdvancedPoseChecks.swift'
    with TemporaryDirectory() as work:
        w=Path(work);exe=w/'checks';flags=['-O','-j','4','-swift-version','5','-parse-as-library','-module-cache-path',w/'cache']
        if a.action=='apple-sdk':
            sdk=subprocess.check_output(['xcrun','--sdk','iphoneos','--show-sdk-path'],text=True).strip()
            run('xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck','-target','arm64-apple-ios18.0','-sdk',sdk,*src,wrapper)
            print('X32 actual iPhoneOS SDK source typecheck only PASS');return
        if a.action=='host':
            run('swiftc',*flags,*src,wrapper,checks,'-o',exe);run(exe,*args);return
        resource.setrlimit(resource.RLIMIT_CORE,(0,0))
        original=wrapper.read_text()
        cases=[
            ('ignore-warp','let reset=lastWarp==nil || warpChanged || resetView','let reset=lastWarp==nil || resetView','actual same-clock warp must force reset'),
            ('reset-on-pause','active=nil;current=nil\n        try binding.invalidateFrame()','active=nil;current=nil;lastWarp=nil\n        try binding.invalidateFrame()','pause must retain actual axle phase'),
            ('no-read-postcondition','return matches(frame,run:run) ? result:nil','return result','post-read actual physical change must reject old result'),
            ('consume-warp-on-invalid-dt','!owner.paused || dt==0 else{throw CityVehiclePoseError.invalidSample}','!owner.paused || dt==0 else{lastWarp=warp;throw CityVehiclePoseError.invalidSample}','actual same-clock warp must force reset'),
        ]
        for label,old,new,why in (cases if a.action=='mutants' else []):
            if original.count(old)!=1:raise ValueError('mutation source drift '+label)
            variant=w/wrapper.name;variant.write_text(original.replace(old,new))
            run('swiftc',*flags,*src,variant,checks,'-o',exe)
            r=subprocess.run([exe,*map(str,args[:-1])],text=True,capture_output=True,cwd=w)
            if r.returncode!=1 or 'X32_ADVANCED_POSE_FAIL:' not in r.stdout or why not in r.stdout:raise ValueError('wrong mutant failure '+label+r.stdout+r.stderr[:500])
            print('X32 compiled actual semantic mutant RED',label,r.stdout.strip(),flush=True)
        # Compiler-level proof of the intentionally absent arbitrary-snapshot
        # input. The original source wrapper API exposes only actual owner
        # capture, not a way to manufacture an airborne/tumble snapshot.
        bad=w/'forgedSnapshot.swift';bad.write_text("""
@MainActor func forbidden(_ b:CityAdvancedVehiclePoseBinding,_ run:CityAdvancedVehiclePoseBinding.Run,_ snapshot:CitySessionSnapshot) throws {
    _=try b.sample(snapshot,run:run,displaySeconds:0)
}
""")
        r=subprocess.run(list(map(str,['swiftc','-swift-version','5','-parse-as-library','-typecheck','-module-cache-path',w/'cache',*src,wrapper,bad])),capture_output=True,text=True)
        if r.returncode==0 or bad.name not in r.stderr or not any(reason in r.stderr for reason in ('extra argument','incorrect argument labels in call')):raise ValueError('arbitrary snapshot negative failed: '+r.stderr[:500])
        print('X32 real compiler rejects caller snapshot injection',flush=True)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
