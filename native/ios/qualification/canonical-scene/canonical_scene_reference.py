#!/usr/bin/env python3
"""Read-only qualification: reuse the already-passed canonical reference.

The original strict gate is NOT executed or changed. Authenticate its actual
prior run and immutable artifacts, then bind real wheel/crest source witnesses
to the same source trajectory and the new read-only qualification run.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[4]
BASE = '7d0210069d27d2e148cdae91192365f02a593f5b'
BASE_TREE = '9a7806ef88bb7452e1d137048f7b5b439547893c'
PIN = '2bb35b1ea71b80acae63d5effbf8e616adc08274'
TREE = 'bdbde5d7dbbece7035d350a02891de8e59e17daf'
RUN = 52244957849
ATTEMPT = 2
BRANCH = 'agent-x/ios-native-canonical-linux-oracle-20261228'
WORKFLOW = '.github/workflows/highway-native-canonical-linux-oracle.yml'
REPO = 'triple6xseven/highway'
ARTIFACTS = {
    'primitives': (18030123099, f'native-canonical-primitives-{BASE}-2', 'sha256:872d4ad6edeed80c7cff133b0efd38fa5f48472cdcb31e7cec4511923007aaa2'),
    'trajectory': (18031316021, f'native-canonical-trajectory-{BASE}-2', 'sha256:53e4b07d828c0282c260899ac260b0d2e4a6935ba6d2d568a775cc0ecf6d8d4c'),
    'apple': (18030957642, f'native-apple-canonical-evidence-{BASE}-2', 'sha256:43e2bda37b5ea7df32b1221e727a8f436e4001c9e2e8907a9c1fdccdbf3a0ab1'),
}
JOBS = {'oracle': 161574825048, 'apple': 161575036441}
RUNTIME = 'linux/x64 Node v24.24.0 V8 13.6.233.17-node.66'
# Exact original source outputs independently captured on the named runtime.
FILES = {
    'wheel-oracle.json': {'bytes': 3164900, 'sha256': '3e5f5795e1846f740115f726992fb92e8e057d260d0bc2bac44bb8f211f0f180'},
    'crest-oracle.json': {'bytes': 13576712, 'sha256': '8200fb43b86ff6cbd7c871f9612a3f886632fba313e5ecaa15611eabdbaf4f95'},
}
# Import unchanged owner's canonical byte/receipt verifier. It will verify
# historical exact receipt explicitly, not rebind the old artifact's identity
# to this unrelated current GitHub run or rewrite the original manifest.
spec = importlib.util.spec_from_file_location('reference_bundle', ROOT / 'native/ios/core/physics/math/tests/reference_bundle.py')
reference = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reference)
OLD_RECEIPT = {'schema': 1, 'candidate_sha': BASE, 'physics_source': PIN, 'physics_tree': TREE,
               'runtime': RUNTIME, 'run_id': str(RUN), 'run_attempt': str(ATTEMPT), 'files': reference.FILES}


def require(c, label):
    if not c:
        raise ValueError(label)


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args], text=True).strip()


def read_json(path, limit):
    st = path.lstat()
    require(stat.S_ISREG(st.st_mode) and 0 < st.st_size <= limit, 'bad receipt/fixture file ' + str(path))
    return json.loads(path.read_bytes())


def source_tree():
    require(git('rev-parse', BASE + '^{tree}') == BASE_TREE, 'wrong exact qualified base tree')
    require(git('rev-parse', PIN + ':src') == TREE and git('rev-parse', 'HEAD:src') == TREE, 'wrong original reference source')
    require(subprocess.run(['git', '-C', str(ROOT), 'merge-base', '--is-ancestor', BASE, 'HEAD']).returncode == 0, 'base is not an ancestor')
    changes = git('diff', '--name-only', BASE, 'HEAD').splitlines()
    require(all(p.startswith('native/ios/qualification/canonical-scene/') or p == '.github/workflows/highway-native-canonical-scene-qualification.yml' for p in changes), 'non-qualification source changed')
    require(subprocess.run(['git', '-C', str(ROOT), 'diff', '--quiet', 'HEAD', '--']).returncode == 0, 'dirty tracked source')
    require(reference.PIN == PIN and reference.TREE == TREE and reference.RUNTIME == RUNTIME, 'original verifier drift')


def verify_metadata(run, jobs, artifacts):
    require(run['id'] == RUN and run['run_attempt'] == ATTEMPT and run['head_sha'] == BASE and
            run['head_branch'] == BRANCH and run['path'] == WORKFLOW and run['repository']['full_name'] == REPO and
            run['status'] == 'completed' and run['conclusion'] == 'success', 'wrong or unsuccessful canonical run attempt')
    for name, jid in JOBS.items():
        matches = [j for j in jobs['jobs'] if j['id'] == jid]
        require(len(matches) == 1, 'canonical job identity missing: ' + name)
        j = matches[0]
        require(j['name'] == name and j['run_id'] == RUN and j['run_attempt'] == ATTEMPT and j['head_sha'] == BASE and
                j['status'] == 'completed' and j['conclusion'] == 'success', 'wrong or unsuccessful canonical job: ' + name)
    for key, (aid, name, digest) in ARTIFACTS.items():
        matches = [a for a in artifacts['artifacts'] if a['id'] == aid]
        require(len(matches) == 1, 'canonical artifact missing: ' + key)
        a = matches[0]
        require(a['name'] == name and a['digest'] == digest and a['expired'] is False and
                a['workflow_run']['id'] == RUN and a['workflow_run']['head_sha'] == BASE, 'altered/expired canonical artifact: ' + key)


def verify_prior(run, jobs, artifacts, primitives, trajectory, apple):
    source_tree()
    verify_metadata(read_json(run, 1024*1024), read_json(jobs, 2*1024*1024), read_json(artifacts, 4*1024*1024))
    reference.verify_members(primitives, ('trig-words.txt',), OLD_RECEIPT)
    reference.verify_members(trajectory, ('tilted-oracle.json',), OLD_RECEIPT)
    require(stat.S_ISDIR(apple.lstat().st_mode) and {p.name for p in apple.iterdir()} == {'apple-canonical.log'}, 'unexpected prior evidence membership')
    log_path = apple / 'apple-canonical.log'
    require(stat.S_ISREG(log_path.lstat().st_mode) and 0 < log_path.stat().st_size <= 4*1024*1024, 'invalid prior Apple evidence file')
    log = log_path.read_text(encoding='utf-8')
    require('NATIVE_CANONICAL_LINUX_REFERENCE_VERIFIED ' + BASE in log, 'prior original oracle verification marker missing')
    direct = [line for line in log.splitlines() if 'NATIVE_PINNED_REFERENCE_BITS_PASS ' in line]
    require(len(direct) == 1 and 'directWords=73218' in log and all(str(n) in direct[0] for n in (20888,20400,15965)), 'prior direct canonical words pass missing')
    strict = [line for line in log.splitlines() if 'NATIVE_TILTED_STRICT_PASS ' in line]
    require(len(strict) == 1 and all(field in strict[0] for field in ('strictTicks=10200', 'strictFields=897609', 'strictAirRail=93',
            'strictBody=675', 'strictEarly=1', 'maxAbs=2.177671376557555e-09')), 'prior exact successful Apple numerical receipt absent')
    print(f'NATIVE_CANONICAL_PRIOR_APPLE_VERIFIED source={BASE} run={RUN} attempt={ATTEMPT} directWords=73218 strictTicks=10200 strictFields=897609; no numerical rerun')


def link(trajectory_file, wheel_file, crest_file):
    reference.digest(trajectory_file, reference.FILES['tilted-oracle.json'])
    reference.digest(wheel_file, FILES['wheel-oracle.json'])
    reference.digest(crest_file, FILES['crest-oracle.json'])
    original = read_json(trajectory_file, 44*1024*1024)
    wheel = read_json(wheel_file, 4*1024*1024)
    crest = read_json(crest_file, 14*1024*1024)
    require(original['pin'] == PIN and original['mathRuntime'] == RUNTIME and wheel['pin'] == PIN and wheel['tree'] == TREE and
            crest['pin'] == PIN and crest['ruleset'] == original['ruleset'], 'inconsistent original source/ruleset identity')
    traces = {s['name']: s['rows'] for s in original['scenarios']}
    require(sum(len(r) for r in traces.values()) == 10200, 'incomplete canonical source')
    keys = {'right': 'right-physical', 'left': 'left-physical', 'guided': 'guided-full'}
    seen = set()
    by_key = {}
    for row in wheel['rows']:
        label = (row['name'], row['tick'])
        require(label not in seen and row['name'] in keys and 1 <= row['tick'] <= len(traces[keys[row['name']]]), 'duplicate/noncanonical wheel row')
        seen.add(label);by_key[label] = row
        origin = traces[keys[row['name']]][row['tick']-1]
        g = origin['expected']['ground'];s = g['suspension'];m = g['motion'];a = g['assists'];f = origin['expected']['crest']
        expected = {'command': origin['command'], 'rack': a['wheelAngle'], 'station': m['s'], 'lateral': m['x'],
                    'rigidRoll': s['tumbleRoll'], 'springPitch': s['pitch'], 'springRoll': s['roll'],
                    'travel': s['deflection'], 'airY': f['airY'], 'airPitch': s['airPitch']}
        require(all(row[k] == v for k,v in expected.items()), f'different original wheel/trajectory input or state: {label}')
    require(len(seen) == 2698 and sum(k[0] == 'guided' for k in seen) == 2460 and
            sum(k[0] == 'left' for k in seen) == 119 and sum(k[0] == 'right' for k in seen) == 119, 'incomplete source rack join')
    right350=traces['right-physical'][349]['expected'];right371=traces['right-physical'][370]['expected']
    require(right350['crest']['airborne'] and right350['ground']['assists']['wheelAngle'] > .1 and
            right350['ground']['suspension']['tumbleRoll'] != 0 and ('right',350) in seen and
            not right371['crest']['airborne'] and right371['crest']['landings'] == 1 and ('right',371) in seen and
            traces['guided-full'][2614]['rawLanding']['height'] > 0 and ('guided',2615) in seen, 'missing actual combined airborne rack/later contact witness')
    # The crest variants diverge intentionally when their real inputs change;
    # prove source equality only over the identical initial command prefixes.
    lengths = {'nitro': 360, 'brake': 321, 'coast': 321, 'air-steer': 321, 'rolled-refusal': 310, 'long': 360}
    actual = {s['name']:s['rows'] for s in crest['scenarios']};actual['long'] = crest['long']
    require(set(actual) == set(lengths), 'wrong crest scenario set')
    for name, rows in actual.items():
        source = traces['straight'];prefix=0
        for a,b in zip(rows,source):
            if a['command'] != b['command']:break
            require(a['expected'] == b['expected'], f'crest full-state source prefix mismatch: {name}/{prefix+1}')
            prefix+=1
        require(prefix == lengths[name], f'wrong common source command prefix {name}/{prefix}')
    print('NATIVE_CANONICAL_SCENE_SOURCE_LINK wheelRows=2698 exactCrestSnapshots=1993 right350AirborneRack=true right371Landed=true guided2615Early=true')


def scene_receipt():
    run, attempt = os.environ.get('GITHUB_RUN_ID'), os.environ.get('GITHUB_RUN_ATTEMPT')
    require(re.fullmatch(r'[1-9][0-9]*',run or '') and re.fullmatch(r'[1-9][0-9]*',attempt or ''), 'invalid new qualification run identity')
    return {'schema':1,'candidate_sha':git('rev-parse','HEAD'),'canonical_sha':BASE,'canonical_tree':BASE_TREE,
            'canonical_run_id':RUN,'canonical_run_attempt':ATTEMPT,'canonical_artifacts':ARTIFACTS,'canonical_jobs':JOBS,
            'physics_source':PIN,'physics_tree':TREE,'runtime':RUNTIME,'run_id':run,'run_attempt':attempt,
            'files':FILES,'wheelRows':2698,'crestCommonSnapshots':1993}


def verify_scene(trajectory, scene):
    source_tree()
    reference.verify_members(trajectory, ('tilted-oracle.json',), OLD_RECEIPT)
    require(stat.S_ISDIR(scene.lstat().st_mode) and {p.name for p in scene.iterdir()} == set(FILES)|{'scene-reference.json'},'unexpected scene reference directory membership')
    receipt=scene/'scene-reference.json'
    require(stat.S_ISREG(receipt.lstat().st_mode) and 0 < receipt.stat().st_size <= 8192 and receipt.read_bytes() == reference.encoded(scene_receipt()), 'wrong scene source receipt or run identity')
    link(trajectory/'tilted-oracle.json',scene/'wheel-oracle.json',scene/'crest-oracle.json')
    print(f'NATIVE_CANONICAL_SCENE_FIXTURES_VERIFIED source={git("rev-parse","HEAD")} prior={BASE} run={RUN} attempt={ATTEMPT}')


def generate(trajectory, scene):
    source_tree()
    reference.verify_members(trajectory, ('tilted-oracle.json',), OLD_RECEIPT)
    runtime=subprocess.check_output(['node','-p','`${process.platform}/${process.arch} Node ${process.version} V8 ${process.versions.v8}`'],text=True).strip()
    require(runtime == RUNTIME, 'scene source generation must use actual canonical Linux Node')
    scene.mkdir(parents=False,exist_ok=False)
    subprocess.run(['node',str(ROOT/'native/ios/renderer/live/vehicle/tests/generate-wheel-oracle.mjs'),str(scene/'wheel-oracle.json')],check=True)
    subprocess.run(['node',str(ROOT/'native/ios/core/physics/crest/tests/generate-crest-oracle.mjs'),str(scene/'crest-oracle.json')],check=True)
    link(trajectory/'tilted-oracle.json',scene/'wheel-oracle.json',scene/'crest-oracle.json')
    (scene/'scene-reference.json').write_bytes(reference.encoded(scene_receipt()))
    verify_scene(trajectory,scene)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=('verify-prior','generate','verify-scene','local-link'))
    parser.add_argument('paths',nargs='+',type=Path)
    a=parser.parse_args();paths=[p.absolute() for p in a.paths]
    if a.action=='verify-prior' and len(paths)==6:verify_prior(*paths)
    elif a.action=='generate' and len(paths)==2:generate(*paths)
    elif a.action=='verify-scene' and len(paths)==2:verify_scene(*paths)
    elif a.action=='local-link' and len(paths)==3:
        source_tree();link(*paths);print('NATIVE_CANONICAL_SCENE_LOCAL_LINK bytes/source only; no prior GitHub or Apple claim')
    else:parser.error('expected verify-prior RUN JOBS ARTIFACTS PRIMITIVES TRAJECTORY APPLE; generate/verify-scene TRAJECTORY SCENE; or local-link TRAJECTORY_FILE WHEEL_FILE CREST_FILE')
