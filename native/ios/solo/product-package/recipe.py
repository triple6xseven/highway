"""Pin original build/delivery recipes, retain one unsigned iPhone app ID."""
import ast,hashlib,re
from pathlib import Path
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
REFERENCE='0a7d0cb408d7595b0b17517c0ecad02208e94583'
BUILD_SHA='6cf3611cbad9696d354eea3caade889627b01a7ff45f94902cda8257f424e0a5'
DELIVERY_SHA='cf388fd54706d519d54cc0ca19814cfa7b8512153cef7ab52ddebf804de49301'
SOURCE_SHA='c31941ef07fa548357bdf3b272e6b11fad0b9008052d07ed468fc74a32816c9a'
RESOURCE_SHA='cbe61ae61e47f1031b78bcf654eb221daadf55cf72a39d35aee7ef9c259e0ae7'
SHADER_SHA='1b1f1ceaa308d56a06447e122ea0f7079c016ca01d1090c6330f737642d95c54'
IPA='Highway-Native-Lab-X44-Engineering-39-unsigned.ipa'
INNER='X44EngineeringBuildManifest.json'
VERSION='0.1.8';BUILD='39';BUNDLE='io.github.triple6xseven.highway.nativeprototype'
def sha(b):return hashlib.sha256(b).hexdigest()
def need(ok,msg):
 if not ok:raise ValueError(msg)
def patch_exact(source,pairs):
 for old,new,count in pairs:
  need(source.count(old)==count,'original recipe drift '+old[:100]);source=source.replace(old,new)
 ast.parse(source);return source
def build_source(raw,head):
 need(sha(raw)==BUILD_SHA,'original unified builder pin');need(bool(re.fullmatch('[0-9a-f]{40}',head)),'exact Ashley source revision')
 return patch_exact(raw.decode(),[
  ("source=run('git','-C',ROOT,'rev-parse','HEAD',capture_output=True,text=True).stdout.strip()",'source='+repr(head),1),
  ("base.VERSION='0.1.3';base.BUILD='34'",f"base.VERSION={VERSION!r};base.BUILD={BUILD!r}",1),
  ('X34BuildManifest.json',INNER,1),('Highway-Native-Lab-X34-Preview-unsigned.ipa',IPA,1),
  ("'mode':'unified Downhill and bounded City native hardware preview, optimized -O; not physical GPU/release qualification',",
   "'mode':'X44 same-bundle engineering candidate with separate offscreen verification; not physical-device or release qualified',\n            'owner_source':"+repr(OWNER)+",'source_graph_sha256':"+repr(SOURCE_SHA)+",\n            'resource_inventory_sha256':"+repr(RESOURCE_SHA)+",'metal_source_sha256':"+repr(SHADER_SHA)+",\n            'runtime_verified':False,'physical_device_verified':False,'release_qualified':False,",1),
  ('X34 ACTUAL UNSIGNED SAME-BUNDLE PREVIEW IPA','X44 ACTUAL UNSIGNED ENGINEERING CANDIDATE IPA',1)])
def delivery_source(raw):
 need(sha(raw)==DELIVERY_SHA,'original independent IPA verifier pin')
 return patch_exact(raw.decode(),[
  ('Highway-Native-Lab-X35-Startup-Fix-unsigned.ipa',IPA,1),('X35StartupBuildManifest.json',INNER,1),
  ("'0.1.5'",repr(VERSION),2),("'36'",repr(BUILD),2),('X35_STARTUP_DELIVERY_PASS','X44_ENGINEERING_DELIVERY_PASS',1)])
