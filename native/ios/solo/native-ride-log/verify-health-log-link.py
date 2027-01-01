#!/usr/bin/env python3
"""Link exact health+explicit Send log graph with normalized Build58 source seam.

The actual source projection preserves the prior Mac offscreen renderer core.
No actual new GPU run, signing/IPA, endpoint enablement or deployment.
"""
from pathlib import Path
import ast,hashlib,json,re,sys
BASE='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
GRAPH='223a4d1c1421b2d2d364107b771a05109b218584e204c502b1a42e49881e7ce7'
OLD_SDK_GRAPH='864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'
OLD_ROUTE='218a98684dd7d15cd7899430a6ad68656710767caa6788f6b960f62dedb9ce00'
NEW_ROUTE='bad2bdf555cc6f733d8fc7e0f5c4caa07db3a6634e6a70df9869247cf453a593'
OLD_CTRL='11ae8e56d631c5f69dc26c22b021747c612797001eeec781f7866fb76178bedf'
NEW_CTRL='97e2016bcb66ef4bc784e86c206296031fbf71e4ef180a3c6a53df2380302027'
OLD_TIDAL_CTRL='a1f13daa5cffcef04be9ad7860eba836c3353a6ed4963570dcccb72392c428a6'
NEW_TIDAL_CTRL='ae3c7ea460c5a7e1dec35c6f7c5aa93c0f8d88664f52e36d0a07be51c9719c55'
OLD_TIDAL_HUD='030e17f4f2d886adcc1a9deb19a92d58fa48db56db03423d2ab88cafc93ac400'
NEW_TIDAL_HUD='79b6b78e159a23d0b7b83ab3277b858c1043db7f6c05d72f32afa4ab752f9e74'
CLIENT_SHA='233c1080e15366962fe8ce32dabd2215a1202200957988844ac6fed6383aa182'
TRAIL='aecf575d8bef050caece26a5a962169d06232d0227c2e1ab9b11c6cb07ac43f4'
OLD_GLOW='5026ce0558adbe3c34217fcfa60767bd7ac17665e14593226b0757c4ee387a94'
OLD_MAC='a5c1e2c4cb65ebaee63c59bee7ed00b2e2fdf0ac27477dcdbab63c7b85861bc7'
NEW_MAC='9a47bb6ac476f9bab75b47d82075598a36b0ae77661ce87856b1a1f001f2ae8b'

PROJECTION_SHA='fa1c16c75659066e04dacd3895e336c9a2c74f12ac2e07874ae2e74adf85c5bc'
CONTROLLER='CityAsterionProductController.swift';ROUTE='CityRouteStopEvidence.swift'
TIDAL_CTRL='TidalLiveController.swift';TIDAL_HUD='TidalLiveHUD.swift';CLIENT='NativeRideLogSend.swift'
SEAMS={
 'native/ios/city-lab/app/helios-product-appearance-x44/ExpectedCombinedGraph.v1.json':'8bae71138b08edbc71d622aff894661007008f455418498df7a9392b59dee5c1',
 'native/ios/solo/city-stage-latency/apple-profile.py':'2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29',
 'native/ios/solo/product-package/integrated-gpu.py':'d25d4fba1a180ba7dffbd128b00b1f71e3689d71a9b741beb8510e58de599eaf',
 'native/ios/solo/city-product-57/apple/apple-scope48.py':'3e40831f8fde1bc44b227a0cfb9fc0f58a134eae75859b25b71371d4fe9971ef',
}
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(v):return (json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def pinned(p,h):
 assert p.is_file() and not p.is_symlink(),p
 r=p.read_bytes();assert sha(r)==h,(p,sha(r),h);return r
def graph(p,expected,count):
 paths=list(p.iterdir());assert len(paths)==count and all(q.suffix=='.swift' and q.is_file() and not q.is_symlink() for q in paths)
 files={q.name:q.read_bytes() for q in paths};rows={n:sha(b) for n,b in files.items()}
 assert sha(canon(rows))==expected,(p,sha(canon(rows)),expected)
 return files,rows
def mac_roster(repo,owner):
 rows=list(SEAMS);m=pinned(owner/rows[0],SEAMS[rows[0]]);p=pinned(repo/rows[1],SEAMS[rows[1]]).decode();g=pinned(repo/rows[2],SEAMS[rows[2]]).decode();a=pinned(repo/rows[3],SEAMS[rows[3]]).decode()
 original=json.loads(m)['candidate'];names={r['name'] for r in original};assert len(original)==len(names)==192
 excluded=ast.literal_eval(re.search(r'^EXCLUDED=(\{[^\n]+\})$',g,re.M).group(1));assert excluded<=names
 additional=set(re.search(r'additional=set\("([^"]+)"\.split\(\)\)',p).group(1).split())
 append=ast.literal_eval(re.search(r'include=\(names-build\.gpu\.EXCLUDED\)\|additional\|(\{[^}]+\})',a).group(1))
 selected=(names-excluded)|additional|append
 assert len(selected)==215 and ROUTE in selected and not selected&{CONTROLLER,TIDAL_CTRL,TIDAL_HUD,CLIENT}
 return selected
def normalized_route(old,new,trail):
 assert sha(old)==OLD_ROUTE and sha(new)==NEW_ROUTE and sha(trail)==TRAIL
 assert new==old+trail and b'CityRouteStopTrail' not in old and trail.count(b'struct CityRouteStopTrail:')==1
 return sha(new[:-len(trail)])
def trail_unused_in_offscreen(files,selected):
 assert set(files)>=selected
 assert [n for n in sorted(selected) if b'CityRouteStopTrail' in files[n]]==[ROUTE]
 assert not any(b'NativeRideLogSend' in files[n] or b'NativeRideLogWire' in files[n] for n in selected)
def prove(repo,owner,base,final):
 old,og=graph(base,BASE,344);new,ng=graph(final,GRAPH,345)
 assert set(ng)==set(og)|{CLIENT} and CLIENT not in og and ng[CLIENT]==CLIENT_SHA
 changed={n for n in og if og[n]!=ng[n]};assert changed=={CONTROLLER,ROUTE,TIDAL_CTRL,TIDAL_HUD}
 assert (og[CONTROLLER],ng[CONTROLLER])==(OLD_CTRL,NEW_CTRL)
 assert (og[TIDAL_CTRL],ng[TIDAL_CTRL])==(OLD_TIDAL_CTRL,NEW_TIDAL_CTRL)
 assert (og[TIDAL_HUD],ng[TIDAL_HUD])==(OLD_TIDAL_HUD,NEW_TIDAL_HUD)
 assert (og['CityX44StreetPlacements.swift'],ng['CityX44StreetPlacements.swift'])==(OLD_GLOW,OLD_GLOW)
 trail=pinned(repo/'native/ios/solo/city-copy-health-trail/CityRouteStopTrail.swift.txt',TRAIL)
 prior=json.loads(pinned(repo/'native/ios/solo/city-product-58-packaging/MAC-PROJECTION.json','eb1b1128e28cbf15938743d1ebcfccdd913a93c45f9e888fae60b371294598f4'));assert prior['newGraph']==BASE and prior['macSourceInputs']==215 and prior['macInputInventorySHA256']==OLD_MAC
 selected=mac_roster(repo,owner);assert selected<=set(og) and selected&changed=={ROUTE} and CLIENT not in selected
 old_mac={n:og[n] for n in selected};raw_new_mac={n:ng[n] for n in selected};assert sha(canon(old_mac))==OLD_MAC
 assert all(old_mac[n]==raw_new_mac[n] for n in selected-{ROUTE})
 trail_unused_in_offscreen(new,selected)
 normalized=dict(raw_new_mac);normalized[ROUTE]=normalized_route(old[ROUTE],new[ROUTE],trail)
 assert normalized==old_mac and sha(canon(normalized))==OLD_MAC and sha(canon(raw_new_mac))==NEW_MAC
 return {'base':BASE,'finalGraph':GRAPH,'sources':345,'changedExistingOwners':{n:{'before':og[n],'after':ng[n]} for n in sorted(changed)},'addedSource':{CLIENT:CLIENT_SHA},'untouchedSourceLeaves':340,'stockGlowSHA256':OLD_GLOW,'rawMacSourceInputs':215,'rawMacChangedLeaves':[ROUTE],'rawMacUnchangedLeaves':214,'rawHealthLogMacInventorySHA256':NEW_MAC,'normalizedMacInventorySHA256':OLD_MAC,'priorQualifiedMacInventorySHA256':OLD_MAC,'routeOriginalSHA256':OLD_ROUTE,'routeAppendedDiagnosticSHA256':TRAIL,'routeFullSHA256':NEW_ROUTE,'uiOwnersExcludedFromPriorOffscreen':True,'newLogClientExcludedFromPriorOffscreen':True,'trailAndClientReferencedByNoOtherOffscreenSource':True,'normalizedOffscreenSourceUnchanged':True,'actualNewMetalRun':False,'noIPA':True}

def edit(s,a,b,n=1):
 assert s.count(a)==n,(a,s.count(a));return s.replace(a,b)
def compiler_source(repo):
 p=repo/'native/ios/nextgen-live/verify-sdk.py';raw=pinned(p,'cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328')
 s=edit(raw.decode(),OLD_SDK_GRAPH,GRAPH);s=edit(s,'341','345',3)
 s=edit(s,"'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_TIDAL_LIVE_CANDIDATE'","'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_TIDAL_LIVE_CANDIDATE'")
 s=edit(s,'ASHLEY_TIDAL_LIVE_LINK_PASS','ASHLEY_BUILD59_HEALTH_LOG_IPHONEOS_LINK_PASS')
 ast.parse(s,filename=str(p));return p,s
if __name__=='__main__':
 check=sys.argv[1:2]==['--check-plan'];args=sys.argv[2:] if check else sys.argv[1:];assert len(args)==5 if check else len(args)==6
 repo,owner,base,final,projection=map(Path,args[:5]);receipt=canon(prove(repo,owner,base,final));assert sha(receipt)==PROJECTION_SHA
 if projection.exists():assert projection.is_file() and not projection.is_symlink() and projection.read_bytes()==receipt,'missing/drifting projection'
 else:projection.write_bytes(receipt)
 p,s=compiler_source(repo)
 print('ASHLEY_BUILD59_HEALTH_LOG_LINK_PLAN_PASS graph='+GRAPH+' target=arm64-apple-ios16.0 sources=345 actualProductFlag=48 sameStockGlow=true projection='+sha(receipt)+' noIPA=true',flush=True)
 if not check:
  exe=Path(args[5]);assert not exe.exists()
  sys.argv=[str(p),str(owner),str(final),str(exe)]
  exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__'})
