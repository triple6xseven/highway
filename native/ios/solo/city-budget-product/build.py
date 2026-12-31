"""Build51 single-flight qualified seek and diagnostics, using the existing product builder."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-garage-entry'
check=sys.argv[1:2]==['--check-plan']
if check:sys.argv.pop(1)
damage,route,height=map(lambda p:Path(p).resolve(),sys.argv[-3:])
sys.argv=sys.argv[:-3]
HEIGHT_ASSETS={}
for name,size,sha in [('height.bin',2178592,'0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'),('height.json',28271,'2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42')]:
 f=height/name
 assert f.is_file() and not f.is_symlink()
 b=f.read_bytes();assert len(b)==size and hashlib.sha256(b).hexdigest()==sha
 HEIGHT_ASSETS['CityFullHeightStoreV1/'+name]=b

DAMAGE_BYTES=damage.read_bytes()
assert len(DAMAGE_BYTES)==760816 and hashlib.sha256(DAMAGE_BYTES).hexdigest()=='52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
assert hashlib.sha256(route.read_bytes()).hexdigest()=='1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293'
p=OLD/'verify-apple.py';s=p.read_text()
def edit(a,b):
 global s
 assert s.count(a)==1,a[:100]
 s=s.replace(a,b,1)
edit('4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a','379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408')
edit("recipe.VERSION='0.1.15';recipe.BUILD='46';recipe.IPA='Highway-Native-Lab-0.1.15-build46-garage-entry-unsigned.ipa'","recipe.VERSION='0.1.20';recipe.BUILD='51';recipe.IPA='Highway-Native-Lab-0.1.20-build51-city-budget-unsigned.ipa'")
edit('version=0.1.15 build=46 libraries=13','version=0.1.20 build=51 libraries=13')
edit("len(files)==311","len(files)==316")
edit('inputs=311 graphSHA=','inputs=316 graphSHA=')
edit("'swift_inputs':311","'swift_inputs':316")
edit("'garage_actual_drawable_test':False,","'garage_actual_drawable_test':False,'original_city_map':True,'map_fixed_controls':True,'no_draw_material_bypass':True,'extended_38_product_candidate':True,'apple_continuous_route_offscreen':True,'city_drawable_attachment_contract':True,'canonical_landmark_bundle_paths':True,'seek_height_transport':True,'city_frame_budget_diagnostics':True,'two_flight_runtime':False,")
# Reuse actual product offscreen relic/Garage checks, but the City
# product probe uses the selected, authenticated 38 archive.
old="source=edit(prefix,'a.count==7','a.count==8')+(HERE.parent/'city-expanded-relic-gpu'/'AppleRelicTail.swift.txt').read_text()+'        try GarageAppleChecks.run(a[7])\\n    }\\n}\\n'"
new=r'''prefix='import QuartzCore\n'+prefix
prefix=edit(prefix,'let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38,heightRoot:physicalRoot.deletingLastPathComponent().appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true))')
prefix=edit(prefix,'let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope)')
relic=(HERE.parent/'city-expanded-relic-gpu'/'AppleRelicTail.swift.txt').read_text()
relic=edit(relic,'CityHeliosProductSession.openDrawablePreview(old.stageAssets,physical:physical)','CityHeliosProductSession.openSelectedDrawablePreview(old.stageAssets,physical:physical,domain:.extended38)')
source=edit(prefix,'a.count==7','a.count==9')+relic+APPLE_ROUTE_TAIL+ENTRY_CHECKS+HEIGHT_CHECKS+'        try GarageAppleChecks.run(a[7])\n    }\n}\n'
'''
edit(old,new.strip())
# Transform only the inner existing builder's exact resource/package seams.
mark="assert 'GARAGE_PROBE' in script and 'GarageProbe.bundle' in script and GRAPH in script"
edit(mark,r'''script=edit(script,"'HIGHWAY_CITY_EXPANDED_RELICS']","'HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE']")
script=edit(script,"RESOURCE='a2b836914998387533787c1be057d178d2fbec3a73fda57ffb0732774925b5df'","RESOURCE='7140b010dc8a96028a460b3c79c74df82696cb125b7ce53b5f663e876c2b7bbe'")
script=edit(script,'extra=plan.plan(owner,registry,facades,prior);full=plan.asset_rows(rows,extra);','extra=plan.plan(owner,registry,facades,prior);extra["CityHeliosPhysicalAssetsX44/terrain-asterion-38.json"] =DAMAGE_BYTES;extra.update(HEIGHT_ASSETS);full=plan.asset_rows(rows,extra);')
script=edit(script,'  maclibs=d/','  for name,data in HEIGHT_ASSETS.items():\n   target=d/name;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)\n  maclibs=d/')
script=edit(script,"'CityPracticeFrameEvents.swift'}","'CityPracticeFrameEvents.swift','CityFullHeightStore.swift','CityFullGroundSampler.swift'}")
script=edit(script,'len(full)==94','len(full)==97')
script=edit(script,"len(m['resources'])==94","len(m['resources'])==97")
script=edit(script,'len(z.namelist())==115','len(z.namelist())==118')
script=edit(script,'exact 115 safe leaves','exact 118 safe leaves')
script=edit(script,"'resources':94","'resources':97")
script=edit(script,"'expanded_city_scope':36","'expanded_city_scope':38")
script=script.replace('resources=94','resources=97').replace('expandedScope=36','expandedScope=38')
script=edit(script,'   selected.append(p)','   if n=="CityPracticeStage.swift":\n    p=d/n;p.write_text((g/n).read_text()+"\\n"+APPLE_EXTENSION)\n   selected.append(p)')
script=edit(script,"  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,bundle)","  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,bundle,APPLE_ROUTE)")
'''+mark)
edit("'PROBE':probe,'GARAGE_PROBE':garageProbe","'PROBE':probe,'GARAGE_PROBE':garageProbe,'DAMAGE_BYTES':DAMAGE_BYTES,'APPLE_EXTENSION':APPLE_EXTENSION,'APPLE_ROUTE':APPLE_ROUTE,'HEIGHT_ASSETS':HEIGHT_ASSETS")
if check:
 needle="exec(compile(script,str(baseDir/'build-ipa.py'),'exec'),"
 assert s.count(needle)==1
 s=s.replace(needle,"assert GRAPH in script and 'len(files)==316' in script and 'len(full)==97' in script and 'len(z.namelist())==118' in script and 'extra.update(HEIGHT_ASSETS)' in script and 'ASHLEY_CITY_BUILD51_BUNDLE_HEIGHT_PASS' in source;compile(script,str(baseDir/'build-ipa.py'),'exec');print('ASHLEY_CITY_BUILD51_BUILDER_PLAN_PASS');exec(compile('pass',str(baseDir/'build-ipa.py'),'exec'),",1)
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'expanded_candidate_apple',
 'DAMAGE_BYTES':DAMAGE_BYTES,'APPLE_ROUTE':route,'APPLE_ROUTE_TAIL':(HERE.parent/'city-expanded-admission/AppleContinuousTail.swift.txt').read_text(),
 'APPLE_EXTENSION':(HERE.parent/'city-expanded-admission/AppleQualificationExtension.swift.txt').read_text(),'ENTRY_CHECKS':(HERE.parent/'city-first-frame-recovery/AppleEntryChecks.swift.txt').read_text(),'HEIGHT_CHECKS':(HERE/'AppleHeightChecks.swift.txt').read_text(),'HEIGHT_ASSETS':HEIGHT_ASSETS})
