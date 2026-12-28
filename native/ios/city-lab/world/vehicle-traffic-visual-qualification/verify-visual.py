#!/usr/bin/env python3
"""Exact original moving City NPC CPU source view vs native read-only data."""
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

ORACLE=(2309799,'773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736')
ASSETS=((86421,'4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0'),
        (129503,'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8'),
        (65081,'913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5'),ORACLE)


def sealed(path,size,sha):
    qualify.regular(path)
    qualify.need(path.stat().st_size==size and qualify.digest(path)==sha,f'actual original visual input mismatch: {path.name}')


def sources():
    original=qualify.verified_sources()
    qualify.need(len(original)==33 and original[-1].name=='CityVehicleSessionChecks.swift','exact qualified source compile list changed')
    return original[:-1]+[HERE/'CityTrafficVisualAuthority.swift',HERE/'CityTrafficVisualChecks.swift']


def prepare(out,three):
    qualify.need(platform.system()=='Linux' and platform.machine()=='x86_64','actual named Linux x64 source required')
    qualify.need(not out.exists() and not out.is_symlink() and out.parent.is_dir(),'fresh output required')
    with tempfile.TemporaryDirectory(prefix='.city-traffic-visual-',dir=out.parent) as tmp:
        staging=Path(tmp)/'oracle.json'
        qualify.run('node',HERE/'generate-visual-oracle.mjs',staging,three)
        sealed(staging,*ORACLE)
        qualify.need(not out.exists() and not out.is_symlink(),'output appeared during source preparation')
        staging.rename(out)
    print(f'CITY_TRAFFIC_VISUAL_SOURCE_SEALED {ORACLE[1]} {ORACLE[0]} bytes',flush=True)


def compiler(apple):
    system,arch=platform.system(),platform.machine()
    if apple:
        qualify.need(system=='Darwin' and arch in ('arm64','x86_64'),'actual Darwin Apple Swift required, no Linux fallback')
        qualify.run('xcodebuild','-version')
        return ['xcrun','--sdk','macosx','swiftc']
    qualify.need(system=='Linux' and arch=='x86_64','actual Linux x64 preliminary host required')
    return ['swiftc']


def build(cmd,src,exe):
    qualify.run(*cmd,'-O','-j','4','-swift-version','5','-parse-as-library',*src,'-o',exe)


def negatives(src,inputs,tmp):
    target=HERE/'CityTrafficVisualAuthority.swift';baseline=target.read_text()
    cases=(('ignore-hide','if time<hiddenUntil {disposition = .hidden}','if false {disposition = .hidden}','source hide before terrain/frustum'),
           ('flatten-source-pitch','fy=gx*f0+gz*f1,il=','fy=0.0,il=','actual source Float32 instance word'),
           ('skip-missing-axle','disposition = .missingAxles(missing)','disposition = .frustumCulled','actual rendered center does not qualify four axle samples'),
           ('ignore-same-clock-warp','return frame.stamp==now','return frame.stamp.ticks==now.ticks && frame.stamp.clock==now.clock && frame.stamp.x==now.x && frame.stamp.z==now.z && frame.stamp.visualRevision==now.visualRevision','same-clock actual Recover must retire old visual stamp'),
           ('ignore-current-query','frame.owner==owner,frame.query==query,let','frame.owner==owner,let','wrong actual camera query marked current'),
           ('ignore-visual-revision','return frame.stamp==now','return frame.stamp.ticks==now.ticks && frame.stamp.clock==now.clock && frame.stamp.warp==now.warp && frame.stamp.x==now.x && frame.stamp.z==now.z','restored visual IDs resurrected old revision'))
    for name,old,new,expected in cases:
        qualify.need(baseline.count(old)==1,f'{name} mutation target drift')
        d=tmp/name;d.mkdir();variant=d/target.name;variant.write_text(baseline.replace(old,new));exe=d/'checks'
        build(['swiftc'],[variant if p==target else p for p in src],exe)
        result=subprocess.run([exe,*inputs],text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        qualify.need(result.returncode==1 and 'FAIL:' in result.stdout and expected in result.stdout,f'{name} wrong failure {result.returncode} {result.stdout}')
        print(f'CITY_TRAFFIC_VISUAL_MUTANT_RED {name}: {result.stdout.strip()}',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('action',choices=('prepare','host-linux','host-apple','mutants'));parser.add_argument('paths',nargs='+',type=Path);args=parser.parse_args()
    paths=[p.absolute() for p in args.paths]
    if args.action=='prepare':
        qualify.need(len(paths)==2,'prepare: output oracle and installed exact Three package root');prepare(*paths);return
    qualify.need(len(paths)==4,'need terrain-legacy, terrain-west, traffic-registry, visual-oracle JSON files')
    cmd=compiler(args.action=='host-apple')
    for p,(size,sha) in zip(paths,ASSETS):sealed(p,size,sha)
    src=sources();qualify.run(*cmd,'--version')
    with tempfile.TemporaryDirectory(prefix='city-traffic-visual-host-') as tmp:
        d=Path(tmp)
        if args.action=='mutants':negatives(src,paths,d)
        else:
            exe=d/'checks';build(cmd,src,exe);machine=qualify.run('file',exe,capture=True)
            qualify.need(('Mach-O' in machine and platform.machine() in machine) if platform.system()=='Darwin' else ('ELF' in machine and 'x86-64' in machine),'actual host executable architecture mismatch')
            qualify.run(exe,*paths)
    print(f'CITY_TRAFFIC_VISUAL_GATE_PASS {args.action} {platform.system()} {platform.machine()}; no actual GPU/Apple ARM64/app claim',flush=True)


if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as error:sys.exit(f'CITY_TRAFFIC_VISUAL_GATE_FAIL {error}')
