#!/usr/bin/env python3
"""Extend exact qualified #85 witness in private scratch, not a second renderer."""
from pathlib import Path
import hashlib,sys,os
assert __debug__
here=Path(__file__).resolve().parent
previous=Path(os.environ.get('CITY_CLOSE_LOCAL_METAL',here.parent/'city-camera-close-metal')).resolve()
H=lambda b:hashlib.sha256(b).hexdigest()
source=previous/'qualify.py';assert H(source.read_bytes())=='bae53043d78810653cbb931929aedcaf6b730848d2fe6fd598f92b05d591f61c'
assert H((previous/'CloseOffscreenFrames.swift.txt').read_bytes())=='2063c428145105cf6e2b12cd5d8833a8ad4d38f9b6ea4246c2b160cf5f39bddc' and H((previous/'PortraitIsolationChecks.swift').read_bytes())=='bea827cf23c9e5f757b8c5fbdc9faac009be596b07122343d9d4f2fb5858054d'
code=source.read_text()
def replace(a,b):
    global code
    assert code.count(a)==1,(a,code.count(a));code=code.replace(a,b,1)
replace("P=json.loads((here/'GRAPH.json').read_bytes())","P=json.loads((here/'GRAPH.json').read_bytes());P['overlays']=P['cityOverlays']")
replace("repo/'native/ios/solo/downhill-orchard-product/PRODUCT-FLAGS.json'","repo/'native/ios/solo/downhill-ember-aurora-product/PRODUCT-FLAGS.json'")
replace("==79 and H(C(b))=='513f7c7c19499adb53a486152adad9f72fff20f15bc83596214d787ec59a6022'","==83 and H(C(b))=='ddca41a8f385668166f6db7af406af6e725593431a2c35d80743aee1c853b220'")
replace("==80 and H(C(f))==P['flagsSHA256']","==84 and H(C(f))==P['flagsSHA256']")
# No fixture changes. Same previously qualified legal-landscape slice, exact hash.
replace("(here/'CloseOffscreenFrames.swift.txt').is_file()","(previous/'CloseOffscreenFrames.swift.txt').is_file()")
replace("(here/'CloseOffscreenFrames.swift.txt').read_text()","(previous/'CloseOffscreenFrames.swift.txt').read_text()")
replace("sha(here/'PortraitIsolationChecks.swift')","sha(previous/'PortraitIsolationChecks.swift')")
# The private generated runner uses the actual union graph with the fourteen
# additional route leaves and four flags. It still keeps the same City shaders,
# resources, tapes, actual source fixture and all 29+6 renderer checks.
anchor="s=exact(s,'len(flags)==len(set(flags))==60','len(flags)==len(set(flags))==61');py.write_text(s)"
addition="""s=exact(s,'len(flags)==len(set(flags))==60','len(flags)==len(set(flags))==61')
    s=exact(s,'len(roster)==460','len(roster)==483')
    s=exact(s,"names=sorted(selected)+['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift']","names=sorted(selected)+['NativeRideChaseProfile.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift','SaffronRoadRibbon.swift','SaffronPassRoute.swift','SaffronRouteData.generated.swift','NativeSoloEditionMenuPublication.swift','NativeSoloLaunchGate.swift']+[n+'.swift' for name in ('Ember','Aurora') for n in (name+'PassRoute',name+'RailContact',name+'RouteData.generated','Grounded'+name+'Ride',name+'RuntimePackets',name+'RenderDomain',name+'RuntimeSceneRenderer')]")
    s=exact(s,'len(names)==len(set(names))==272','len(names)==len(set(names))==291')
    s=exact(s,'len(paths)==274 and len({p.name for p in paths})==274','len(paths)==293 and len({p.name for p in paths})==293')
    s=exact(s,"'HIGHWAY_CITY_CLOSE_CHASE_SOURCE']","'HIGHWAY_CITY_CLOSE_CHASE_SOURCE','HIGHWAY_NATIVE_EMBER_ROUTE','HIGHWAY_NATIVE_EMBER_PERIODIC_RENDER','HIGHWAY_NATIVE_AURORA_ROUTE','HIGHWAY_NATIVE_AURORA_PERIODIC_RENDER']")
    s=exact(s,"len(flags)==len(set(flags))==61 and 'HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION' in flags","len(flags)==len(set(flags))==65 and H(C(flags))=='da23ecf1b8afb02bdd2ae2512f4e9455a6cfbfa971124349a9da3235c0f05f99' and 'HIGHWAY_CITY_X_ORCHID_1166_CONTACT_QUALIFICATION' in flags")
    py.write_text(s)"""
replace(anchor,addition)
replace("len(pr['actualSwiftPins'])==274 and len(pr['flags'])==61", "len(pr['actualSwiftPins'])==293 and len(pr['flags'])==65 and H(C(pr['flags']))=='da23ecf1b8afb02bdd2ae2512f4e9455a6cfbfa971124349a9da3235c0f05f99'")
replace("len(neg['flags'])==62 and len(neg['actualStageSourcePins'])==261", "len(neg['flags'])==88 and H(C(neg['flags']))=='70f69ea34fa50746b7e109d6bf9fef593c62afc298be0c8d92be4e954c6f9786' and len(neg['actualStageSourcePins'])==316")
replace("len(neg['actualStageSourcePins'])==261 and all(r[n]==v for n,v in neg['actualStageSourcePins'].items())","len(neg['actualStageSourcePins'])==316 and H(C(neg['flags']))=='70f69ea34fa50746b7e109d6bf9fef593c62afc298be0c8d92be4e954c6f9786' and all(r[n]==v for n,v in neg['actualStageSourcePins'].items())")
replace("len(p['actualSwiftPins'])==274 and all(r[n]==v for n,v in p['actualSwiftPins'].items() if n in r and n!='CityPracticeStage.swift')","len(p['actualSwiftPins'])==293 and len(p['flags'])==65 and set(p['actualSwiftPins'])-set(r)=={'CityHeliosProductVisualAdmission.swift','AppleWestOffscreen.swift'} and p['actualSwiftPins']['CityHeliosProductVisualAdmission.swift']=='335c87b6cca9da8fbf7683bfcf85bb9f86666d855e79d284261635144efeff51' and all(r[n]==v for n,v in p['actualSwiftPins'].items() if n in r and n!='CityPracticeStage.swift')")
replace('import hashlib,json,subprocess,sys,platform,shutil,array,math','import hashlib,json,subprocess,sys,platform,shutil,array,math,os')
replace("assert neg['sourceRevision']==rev and neg['sourceGraph']","assert rev=='5051e54acc1c6deabf8920bbbe6a954010fc72ae' and neg['sourceRevision']==os.environ['GITHUB_SHA'] and neg['sourceGraph']")
assert sys.argv[1] in ('gpu','materialize') # full SDK has separate exact all-97 source check
# A distinct current union SDK source typecheck includes actual City UIKit
# owner, while full simulator and app bundle/link belong to separate package.
exec(compile(code,str(source),'exec'),{'__file__':str(Path(__file__).resolve()),'__name__':'__main__','previous':previous})
