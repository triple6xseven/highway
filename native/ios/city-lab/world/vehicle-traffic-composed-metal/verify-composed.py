"""X30 source, host and actual Apple lanes. No synthetic Apple fallback."""
import argparse, hashlib, importlib.util, platform, resource, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'vehicle-traffic-material-metal'
TERRAIN=HERE.parent.parent/'frame/terrain'
spec=importlib.util.spec_from_file_location('verifyX29',OLD/'verify.py')
x29=importlib.util.module_from_spec(spec);spec.loader.exec_module(x29)
def run(*a,**kw):return subprocess.run(list(map(str,a)),check=True,**kw)
def sources():
    return x29.sources()[:-1]+[TERRAIN/'visual-context-selection/CityTerrainVisualSelection.swift',
           TERRAIN/'visual-context-resource/CityTerrainVisualResource.swift',TERRAIN/'CityTerrainPack.swift',
           TERRAIN/'metal/CityStockTerrainContract.swift',TERRAIN/'visual-context-draw/CityTerrainContextDrawPlan.swift',
           HERE/'CityTrafficFullContextAuthority.swift',HERE/'CityTrafficComposedPlan.swift']
def seal(p,h):
    if p.is_symlink() or hashlib.sha256(p.read_bytes()).hexdigest()!=h:raise ValueError('X30 source identity mismatch: '+str(p))
def check(d):
    seal(d/'cameras.json','19cfd49ad3f3c95a135391a62c15e6d64e82fa1332f0efde2f0d482e2f371ed1')
    seal(d/'reference/traffic-only.rgba','84b516730236b65911f1fa0e757373b6b41d29aae0c4033bce14bd58b6233384')
    seal(d/'reference/block-first.rgba','45f3760fa56782439ac148afce2c527f331983005420ffc310acb803416d959f')
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['prepare','host','mutants','apple-sdk','apple-gpu'])
    p.add_argument('x29',type=Path);p.add_argument('composed',type=Path);p.add_argument('x30',type=Path);a=p.parse_args()
    d=a.x30.resolve();x29d=a.x29.resolve();ctx=a.composed.resolve()/'CityTerrainVisualContextV1';assets=a.composed.resolve()/'CityPracticeAssets'
    if a.action.startswith('apple') and platform.system()!='Darwin':raise ValueError('actual Apple SDK/Metal host required')
    if not a.action.startswith('apple') and platform.system()!='Linux':raise ValueError('actual Linux producer/host required')
    x29.check_inputs(x29d)
    if a.action=='prepare':
        d.mkdir();run('node',HERE/'capture-composed-source.mjs',x29d/'visual.json',d/'cameras.json')
        run(sys.executable,HERE/'verify-composed-gles.py',x29d/'fixture',d/'cameras.json','--save',d/'reference')
        check(d);return
    check(d);src=sources()
    with TemporaryDirectory() as temp:
        w=Path(temp);exe=w/'checks';flags=['-O','-j','4','-swift-version','5','-parse-as-library','-module-cache-path',w/'cache']
        args=[x29d,ctx,assets,d/'cameras.json'];cc=['swiftc']
        if a.action=='host':
            run(*cc,*flags,*src,HERE/'CityTrafficComposedChecks.swift','-o',exe);run(exe,*args)
            return
        if a.action=='mutants':
            resource.setrlimit(resource.RLIMIT_CORE,(0,0))
            target=HERE/'CityTrafficFullContextAuthority.swift'
            for label,old,new,expected in [
                ('flat-height','let edge=a*h(t+r)+b*h(f+l)','let edge=0.0','source matrix/metadata'),
                ('ignore-current-capture','current==frame.sequence,','', 'previous same-owner capture current'),
                ('ignore-recover','now==frame.stamp && history==frame.history','now.ticks==frame.stamp.ticks && now.clock==frame.stamp.clock','real same-clock Recover accepted old traffic'),
                ('ignore-frustum','if query.planes.contains(where:{p in p.x*x+p.y*(y+1)+p.z*z+p.c < -(car.truck ? 6.0:2.6)})','if false','source matrix/metadata')]:
                s=target.read_text()
                if s.count(old)!=1:raise ValueError('mutation source drift '+label)
                m=w/target.name;m.write_text(s.replace(old,new))
                run(*cc,*flags,*[m if f==target else f for f in src],HERE/'CityTrafficComposedChecks.swift','-o',exe)
                r=subprocess.run([exe,*map(str,args)],capture_output=True,text=True,cwd=w)
                if r.returncode==0 or ('X30_TRAFFIC_FAIL '+expected) not in r.stdout+r.stderr:raise ValueError('wrong mutant failure '+label+(r.stdout+r.stderr)[:200])
                print('X30 actual Swift reject mutant',label,flush=True)
            return
        sdk='iphoneos' if a.action=='apple-sdk' else 'macosx'
        shader=w/'TrafficComposed.metal';run('node',HERE/'make-composed-traffic-shader.mjs',shader)
        seal(shader,'1c508ca9913bf63c6043780e229d6eab0f9ccd67434e535ec7c02bdfea699c76')
        air=w/'TrafficComposed.air';lib=w/'TrafficComposed.metallib'
        run('xcrun','--sdk',sdk,'metal','-fno-fast-math','-c',shader,'-o',air)
        run('xcrun','--sdk',sdk,'metallib',air,'-o',lib)
        if a.action=='apple-sdk':
            root=subprocess.check_output(['xcrun','--sdk',sdk,'--show-sdk-path'],text=True).strip()
            run('xcrun','--sdk',sdk,'swiftc','-swift-version','5','-parse-as-library','-typecheck','-target','arm64-apple-ios18.0','-sdk',root,
                *src,HERE/'CityTrafficComposedMetal.swift')
        else:
            run('xcrun','--sdk',sdk,'swiftc',*flags,*src,HERE/'CityTrafficComposedMetal.swift',HERE/'CityTrafficComposedAppleChecks.swift','-o',exe)
            run(exe,*args,d/'reference',lib)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
