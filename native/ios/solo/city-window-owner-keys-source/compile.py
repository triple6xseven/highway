#!/usr/bin/env python3
"""Tiny actual 4 source-owner Linux probe; no full Stage or IPA compile."""
from pathlib import Path
import hashlib,os,subprocess,sys,json
here=Path(__file__).resolve().parent
health,candidate,terrain,height,tape,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists() and out.parent.is_dir();out.mkdir()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
files={health/'CityTileArchive.swift':'f2afd6ff75b8d9c5ae1797462060c9703ce960a8794141a563d4e5d6f7ec0963',candidate/'CityTileArchive.swift':'313a05518cc05688ba930b0b70cf67e1f935f28dae8c0f9e2d4f5cd858cd0de5',health/'CityFullHeightStore.swift':'5f246d6a7d7ef5ecaffc8d2105e885999eeb982f36bea4da544375f8ba92de78',health/'CityRouteStopEvidence.swift':'218a98684dd7d15cd7899430a6ad68656710767caa6788f6b960f62dedb9ce00',health/'CityHeliosAdmission.swift':'4da6998e90b702e4c6e7c7e1c70b4c03287c459d0d33b7eb11d80cf5b17f4ab7',terrain:'1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949',height/'height.bin':'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a',height/'height.json':'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42',tape:'c93c842239266192224a382aa7ee224960aeeb6e08d7d72a3f81e0c2e828c0c1',here/'alloc-count.c':'ff3307f2fb47c8cfaa1b6e83cbaa96c949a43afc10e9f149513e484a2ca39ba2',here/'counter-check.c':'7981bef11a39a848a2556a7fb3f5516c2a2e74ccc9f93c003d6f08e8d3993abb'}
assert all(sha(p)==h for p,h in files.items())
# Use the exact ORIGINAL getter body as read-only reference, and exact original
# pure admission enum (not the session adapter requiring full Stage). No fake
# types, substituted terrain or altered source math.
original=(health/'CityTileArchive.swift').read_text();old='    var tileIDs:[Int]{tiles.keys.sorted()}';assert original.count(old)==1
probe=out/'CityTileArchive.swift';probe.write_text((candidate/'CityTileArchive.swift').read_text()+'\nextension CityTileWindow {\n'+old.replace('tileIDs:','exactOriginalGetterForProbe:')+'\n}\n')
s=(health/'CityHeliosAdmission.swift').read_text();cut=s.index('/// One stage-run-local binding.');assert s[cut:].startswith('/// One stage-run-local binding.');pure=out/'CityHeliosAdmission.swift';pure.write_text(s[:cut]);
run=lambda *args,**kw:subprocess.run(list(map(str,args)),check=True,**kw)
lib=out/'libwindowcount.so';counter=out/'counter-check';run('cc','-O2','-fPIC','-shared',here/'alloc-count.c','-o',lib);run('cc','-O2',here/'counter-check.c','-L'+str(out),'-lwindowcount','-Wl,-rpath,'+str(out),'-o',counter);env=dict(os.environ,LD_PRELOAD=str(lib));run(counter,env=env)
flags=['HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE'];swiftc=os.environ.get('SWIFTC','swiftc')
cmd=[swiftc,'-swift-version','5','-whole-module-optimization','-O','-num-threads','1',*[x for f in flags for x in ('-D',f)],probe,health/'CityFullHeightStore.swift',health/'CityRouteStopEvidence.swift',pure,here/'Checks.swift','-L',out,'-lwindowcount','-Xlinker','-rpath','-Xlinker',out,'-o',out/'probe']
print('OWNER_KEY_SOURCE_PROBE_COMPILE',len(cmd),'fourActualOwnersWithExactPureAdmissionExtraction=true',flush=True);run(*cmd)
run(out/'probe',terrain,height,tape,out/'RESULT.json',env=env)
