"""One isolated moving-traffic material qualification entry; never dispatches CI."""
import argparse, hashlib, importlib.util, platform, resource, shutil, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[4]
MESH=HERE.parent/'vehicle-traffic-mesh-qualification'
sys.dont_write_bytecode=True
def run(*args, **kw):return subprocess.run(list(map(str,args)),check=True,**kw)
def sources():
    spec=importlib.util.spec_from_file_location('mesh_qualifier',MESH/'verify-mesh.py')
    mesh=importlib.util.module_from_spec(spec);spec.loader.exec_module(mesh)
    return mesh.sources()[:-1]+[HERE/'CityTrafficMaterial.swift',HERE/'MaterialHostChecks.swift']
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
def check_inputs(d,refs=True):
    for path,sha in {'east.json':'4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0',
                     'west.json':'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8',
                     'registry.json':'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5',
                     'visual.json':'773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736',
                     'mesh/moving-mesh.bin':'a01b06fb18c402a0ad8b674b703c1da0f919d97078edd2cbff12008a21f081fe',
                     'fixture/fixture.json':'c9da794a121bdda55175641e83273472c8982d749eb1dc3d7f17a7e715226db7',
                     'fixture/source.vert':'db8ccf1f7cea9c95b8ced3602dac91da9dd936aef747b551d39bb6375415081a',
                     'fixture/source.frag':'9dcf3a77bb49d171e5a6547b9954ae08a15544ffdfb1771232410fd6cb617485',
                     'fixture/three-colors.glsl':'d04a499add70b59ba722840e0d826dfa0c294a166ef57e8036c76049b7f0aab5',
                     'fixture/model0.vb':'188d8334b2d1ad3b59b7d6289d65d3e4fd4afe3833355ce762fdfe21a488f0a1',
                     'fixture/model1.vb':'6af56fc70ca09dae6ab1458b724739a175e3f0638392aaa22062ae8bb7fa5278',
                     'fixture/model0.ib':'04c253bfb041631b6a2adbad3c5d8906748760e109d2d5dadb6e3d1716fcb853',
                     'fixture/model1.ib':'d0769defea137de067ec846575a16cb4b682cb114833ce7da1f10365cfd0a4fc'}.items():
        if digest(d/path)!=sha:raise ValueError('source evidence differs: '+path)
    if refs:
        h=hashlib.sha256()
        for i in range(144):h.update((d/'reference'/f'{i}.rgba').read_bytes())
        if h.hexdigest()!='5e3adb7182d80bcc02c2faf012ccc9ae4dd6bbf95eb3c4b0d77676e0ede72dc1':raise ValueError('original GLES oracle differs')
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('action',choices=['prepare','linux','mutants','native-mutants','apple']);p.add_argument('bundle',type=Path);p.add_argument('--physical',type=Path,help='source-qualified CityPracticeAdvancedAssetsV1 from exact producer');a=p.parse_args()
    d=a.bundle.resolve()
    if a.action=='prepare':
        if platform.system()!='Linux' or d.exists():raise ValueError('fresh output directory on Linux canonical producer required')
        d.mkdir();f=d/'fixture'
        run('node',HERE/'capture-source.mjs',f)
        shutil.copyfile(HERE.parent/'fixtures/HeliosOrbitalTiles.json',d/'east.json')
        if not a.physical:raise ValueError('prepare requires --physical PATH (exact X26 physical inputs)')
        for name,target,sha in [('terrain-west.json','west.json','f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8'),('traffic-registry.json','registry.json','913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5')]:
            path=a.physical/name
            if path.is_symlink() or digest(path)!=sha:raise ValueError('wrong physical resource: '+name)
            shutil.copyfile(path,d/target)
        three=ROOT/'node_modules/three'
        run('node',HERE.parent/'vehicle-traffic-visual-qualification/generate-visual-oracle.mjs',d/'visual.json',three)
        run(sys.executable,MESH/'verify-mesh.py','prepare',d/'mesh',d/'visual.json',three)
        run(sys.executable,HERE/'verify-gles.py',f,'--same-clip','--save-source',d/'reference')
        check_inputs(d);return
    if a.action=='apple' and platform.system()!='Darwin':raise ValueError('real Apple SDK and Metal device required')
    if a.action!='apple' and platform.system()!='Linux':raise ValueError('Linux qualification requires real Linux host')
    check_inputs(d)
    if a.action=='mutants':
        for name in ['normal','paint','brake','glass','fog','transfer']:
            r=subprocess.run([sys.executable,str(HERE/'verify-gles.py'),str(d/'fixture'),'--same-clip','--mutant',name],capture_output=True,text=True)
            if r.returncode!=1 or 'AssertionError' not in r.stderr or f'mutant={name} draws=144 ' not in r.stdout:raise ValueError('wrong mutant failure: '+name)
            print(r.stdout.strip().splitlines()[-1])
        return
    with TemporaryDirectory() as work:
        w=Path(work);exe=w/'checks';cc=['swiftc'];args=[d/'fixture',d/'mesh/moving-mesh.bin']
        if a.action=='native-mutants':
            resource.setrlimit(resource.RLIMIT_CORE,(0,0))
            target=HERE/'CityTrafficMaterial.swift'
            for label,old,new in [('ignore-incomplete','frame.completeSourceCandidates else','true else'),
                                  ('ignore-receipt','authority.matchesCurrentSource(frame,generation:run,query:query)','true')]:
                code=target.read_text()
                if code.count(old)!=1:raise ValueError('mutation target drift')
                variant=w/target.name;variant.write_text(code.replace(old,new))
                run('swiftc','-O','-j','4','-swift-version','5','-parse-as-library','-module-cache-path',w/'cache',*[variant if s==target else s for s in sources()],'-o',exe)
                res=subprocess.run([exe,*args],capture_output=True,text=True,cwd=w)
                if res.returncode==0 or 'unqualified moving material rows accepted' not in res.stderr:raise ValueError('wrong mutant failure: '+label+res.stderr[:250])
                print('X29 actual compiled Swift epoch rejection mutant red:',label,flush=True)
            return
        if a.action=='apple':
            for sdk in ['iphoneos','macosx']:
                run('xcrun','-sdk',sdk,'metal','-fno-fast-math','-I',HERE,'-c',HERE/'CityTrafficMaterial.metal','-o',w/(sdk+'.air'))
                run('xcrun','-sdk',sdk,'metallib',w/(sdk+'.air'),'-o',w/(sdk+'.metallib'))
            cc=['xcrun','-sdk','macosx','swiftc','-D','HIGHWAY_CITY_TRAFFIC_MATERIAL_LAB'];args += [w/'macosx.metallib',d/'reference']
        else:
            run(sys.executable,HERE/'verify-gles.py',d/'fixture','--same-clip')
            run(sys.executable,HERE/'verify-gles.py',d/'fixture')
        run(*cc,'-O','-j','4','-swift-version','5','-parse-as-library','-module-cache-path',w/'cache',*sources(),'-o',exe)
        run(exe,*args)
if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as e:sys.exit(str(e))
