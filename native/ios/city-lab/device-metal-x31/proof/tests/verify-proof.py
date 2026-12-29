"""Portable X31 proof-policy + actual source composition checks; never device GPU evidence."""
import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import tempfile

HERE=Path(__file__).resolve().parent
PROOF=HERE.parent
LAB=PROOF.parents[1]
sys.dont_write_bytecode=True

def run(*a,**kw):
    return subprocess.run(list(map(str,a)),check=True,**kw)

def main():
    if len(sys.argv)!=2:raise ValueError('host checks require exact staged Generated fixture root')
    asset=Path(sys.argv[1]).resolve()
    cc=os.environ.get('SWIFTC','swiftc')
    q=LAB/'frame/x30-composition-qualification/verify-perspective-scene.py'
    spec=importlib.util.spec_from_file_location('x30_scene_source_list',q)
    scene=importlib.util.module_from_spec(spec);spec.loader.exec_module(scene)
    x30=scene.sources(False)
    expected=LAB/'frame/x30-composition-qualification/PerspectiveSceneChecks.swift'
    if x30.count(expected.resolve())!=1:raise ValueError('wrong previous perspective test source list')
    x30.remove(expected.resolve())
    fixture=Path(os.environ.get('X31_FIXTURE_SOURCE',PROOF.parent/'fixture/CityX31DeviceFixture.swift')).resolve()
    if not fixture.is_file():raise ValueError('missing actual exact X31 fixture owner')
    with tempfile.TemporaryDirectory() as work:
        tmp=Path(work)
        common=['-Onone','-swift-version','5','-parse-as-library','-module-cache-path',tmp/'modules']
        policy=PROOF/'CityX31ProofPolicy.swift';runner=PROOF/'CityX31DeviceProofRunner.swift'
        run(cc,*common,policy,runner,HERE/'CityX31ProofPolicyChecks.swift','-o',tmp/'policy')
        run(tmp/'policy')
        defs=['HIGHWAY_ASSET_CONTRACT_HOST_ONLY','HIGHWAY_PALM_PACK_HOST_ONLY','HIGHWAY_CITY_TERRAIN_HOST_ONLY',
            'HIGHWAY_CITY_VISUAL_REPLAY_HOST_ONLY','HIGHWAY_STOCK_TERRAIN_HOST_ONLY','HIGHWAY_CITY_STAGE_HOST_ONLY',
            'HIGHWAY_CITY_CHASE_VIEW','HIGHWAY_CITY_CHASE_HOST_ONLY']
        flags=[piece for value in defs for piece in ('-D',value)]
        inputs=x30+[policy,PROOF/'CityX31PerspectiveProof.swift',fixture,HERE/'CityX31PerspectiveProofChecks.swift']
        print('X31 compiling '+str(len(inputs))+' actual CPU source files, exact fixture owner and one main',flush=True)
        run(cc,*common,'-whole-module-optimization',*flags,*inputs,'-o',tmp/'source')
        run(tmp/'source',asset)
if __name__=='__main__':
    main()
