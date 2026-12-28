#!/usr/bin/env python3
"""Exact original moving CPU source asset and actual native X27 pose witnesses."""
import argparse
import platform
import subprocess
import sys
import tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path.insert(0,str(HERE.parent/'platform-qualification'))
import qualify

VIS=(2309799,'773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736')
PACK=(21276,'a01b06fb18c402a0ad8b674b703c1da0f919d97078edd2cbff12008a21f081fe')
ORACLE=(97021,'8d388e9e6a4c2c98109f7c3a62572a937a2d99c31b7ee9c5314ff07b3643b490')
ASSETS=((86421,'4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0'),
        (129503,'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8'),
        (65081,'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5'),VIS,PACK,ORACLE)
VIS_SOURCE_SHA='c05653be59fcddd217a75a45a9a01c3cfb0959af495f53612e8cbf719d7dd293'


def sealed(path,size,sha):
    qualify.regular(path)
    qualify.need(path.stat().st_size==size and qualify.digest(path)==sha,f'actual original mesh input mismatch: {path.name}')


def sources():
    original=qualify.verified_sources()
    qualify.need(len(original)==33 and original[-1].name=='CityVehicleSessionChecks.swift','exact qualified source compile list changed')
    x27=HERE.parent/'vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift'
    qualify.regular(x27);qualify.need(qualify.digest(x27)==VIS_SOURCE_SHA,'actual X27 live authority source drift')
    return original[:-1]+[x27,HERE/'CityTrafficMeshArchive.swift',HERE/'CityTrafficMeshChecks.swift']


def prepare(out,visual,three):
    qualify.need(platform.system()=='Linux' and platform.machine()=='x86_64','actual named Linux x64 source required')
    qualify.need(not out.exists() and not out.is_symlink() and out.parent.is_dir(),'fresh output directory required')
    sealed(visual,*VIS)
    with tempfile.TemporaryDirectory(prefix='.city-traffic-mesh-',dir=out.parent) as tmp:
        staging=Path(tmp)/'bundle';staging.mkdir()
        pack=staging/'moving-mesh.bin';oracle=staging/'mesh-oracle.json'
        qualify.run('node',HERE/'export-moving-mesh.mjs',pack,oracle,visual,three)
        sealed(pack,*PACK);sealed(oracle,*ORACLE)
        qualify.need(not out.exists() and not out.is_symlink(),'output appeared during source preparation')
        staging.rename(out)
    print(f'CITY_TRAFFIC_MESH_SOURCE_SEALED {PACK[1]} {PACK[0]} bytes; oracle {ORACLE[1]} {ORACLE[0]} bytes',flush=True)


def compiler(apple):
    system,arch=platform.system(),platform.machine()
    if apple:
        qualify.need(system=='Darwin' and arch in ('arm64','x86_64'),'actual Darwin Apple Swift required, no Linux fallback')
        qualify.run('xcodebuild','-version');return ['xcrun','--sdk','macosx','swiftc']
    qualify.need(system=='Linux' and arch=='x86_64','actual Linux x64 preliminary host required');return ['swiftc']


def build(cmd,src,exe):
    qualify.run(*cmd,'-O','-j','4','-swift-version','5','-parse-as-library',*src,'-o',exe)


def negatives(src,inputs,tmp):
    target=HERE/'CityTrafficMeshArchive.swift';baseline=target.read_text()
    cases=(('ignore-content-seal',',CityArchiveDigest.hex(data)==Self.sourceSHA256','', 'same-size structurally valid recolored actual trim unexpectedly admitted'),
           ('rewrite-decoded-index','indices.append(index)','indices.append(index ^ 1)','actual source decoded position/tint/index bytes'),
           ('homogeneous-divide','world.floatWord(wx);world.floatWord(wy);world.floatWord(wz)','let w=m[3]*x+m[7]*y+m[11]*z+m[15];world.floatWord(wx/w);world.floatWord(wy/w);world.floatWord(wz/w)','actual source CPU world XYZ digest'),
           ('fixed-paint','let rgb=v.mode==1 ? paint:CityTrafficMeshRGB(r:v.r,g:v.g,b:v.b)','let rgb=CityTrafficMeshRGB(r:v.r,g:v.g,b:v.b)','actual source vertex paint/lamp input digest'),
           ('front-lamp-brake','if v.mode==2 && z>0','if v.mode==2 && z<0','actual source vertex paint/lamp input digest'),
           ('wrong-wheel-range','wheel.append(world.subdata(in:(w.vertexStart*12)..<((w.vertexStart+w.vertexCount)*12)))','wheel.append(world.subdata(in:0..<(w.vertexCount*12)))','actual source baked wheel transform digest'))
    for name,old,new,expected in cases:
        qualify.need(baseline.count(old)==1,f'{name} mutation target drift')
        d=tmp/name;d.mkdir();variant=d/target.name;variant.write_text(baseline.replace(old,new));exe=d/'checks'
        build(['swiftc'],[variant if p==target else p for p in src],exe)
        result=subprocess.run([exe,*inputs],text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        qualify.need(result.returncode==1 and 'FAIL:' in result.stdout and expected in result.stdout,f'{name} wrong failure {result.returncode} {result.stdout}')
        print(f'CITY_TRAFFIC_MESH_MUTANT_RED {name}: {result.stdout.strip()}',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('action',choices=('prepare','host-linux','host-apple','mutants'));parser.add_argument('paths',nargs='+',type=Path);args=parser.parse_args()
    paths=[p.absolute() for p in args.paths]
    if args.action=='prepare':
        qualify.need(len(paths)==3,'prepare: output directory, sealed X27 visual oracle and installed exact Three package root');prepare(*paths);return
    qualify.need(len(paths)==6,'need terrain-legacy, terrain-west, traffic-registry, X27 visual-oracle, mesh pack, mesh oracle')
    cmd=compiler(args.action=='host-apple')
    for p,(size,sha) in zip(paths,ASSETS):sealed(p,size,sha)
    src=sources();qualify.run(*cmd,'--version')
    with tempfile.TemporaryDirectory(prefix='city-traffic-mesh-host-') as tmp:
        d=Path(tmp)
        if args.action=='mutants':negatives(src,paths,d)
        else:
            exe=d/'checks';build(cmd,src,exe);machine=qualify.run('file',exe,capture=True)
            qualify.need(('Mach-O' in machine and platform.machine() in machine) if platform.system()=='Darwin' else ('ELF' in machine and 'x86-64' in machine),'actual host executable architecture mismatch')
            qualify.run(exe,*paths)
    print(f'CITY_TRAFFIC_MESH_GATE_PASS {args.action} {platform.system()} {platform.machine()}; no GPU/iOS runtime/app claim',flush=True)


if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as error:sys.exit(f'CITY_TRAFFIC_MESH_GATE_FAIL {error}')
