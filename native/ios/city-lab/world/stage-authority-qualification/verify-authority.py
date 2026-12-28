#!/usr/bin/env python3
"""Exact X25 production source + independent actual City stage-authority witnesses."""
import argparse
import platform
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parent/'platform-qualification'))
import qualify

ORACLE_SHA = '1c834ed255f2042715a00be41d157e0b865a468bf4fe98de38588517e1a8474b'
ORACLE_BYTES = 2944919
ASSETS = ((129503, 'f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8'),
          (65081, '913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5'),
          (ORACLE_BYTES, ORACLE_SHA))


def sealed(path, size, sha):
    qualify.regular(path)
    qualify.need(path.stat().st_size == size and qualify.digest(path) == sha, f'actual pinned source witness mismatch: {path.name}')


def sources():
    original = qualify.verified_sources()
    qualify.need(len(original) == 33 and original[-1].name == 'CityVehicleSessionChecks.swift', 'exact X25 compile list changed')
    return original[:-1]+[HERE/'CityStageAuthorityChecks.swift']


def prepare(out):
    qualify.need(platform.system() == 'Linux' and platform.machine() == 'x86_64', 'canonical source preparation requires native Linux x64')
    qualify.need(not out.exists() and not out.is_symlink() and out.parent.is_dir(), 'use a fresh output in an existing directory')
    with tempfile.TemporaryDirectory(prefix='.city-stage-authority-',dir=out.parent) as temp:
        staging = Path(temp)/'oracle.json'
        qualify.run('node',HERE/'generate-authority-oracle.mjs',staging)
        sealed(staging,ORACLE_BYTES,ORACLE_SHA)
        qualify.need(not out.exists() and not out.is_symlink(), 'output appeared during source preparation')
        staging.rename(out)
    print(f'CITY_STAGE_AUTHORITY_SOURCE_SEALED {ORACLE_SHA} {ORACLE_BYTES} bytes',flush=True)


def compiler(apple):
    system,arch = platform.system(),platform.machine()
    if apple:
        qualify.need(system == 'Darwin' and arch in ('arm64','x86_64'), 'actual Apple host required; no Linux fallback')
        qualify.run('xcodebuild','-version')
        return ['xcrun','--sdk','macosx','swiftc']
    qualify.need(system == 'Linux' and arch == 'x86_64', 'actual Linux x64 preliminary host required')
    return ['swiftc']


def compile_run(cmd, src, tmp, inputs):
    exe = tmp/'checks'
    qualify.run(*cmd,'-O','-j','4','-swift-version','5','-parse-as-library',*src,'-o',exe)
    binary = qualify.run('file',exe,capture=True)
    qualify.need(('Mach-O' in binary and platform.machine() in binary) if platform.system() == 'Darwin' else ('ELF' in binary and 'x86-64' in binary), 'native host architecture mismatch')
    qualify.run(exe,*inputs)


def mutants(src, inputs, temp):
    session=qualify.WORLD/'vehicle-session/CityVehicleSession.swift'
    support=qualify.WORLD/'vehicle-support/CityVehicleSupport.swift'
    cases=(('drop-window-revision',session,'receipt.windowRevision==window?.revision && ','','stale rebind receipt'),
           ('drop-pause-epoch',session,'        if !paused && recoveryEpoch != nil{recoveryEpoch=UUID()}\n','','pause epoch not revoked'),
           ('reset-patch-on-admission',support,'        current=next\n        // Crossing/re-entering','        current=next;memory=CityWheelPatchMemory()\n        // Crossing/re-entering','changed physical state/patch owner'))
    for name,file,old,new,expected in cases:
        before=file.read_text()
        qualify.need(before.count(old)==1 and file in src, f'{name} mutation target drift')
        folder=temp/name;folder.mkdir()
        variant=folder/file.name;variant.write_text(before.replace(old,new));exe=folder/'checks'
        qualify.run('swiftc','-O','-j','4','-swift-version','5','-parse-as-library',*[variant if p==file else p for p in src],'-o',exe)
        result=subprocess.run([exe,*inputs],text=True,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        qualify.need(result.returncode==1 and 'FAIL:' in result.stdout and expected in result.stdout, f'{name} wrong failure: {result.returncode} {result.stdout}')
        print(f'CITY_STAGE_AUTHORITY_MUTANT_RED {name}: {result.stdout.strip()}',flush=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=('prepare','host-linux','host-apple','mutants'))
    parser.add_argument('paths',nargs='+',type=Path)
    a=parser.parse_args()
    inputs=[p.absolute() for p in a.paths]
    if a.action=='prepare':
        qualify.need(len(inputs)==1,'prepare requires one fresh oracle path')
        prepare(inputs[0]);return
    qualify.need(len(inputs)==3,'need terrain-west.json traffic-registry.json authority-oracle.json')
    cmd=compiler(a.action=='host-apple')
    for path,(size,sha) in zip(inputs,ASSETS):sealed(path,size,sha)
    src=sources();qualify.run(*cmd,'--version')
    with tempfile.TemporaryDirectory(prefix='city-stage-authority-host-') as tmp:
        temp=Path(tmp)
        if a.action=='mutants':mutants(src,inputs,temp)
        else:compile_run(cmd,src,temp,inputs)
    print(f'CITY_STAGE_AUTHORITY_GATE_PASS {a.action} {platform.system()} {platform.machine()}; exact pinned source, no app/renderer/handset approval',flush=True)


if __name__=='__main__':
    try:main()
    except (ValueError,OSError,subprocess.CalledProcessError) as error:sys.exit(f'CITY_STAGE_AUTHORITY_GATE_FAIL {error}')
