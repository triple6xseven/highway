"""One exact iPhoneOS SDK ARM64 link of the Wave48 selected product.

The full optimized executable compilation is the SDK typecheck, avoiding
a duplicate separate Swift compile. No signing/IPA/marketing release.
"""
from pathlib import Path
import ast,hashlib,json,sys
def sha(b):return hashlib.sha256(b).hexdigest()
GRAPH='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
OLD='864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'
def edit(s,a,b,n=1):
 assert s.count(a)==n,(a,s.count(a));return s.replace(a,b)
check=sys.argv[1:2]==['--check-plan'];args=sys.argv[2:] if check else sys.argv[1:]
assert len(args)==3 if check else len(args)==4
repo,owner,graph=map(Path,args[:3])
f={p.name:sha(p.read_bytes()) for p in graph.iterdir()}
assert len(f)==344 and sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())==GRAPH
p=repo/'native/ios/nextgen-live/verify-sdk.py';raw=p.read_bytes()
assert sha(raw)=='cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328'
s=edit(raw.decode(),OLD,GRAPH);s=edit(s,'341','344',3)
s=edit(s,"'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_TIDAL_LIVE_CANDIDATE'","'HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE','HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE','HIGHWAY_CITY_LIGHT_PROP_SOURCE_QUALIFICATION','HIGHWAY_TIDAL_LIVE_CANDIDATE'")
s=s.replace('ASHLEY_TIDAL_LIVE_LINK_PASS','ASHLEY_BUILD58_R2_HEALTH_POSE_IPHONEOS_LINK_PASS')
ast.parse(s,filename=str(p))
if check:
 print('ASHLEY_BUILD58_R2_HEALTH_POSE_LINK_PLAN_PASS graph='+GRAPH+' target=arm64-apple-ios16.0 sources=344 actualProductFlag=48 prereq38and39and41=true lightQualification=true noIPA=true')
else:
 assert len(args)==4
 exe=Path(args[3]);assert not exe.exists()
 sys.argv=[str(p),str(owner),str(graph),str(exe)]
 exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__'})
