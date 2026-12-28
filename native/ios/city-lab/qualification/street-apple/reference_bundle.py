#!/usr/bin/env python3
"""Exact original City wall/street qualification, immutable Linux reference."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
# Immutable x17 source tree, committed by the owner; the actual source anchor
# SHA is discovered from the current branch ancestry (UI upload may use a
# different commit ID for exactly the same reviewed tree).
NATIVE_TREE = '81713df373cb7bce00cc322b58b591a1265c73f3'
WORLD = 'native/ios/city-lab/world'
PIN = '9c9b6057e748332cb172de3b7a96a4158debb9c6'
PIN_TREE = 'b6ee798ba74c022ec92094864d083bbe56fb7cd1'
RUNTIME = 'linux/x64 Node v24.24.0 V8 13.6.233.17-node.66'
BRANCH = 'refs/heads/agent-x/ios-native-city-street-apple-20261228'
SCOPE = 'native/ios/city-lab/qualification/street-apple/'
WORKFLOW = '.github/workflows/highway-native-city-street-apple.yml'
SESSION_TEST = WORLD + '/vehicle-session/tests/'
COMPONENT_TEST = WORLD + '/vehicle-street-response/tests/'
FIXTURE = WORLD + '/fixtures/HeliosOrbitalTiles.json'
SOURCE_FILES = {
    SESSION_TEST+'generate-session-oracle.mjs': '839f7ade46ffce4f2b3b24c4de321485305fab9e1ea0e03ad6bace2920e22111',
    SESSION_TEST+'CityVehicleSessionChecks.swift': '0e4497a35dd9c65b10cf62df7401fe07aafd9115094c847a02a315a2fe86cfb4',
    SESSION_TEST+'verify-city-vehicle-session.sh': '137f3d6858e622b98804f30b005009c5a9cd9eb036d9da39321ac0ac07aa77f5',
    COMPONENT_TEST+'generate-street-oracle.mjs': 'c546cf669ec40ccf5ade39f5c3d9355d4fe0f5f7af4d32faf746820425a5f96d',
    COMPONENT_TEST+'CityStreetResponseChecks.swift': '56c68f127e9359487aabff4c180b877cba4ada8fc1da696e13ee87c0e41b1b2d',
    COMPONENT_TEST+'verify-city-street-response.sh': '01b29d313e08a94c7542e354a86905f8ee119d8b1e39d2a686b3cdcaa14827f8',
    FIXTURE: '4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0',
}
SOURCE_TREES = {'src':'bdbde5d7dbbece7035d350a02891de8e59e17daf', WORLD:'c202119093e59e6c086e914dfd25d29f9682231c', 'native/ios/core/physics':'26a62ebd47d92f6cdb5defea824ec21b9e17bf93'}
# Independently repeated actual original generators on the named runtime.
FILES = {
    'tower-session.json': {'bytes':9977761, 'sha256':'33fee37c41a546cbe695e1bf2537f7671b1467f4175de71765c185f95e1e63bf'},
    'street-component.json': {'bytes':16233612, 'sha256':'5d3c0eab8e1b6a4700b8b6f1eef713cc53f9e6c0df80d22d13992ca70a14e346'},
    'street-session.json': {'bytes':31901450, 'sha256':'879a6eadbd24e36e6e83026a15ed5e069abebe9c31fd9e6659c3827a8617aada'},
}
GENERATORS = {
    'tower-session.json': (SESSION_TEST+'generate-session-oracle.mjs', ['--tower']),
    'street-component.json': (COMPONENT_TEST+'generate-street-oracle.mjs', []),
    'street-session.json': (SESSION_TEST+'generate-session-oracle.mjs', ['--street']),
}
RECEIPT = 'reference.json'
# Do not interpret intermediate x16 direct component witnesses as an
# independently integrated driving trajectory. x15/x17 actual session
# tapes are independently stepped from raw commands; x16 is supplementary.
COUNTS = {'tower_session_ticks':3484, 'tower_boundary_refusals':8, 'street_component_direct':12480,
          'street_component_chained':161, 'street_component_actual_seams':860,
          'street_session_ticks':8662, 'street_session_boundary_refusals':8}
TOWER_TAPES = [800,860,420,420,260,480,220,0,0,0,0,23,0,0,1]
STREET_TAPES = [120,2350,2350,160,2350,150,90,140,260,480,100,0,0,0,0,0,0,1,111]


def require(description, condition):
    if not condition:
        raise ValueError(description)


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args], text=True).strip()


def hash_file(path, length=None):
    info = path.lstat()
    require('not a regular bounded file: '+path.name, stat.S_ISREG(info.st_mode) and info.st_size>0 and (length is None or info.st_size==length))
    h=hashlib.sha256()
    with path.open('rb') as f:
        while block:=f.read(65536):
            h.update(block)
    return h.hexdigest()


def expected_receipt():
    require('wrong original City pin/tree', git('rev-parse', PIN+':src')==PIN_TREE)
    anchor = None
    for line in git('log','--first-parent','-n','24','--format=%H:%T','HEAD').splitlines():
        sha,tree=line.split(':')
        if tree==NATIVE_TREE:
            anchor=sha;break
    require('exact reviewed x17 source tree absent from candidate ancestry', anchor is not None)
    for path,expected in SOURCE_TREES.items():
        require('changed source tree: '+path, git('rev-parse','HEAD:'+path)==expected)
    for path,expected in SOURCE_FILES.items():
        require('changed original fixture or source gate: '+path, hash_file(ROOT/path)==expected)
    changes=git('diff','--name-status',anchor,'HEAD').splitlines()
    require('not isolated qualification additions', bool(changes) and all(line.startswith('A\t') and (line[2:]==WORKFLOW or line[2:].startswith(SCOPE)) for line in changes))
    require('dirty tracked candidate', subprocess.run(['git','-C',str(ROOT),'diff','--quiet','HEAD','--']).returncode==0)
    sha,tree=git('rev-parse','HEAD'),git('rev-parse','HEAD^{tree}')
    run,attempt=os.environ.get('GITHUB_RUN_ID'),os.environ.get('GITHUB_RUN_ATTEMPT')
    if run is None and attempt is None:
        require('incomplete CI identity', not any(os.environ.get(k) for k in ('GITHUB_SHA','GITHUB_REF','GITHUB_REPOSITORY')))
    else:
        require('invalid CI run or attempt', re.fullmatch(r'[1-9][0-9]*',run or '') is not None and re.fullmatch(r'[1-9][0-9]*',attempt or '') is not None)
        require('not exact candidate CI branch/repository/SHA', os.environ.get('GITHUB_SHA')==sha and os.environ.get('GITHUB_REF')==BRANCH and os.environ.get('GITHUB_REPOSITORY')=='triple6xseven/highway')
    return {'schema':1,'candidate_sha':sha,'candidate_tree':tree,'native_source_sha':anchor,'native_source_tree':NATIVE_TREE,
            'original_city_source':PIN,'original_city_tree':PIN_TREE,'canonical_runtime':RUNTIME,'run_id':run,'run_attempt':attempt,
            'source_trees':SOURCE_TREES,'source_files':SOURCE_FILES,'files':FILES,'witness_counts':COUNTS}


def encoded(data):
    return (json.dumps(data,sort_keys=True,indent=2)+'\n').encode()


def verify_oracle(path):
    description=FILES[path.name]
    require('wrong canonical digest: '+path.name,hash_file(path,description['bytes'])==description['sha256'])
    obj=json.loads(path.read_bytes())
    require('wrong actual original City identity',obj['sourceRevision']==PIN and obj['sourceTree']==PIN_TREE)
    if path.name=='street-component.json':
        require('wrong actual standalone x16 direct/linked counts', len(obj['direct'])==12480 and sum(len(t['rows']) for t in obj['traces'])==161 and sum(len(t['rows']) for t in obj['live'])==860)
        require('wrong actual x16 coverage',len(obj['coverage']['kinds'])==15 and obj['coverage']['multi']==311 and obj['coverage']['heavy']==472 and obj['coverage']['negZero']==1319)
    else:
        tower=path.name=='tower-session.json';tapes=TOWER_TAPES if tower else STREET_TAPES
        require('changed actual complete raw-command traces', [len(t['rows']) for t in obj['traces']]==tapes)
        require('changed actual positive/negative source coverage', sum(len(t['rows']) for t in obj['traces'])==(3484 if tower else 8662) and sum(t['blocked'] is not None for t in obj['traces'])==8)
        require('unexpected standalone probes in session oracle',obj['probes']==[] and obj['contactKinds']==[])


def verify(bundle):
    receipt=expected_receipt()
    require('reference bundle is not a real directory',stat.S_ISDIR(bundle.lstat().st_mode))
    require('unexpected artifact membership',{p.name for p in bundle.iterdir()}==set(FILES)|{RECEIPT})
    path=bundle/RECEIPT; info=path.lstat()
    require('invalid bounded receipt file',stat.S_ISREG(info.st_mode) and 0<info.st_size<=8192)
    require('wrong exact candidate/original source/current run attempt receipt',path.read_bytes()==encoded(receipt))
    for name in FILES:
        verify_oracle(bundle/name)
    print('NATIVE_CITY_STREET_CANONICAL_VERIFIED',receipt['candidate_sha'],receipt['native_source_sha'],RUNTIME,'x15=3484 x16=12480+161+860 x17=8662; original source bytes only',flush=True)
    return receipt


def generate(bundle):
    runtime=subprocess.check_output(['node','-p','`${process.platform}/${process.arch} Node ${process.version} V8 ${process.versions.v8}`'],text=True).strip()
    require('canonical City reference requires exact original Node Linux x64 profile',runtime==RUNTIME)
    receipt=expected_receipt();bundle.mkdir(parents=False,exist_ok=False)
    try:
        for name,(generator,args) in GENERATORS.items():
            subprocess.run(['node',str(ROOT/generator),str(bundle/name),*args],check=True)
            verify_oracle(bundle/name)
        (bundle/RECEIPT).write_bytes(encoded(receipt));verify(bundle)
    except BaseException:
        shutil.rmtree(bundle);raise


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('action',choices=('generate','verify'));parser.add_argument('bundle',type=Path);args=parser.parse_args()
    (generate if args.action=='generate' else verify)(args.bundle.absolute())
