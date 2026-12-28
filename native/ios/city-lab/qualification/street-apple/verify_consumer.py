#!/usr/bin/env python3
"""Exact unchanged owner Swift checks on canonical actual JS; actual SDK separate."""
import argparse
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
import tempfile
sys.dont_write_bytecode=True
import reference_bundle as b


def production_sources(script,expected_test,count):
    # The receipt verifies this original script's hash and complete source
    # tree. Extract only its fixed Swift source arguments, never evaluate
    # shell commands or invoke its Node generation on the Apple consumer.
    original=script.read_text();here=script.parent;world=here.parent.parent
    physics=world.parent.parent/'core/physics'
    paths=[Path(s.replace('$world',str(world)).replace('$physics',str(physics)).replace('$here',str(here))).resolve()
           for s in re.findall(r'"([^"\n]*\.swift)"',original)]
    b.require('wrong exact owner compile source list for '+script.name,len(paths)==count+1 and len(set(paths))==len(paths) and paths[-1]==here/expected_test)
    b.require('unsafe/non-Swift/wrong source list',all(p.is_file() and p.is_relative_to(b.ROOT/'native/ios') and p.suffix=='.swift' for p in paths))
    return paths[:-1],paths[-1]


def run(cmd,required=()):
    result=subprocess.run([str(x) for x in cmd],stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    print(result.stdout,end='',flush=True);result.check_returncode()
    for witness in required:
        b.require('missing exact native result witness: '+witness,witness in result.stdout)
    return result.stdout.strip()


def qualify(bundle,mode):
    b.verify(bundle)
    session,session_test=production_sources(b.ROOT/(b.SESSION_TEST+'verify-city-vehicle-session.sh'),'CityVehicleSessionChecks.swift',27)
    component,component_test=production_sources(b.ROOT/(b.COMPONENT_TEST+'verify-city-street-response.sh'),'CityStreetResponseChecks.swift',9)
    b.require('standalone component sources not contained in integrated source union',set(component).issubset(set(session)))
    print('NATIVE_CITY_STREET_OWNER_SOURCE_LISTS_EXACT session=27 component=9',flush=True)
    if mode=='validate-only':
        print('Source/receipt only: no re-run of owner qualified Linux physics, no Apple claim',flush=True);return
    b.require('Actual Apple ARM64 runner required',platform.system()=='Darwin' and platform.machine()=='arm64')
    run(['xcodebuild','-version']);sdk=run(['xcrun','--sdk','iphoneos','--show-sdk-path'])
    b.require('actual iPhoneOS SDK unavailable',Path(sdk).is_dir())
    run(['xcrun','--sdk','iphoneos','--show-sdk-version']);run(['xcrun','--sdk','iphoneos','swiftc','--version'])
    run(['xcrun','--sdk','iphoneos','swiftc','-swift-version','5','-parse-as-library','-typecheck','-target','arm64-apple-ios16.0','-sdk',sdk,*session])
    print('NATIVE_CITY_STREET_ACTUAL_IPHONEOS_SDK_TYPECHECK_PASS target=arm64-apple-ios16.0; production source only, not device build/run',flush=True)
    swift=['xcrun','swiftc'];run([*swift,'--version'])
    with tempfile.TemporaryDirectory() as work:
        root=Path(work);shared=[*swift,'-O','-module-cache-path',root/'modules','-swift-version','5','-parse-as-library']
        # Compile exact integrated owner once. Separate flags select existing
        # x15 wall-only gate and x17 integrated wall+street gate unchanged.
        session_exe=root/'session';component_exe=root/'component';fixture=b.ROOT/b.FIXTURE
        run([*shared,*session,session_test,'-o',session_exe])
        run([session_exe,fixture,bundle/'tower-session.json','--tower'],[
            '3484 independent native source wall-session feedback ticks','367155 original source comparisons',
            '8 unsupported branches refused twice atomically','source Float32 patch words/cooldown/time exact'])
        print('NATIVE_CITY_X15_CANONICAL_APPLE_PASS',flush=True)
        run([*shared,*component,component_test,'-o',component_exe])
        run([component_exe,fixture,bundle/'street-component.json'],[
            '12480 exact actual source probes, 7084 clear, 5709 source knocks','161 independently chained history/expiry/capacity steps, 860 actual City.step post-wheel seams',
            '270020 original source physical comparisons','Actual 128 active FIFO cap, 4-event queue, lifetime exact'])
        print('NATIVE_CITY_X16_CANONICAL_APPLE_COMPONENT_PASS (not full independent driving)',flush=True)
        run([session_exe,fixture,bundle/'street-session.json','--street'],[
            '8662 independent native source street-session feedback ticks; 16 real ordered knocks','1277 actual live-site suppressions',
            '886175 original source physical comparisons','8 unsupported branches refused twice atomically','source patch Float32/cooldown/time exact'])
        print('NATIVE_CITY_X17_CANONICAL_APPLE_CLOSED_LOOP_PASS',flush=True)
    print('NATIVE_CITY_STREET_CANONICAL_APPLE_PASS profile=node24LinuxX64 strict_original_gates=unchanged no_JS_intermediates_in_session=true',flush=True)


parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('mode',choices=('validate-only','require-apple'));parser.add_argument('bundle',type=Path);args=parser.parse_args()
qualify(args.bundle.absolute(),args.mode)
