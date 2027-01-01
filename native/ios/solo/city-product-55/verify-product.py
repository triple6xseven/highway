"""Exact Build55 candidate wiring. SDK typecheck or immutable package PLAN.
Only the root integrator may run assembly, after real Apple qualification.
No publication, signing, upload or new app.
"""
from pathlib import Path
import hashlib,json,sys,ast,subprocess
HERE=Path(__file__).resolve().parent
VERSION='0.1.24'; BUILD='55'
SCOPE_GRAPH='4fdd739992579aff0859790b12b616a7796d8adc05cefaf65ff69f4b4265f03c'
GRAPH='726f201c42a31b5f60e9b18d2a44eaba1ee976405d16334557adb81ba1772591'
OLD='864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'
ARCHIVE_SHA='df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22'
ARCHIVE_LEAF='CityHeliosPhysicalAssetsX44/terrain-asterion-39.json'
def sha(b):return hashlib.sha256(b).hexdigest()
def canonical(x):return (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a,s.count(a),n)
 return s.replace(a,b)
def verify_graph(graph,allow_scope=False):
 files={p.name:sha(p.read_bytes()) for p in graph.iterdir()}
 assert len(files)==344 and sha(canonical(files)) in ([GRAPH,SCOPE_GRAPH] if allow_scope else [GRAPH])
def recipe(repo,kind):
 p=repo/'native/ios/nextgen-live'/kind
 h={'verify-sdk.py':'cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328','package.py':'698105864bb9c7b22d11b6b3c99f3d748a520a776fe1a36f7d37885d74f2d86b'}[kind]
 b=p.read_bytes();assert sha(b)==h,p
 return p,b.decode()
def sdk(repo,owner,graph,link=None):
 verify_graph(graph)
 p,s=recipe(repo,'verify-sdk.py')
 s=edit(s,OLD,GRAPH)
 s=edit(s,'341','344',3)
 s=edit(s,"'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_TIDAL_LIVE_CANDIDATE'","'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_TIDAL_LIVE_CANDIDATE'")
 s=s.replace('ASHLEY_TIDAL_LIVE_IPHONEOS_PASS','ASHLEY_CITY_PRODUCT39_IPHONEOS_PASS').replace('ASHLEY_TIDAL_LIVE_LINK_PASS','ASHLEY_CITY_PRODUCT39_LINK_PASS')
 sys.argv=[str(p),str(owner),str(graph)]+([str(link)] if link else [])
 exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__'})
def packaging_source(repo):
 p,s=recipe(repo,'package.py')
 s=edit(s,OLD,GRAPH)
 s=edit(s,"VERSION='0.1.22'; BUILD='53'",f"VERSION='{VERSION}'; BUILD='{BUILD}'")
 s=edit(s,"TIDAL=PREFIX+'Tidal.metallib'",f"TIDAL=PREFIX+'Tidal.metallib'\nNORTH=PREFIX+'{ARCHIVE_LEAF}'")
 s=edit(s,"m['libraries']['Tidal']=sha(l)","""m['libraries']['Tidal']=sha(l)
newResources=dict(m['resources'])
assert NORTH[len(PREFIX):] not in newResources
newResources[NORTH[len(PREFIX):]]={'sha256':sha(NORTH_BYTES),'bytes':len(NORTH_BYTES)}
m['resources']=newResources
m['resource_inventory_sha256']=sha(canonical(newResources))
m['expanded_city_physical_scope']=39""")
 s=edit(s,"Same-bundle Tidal experimental live entry; previous City/Downhill assets preserved; no physical-device qualification","Same-bundle Native Lab candidate: exact 39-owner City including source owner115; original limitations remain; no physical-device qualification")
 s=edit(s,"data.update({EXE:e,PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),INNER:pretty(m),TIDAL:l})","data.update({EXE:e,PLIST:plistlib.dumps(p,fmt=plistlib.FMT_BINARY),INNER:pretty(m),TIDAL:l,NORTH:NORTH_BYTES})")
 s=edit(s,"Highway-Native-Lab-0.1.22-build53-tidal-unsigned.ipa","Highway-Native-Lab-0.1.24-build55-city39-unsigned.ipa")
 s=edit(s,"    z.writestr(info,l)","""    z.writestr(info,l)
    info=zipfile.ZipInfo(NORTH);info.external_attr=0o100644<<16;info.create_system=3;info.compress_type=zipfile.ZIP_DEFLATED
    z.writestr(info,NORTH_BYTES)""")
 s=edit(s,"read(ipa,119)","read(ipa,120)")
 s=edit(s,"assert set(actual)==set(original)|{TIDAL}","assert set(actual)==set(original)|{TIDAL,NORTH}")
 s=edit(s,"assert nm['resources']==oldm['resources'] and sha(actual[EXE])==nm['executable_sha256']","""assert nm['resources'].keys()==oldm['resources'].keys()|{NORTH[len(PREFIX):]}
assert all(nm['resources'][k]==v for k,v in oldm['resources'].items())
assert actual[NORTH]==NORTH_BYTES and nm['resources'][NORTH[len(PREFIX):]]=={'sha256':sha(NORTH_BYTES),'bytes':len(NORTH_BYTES)}
assert sha(canonical(nm['resources']))==nm['resource_inventory_sha256'] and len(nm['resources'])==98
assert sha(actual[EXE])==nm['executable_sha256']""")
 s=edit(s,"ASHLEY_TIDAL_LIVE_IPA_PASS","ASHLEY_CITY_PRODUCT39_IPA_PASS")
 ast.parse(s,filename=str(p))
 return p,s
def archive_bytes(path):
 b=path.read_bytes();assert len(b)==777003 and sha(b)==ARCHIVE_SHA
 a=json.loads(b);assert a['schema']==7 and len(a['tiles'])==39
 return b
def plan(repo,graph,donor_path,archive):
 verify_graph(graph);b=archive_bytes(archive)
 p,s=packaging_source(repo)
 env={'__file__':str(p),'__name__':'plan'}
 exec(compile(s[:s.index("if sys.argv[1]=='extract':")],str(p),'exec'),env)
 _,data,old,m=env['donor'](donor_path)
 oldBytes=data[env['PREFIX']+'CityHeliosPhysicalAssetsX44/terrain-asterion-38.json']
 oldPack=json.loads(oldBytes);newPack=json.loads(b)
 assert [t for t in newPack['tiles'] if t['id']!=115]==oldPack['tiles']
 assert newPack['staticRecords']==oldPack['staticRecords']
 ids={v['id'] for v in oldPack['streetRecords']}
 assert [v for v in newPack['streetRecords'] if v['id'] in ids]==oldPack['streetRecords']
 resources=dict(m['resources']);resources[ARCHIVE_LEAF]={'bytes':len(b),'sha256':sha(b)}
 assert len(resources)==98 and old['CFBundleIdentifier']=='io.github.triple6xseven.highway.nativeprototype'
 print('ASHLEY_CITY_PRODUCT39_PACKAGE_PLAN_PASS oldArchiveRetained=true oldResources=97 candidateResources=98 plannedLeaves=120 plannedMetalLibraries=14 sameBundleID=true graph='+GRAPH+' resourceInventorySHA='+sha(canonical(resources))+' archiveSHA='+sha(b)+' noIPA=true')
def assemble(repo,graph,donor_path,archive,exe,metal,out,receipt):
 # This is deliberately not part of host preflight. Root must supply
 # exact candidate graph and independently verified Apple qualification.
 verify_graph(graph);b=archive_bytes(archive)
 evidence=json.loads(receipt.read_bytes())
 assert evidence=={'approved':True,'graphSHA256':GRAPH,'archiveSHA256':ARCHIVE_SHA,
                   'appleSDK':True,'actualOffscreenScope39':True,'actualDefaultOrbitalRoute':True,
                   'displayPermitFabricated':False,'physicalIPhone':False},'explicit root qualification receipt required'
 p,s=packaging_source(repo)
 sys.argv=[str(p),str(donor_path),str(exe),str(metal),str(out)]
 exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__','NORTH_BYTES':b})
if __name__=='__main__':
 mode=sys.argv[1];repo=Path(sys.argv[2]).resolve();a=list(map(Path,sys.argv[3:]))
 if mode=='sdk':
  assert len(a)==2;sdk(repo,*a)
 elif mode=='link':
  assert len(a)==3;sdk(repo,*a)
 elif mode=='--check-plan':
  assert len(a)==3;plan(repo,*a)
 elif mode=='--assemble-qualified':
  assert len(a)==7;assemble(repo,*a)
 else:raise SystemExit('sdk | link | --check-plan | --assemble-qualified')
