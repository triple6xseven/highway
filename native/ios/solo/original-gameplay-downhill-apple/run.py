#!/usr/bin/env python3
"""Run within the existing combined original-gameplay-product Apple workflow.
Real macOS Metal offscreen, never a new player mode, UIKit/drawable, or IPA.
--check-plan only validates source/resources and lexical parse on Linux.
"""
from pathlib import Path
import hashlib,json,os,platform,plistlib,re,shutil,subprocess,sys
here=Path(__file__).resolve().parent
args=sys.argv[1:];planonly=bool(args and args[0]=='--check-plan');args=args[1:] if planonly else args
assert len(args)==4,'[--check-plan] EXACT_SELECTED_PRODUCT PRODUCT_RECIPE_DIR COMPLETE_PRODUCT_ASSET_ROOT FRESH_OUTPUT'
g,product,assets,out=map(lambda p:Path(p).resolve(),args)
assert not out.exists();out.mkdir()
sha=lambda b:hashlib.sha256(b).hexdigest();digest=lambda p:sha(p.read_bytes())
def pin(p,h):
 actual=digest(p);assert actual==h,(str(p),actual,h);return p

def run(cmd,log=None):
 print('RUN',*[str(x) for x in cmd],flush=True)
 if log:
  with open(log,'w') as f:subprocess.run(list(map(str,cmd)),check=True,stdout=f,stderr=subprocess.STDOUT)
 else:subprocess.run(list(map(str,cmd)),check=True)
# The whole supplied product graph must exactly match its current aggregate
# manifest. Unrelated new City/garage owner additions may coexist, but the
# 67 relevant source leaves + exact NativeRenderer owner cannot change.
manifest=json.loads((product/'GRAPH.json').read_text());roster={p.name:digest(p) for p in g.glob('*.swift')}
assert len(roster)==manifest['sourceCount'] and sha((json.dumps(roster,sort_keys=True,separators=(',',':'))+'\n').encode())==manifest['productGraph']
expected=json.loads((here/'ROSTER-pins.json').read_text());leaves=[pin(g/n,h) for n,h in expected['mac'].items()]
renderer=pin(g/'NativeRenderer.swift',expected['nativeRenderer'])
flags=json.loads((product/'PRODUCT-FLAGS.json').read_text());assert len(flags)==len(set(flags))
mandatory=set('HIGHWAY_RESTRICTED_PRACTICE HIGHWAY_NATIVE_SAFFRON_ROUTE HIGHWAY_NATIVE_SAFFRON_UPRIGHT HIGHWAY_NATIVE_SAFFRON_PURE_ROLL HIGHWAY_NATIVE_SAFFRON_PERIODIC_RENDER HIGHWAY_NATIVE_FOXFIRE_ROUTE HIGHWAY_NATIVE_FOXFIRE_UPRIGHT HIGHWAY_NATIVE_FOXFIRE_PURE_ROLL HIGHWAY_NATIVE_FOXFIRE_PERIODIC_RENDER HIGHWAY_NATIVE_ORIGINAL_MENU HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW HIGHWAY_TIDAL_LIVE_CANDIDATE'.split());assert mandatory.issubset(flags)
assert 'HIGHWAY_CONTACT_SUPPORT_HOST_ONLY' not in flags
# Authentic previous root default shader sources, pinned from original owner.
# Identical sources as used by Canyon original live renderer, not iOS MTLB on Mac.
default_pins={'NativeShaders.metal':'52de3744dcdf199fb519d5d65a841b478beb748961662de5fcf04519fb787ccf','ZxcMaterialShaders.metal':'067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659','CanyonScenery.metal':'d876131cedb4ac8f4e6c7225fe8f75115f1bbef38c62a90b26f1e00062ca48d4'}
shaders={'default':[pin(here/'default-metal'/n,h) for n,h in default_pins.items()]}
actual_shader_plan={r['library']:r for r in json.loads((product/'METAL-SOURCES.json').read_text())};new_pins={'SaffronScene':'a425e4992856c5fa58408bf9d8a56057e9ef822c15fefd69b8b40ac3aeb898cd','FoxfireScene':'f81dee1e988c90d36a2879fa324feed28cc7bf885753c8f0d46917b3a3e29db3'}
for n,h in new_pins.items():
 spec=actual_shader_plan[n];assert spec['sha256']==h and not spec.get('includes') and not spec.get('additionalSources');shaders[n]=[pin(product/spec['source'],h)]
asset_pins=json.loads((here/'RESOURCE-pins.json').read_text());asset_paths={n:pin(assets/n,h) for n,h in asset_pins.items()}
assert len(asset_paths)==14
for n in ('CanyonFullScenery','SaffronFullScenery','FoxfireFullScenery'):
    assert len({asset_pins[n+'.bin'] for n in ('CanyonFullScenery','SaffronFullScenery','FoxfireFullScenery')})==3
# Build exact byte extracted draw closure + acceptance-only variable controls.
generated=out/'GeneratedProductEncoding.swift';run([sys.executable,here/'extract-renderer.py',renderer,generated],out/'draw-extract.json')
extract=json.loads((out/'draw-extract.json').read_text());assert extract==json.loads((here/'draw-extract.json').read_text())
leaves += [generated,here/'CombinedRouteDrive.swift',here/'AppleThreeDownhill.swift'];swift_flags=[x for f in flags for x in ('-D',f)]
frame_file=pin(here/'HOST-FRAMES.json',json.loads((here/'HOST-PINS.json').read_text())['frames'])
drive_file=pin(here/'HOST-DRIVES.json',json.loads((here/'HOST-PINS.json').read_text())['drives'])
assert len(json.loads(frame_file.read_text()))==30 and len(json.loads(drive_file.read_text()))==4
plan={'mode':'host-parse-only' if planonly else 'actual-macos-metal-offscreen','graph':manifest['productGraph'],'sourceCount':len(roster),'compiledSourcePins':{p.name:digest(p) for p in leaves},'flags':flags,'extracted':extract,'metalSourcePins':{n:{p.name:digest(p) for p in ps}for n,ps in shaders.items()},'resourcePins':asset_pins,'expectedFramesSHA256':digest(frame_file),'expectedDrivesSHA256':digest(drive_file),'extent':[448,207],'formats':['BGRA8Unorm_srgb','depth32Float'],'actualUIKit':False,'physicalIPhone':False,'releaseQualified':False}
(out/'PLAN.json').write_text(json.dumps(plan,sort_keys=True,indent=2)+'\n')
if planonly:
 run([os.getenv('SWIFTC','swiftc'),'-frontend','-parse',*swift_flags,*leaves],out/'swift-parse.log');print('COMBINED_DOWNHILL_CHECK_PLAN_PASS actualApple=false actualMetal=false');sys.exit(0)
assert platform.system()=='Darwin' and platform.machine()=='x86_64','actual cart Metal on shared macos-26-intel runner, not Linux'
run(['xcodebuild','-version'],out/'xcode.log')
# A real private macOS test bundle enables unmodified production Bundle.main
# resource loading. It is not a player app, test mode, IPA or iOS build.
app=out/'DownhillAcceptance.app'/'Contents';resources=app/'Resources';binaries=app/'MacOS';resources.mkdir(parents=True);binaries.mkdir()
exe=binaries/'DownhillAcceptance'
repo_rev=subprocess.check_output(['git','-C',str(product),'rev-parse','HEAD'],text=True).strip();assert re.fullmatch('[a-f0-9]{40}',repo_rev)
with (app/'Info.plist').open('wb') as f:plistlib.dump({'CFBundlePackageType':'APPL','CFBundleExecutable':exe.name,'CFBundleIdentifier':'test.highway.native.combined-downhill.offscreen','CFBundleVersion':'60','CFBundleShortVersionString':'0.1.29','HighwayNativeSourceRevision':repo_rev,'HighwaySourceRevision':repo_rev},f)
for n,p in asset_paths.items():shutil.copyfile(p,resources/n)
for n,paths in shaders.items():
 airs=[]
 for i,p in enumerate(paths):
  # Name extension in product source manifest can be .metal.txt. Compile
  # exact original bytes using a .metal file; no text rewriting.
  source=out/(n+'-'+str(i)+'.metal');source.write_bytes(p.read_bytes());air=out/(n+'-'+str(i)+'.air');airs.append(air)
  run(['xcrun','-sdk','macosx','metal','-c',source,'-o',air],out/(n+'-'+str(i)+'.metal.log'))
 lib=resources/(n+'.metallib');run(['xcrun','-sdk','macosx','metallib',*airs,'-o',lib],out/(n+'.metallib.log'));assert lib.read_bytes()[:4]==b'MTLB'
(out/'MAC-METAL-LIBRARY-PINS.json').write_text(json.dumps({n:digest(resources/(n+'.metallib')) for n in shaders},sort_keys=True,indent=2)+'\n')
run(['xcrun','-sdk','macosx','swiftc','-target','x86_64-apple-macos13.0','-O','-whole-module-optimization','-swift-version','5','-parse-as-library','-module-name','HighwayDownhillAcceptance',*swift_flags,*leaves,'-o',exe],out/'apple-swift-compile.log')
run([exe,out/'evidence',repo_rev,frame_file,drive_file],out/'actual-metal.log')
receipt=json.loads((out/'evidence'/'ACTUAL-THREE-DOWNHILL-RECEIPT.json').read_text());assert receipt['actualAppleMac'] and receipt['actualMetal'] and not receipt['actualUIKit'] and not receipt['physicalIPhone'] and not receipt['canyonPeriodicRender']
assert receipt['frames']==30 and receipt['actualCommands']>=60 and receipt['oldCanyonReplayAA']==2 and receipt['resourceNegatives']==5
print((out/'actual-metal.log').read_text())
