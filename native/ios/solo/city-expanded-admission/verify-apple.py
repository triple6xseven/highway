"""Actual extended same-bundle product candidate after source and UIKit gates."""
from pathlib import Path
import hashlib,sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-garage-entry'
damage,route=map(lambda p:Path(p).resolve(),sys.argv[-2:])
sys.argv=sys.argv[:-2]
DAMAGE_BYTES=damage.read_bytes()
assert len(DAMAGE_BYTES)==760816 and hashlib.sha256(DAMAGE_BYTES).hexdigest()=='52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4'
assert hashlib.sha256(route.read_bytes()).hexdigest()=='1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293'
p=OLD/'verify-apple.py';s=p.read_text()
def edit(a,b):
 global s
 assert s.count(a)==1,a[:100]
 s=s.replace(a,b,1)
edit('4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a','0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed')
edit("recipe.VERSION='0.1.15';recipe.BUILD='46';recipe.IPA='Highway-Native-Lab-0.1.15-build46-garage-entry-unsigned.ipa'","recipe.VERSION='0.1.18';recipe.BUILD='49';recipe.IPA='Highway-Native-Lab-0.1.18-build49-city-38-unsigned.ipa'")
edit('version=0.1.15 build=46 libraries=13','version=0.1.18 build=49 libraries=13')
edit("len(files)==311","len(files)==314")
edit('inputs=311 graphSHA=','inputs=314 graphSHA=')
edit("'swift_inputs':311","'swift_inputs':314")
edit("'garage_actual_drawable_test':False,","'garage_actual_drawable_test':False,'original_city_map':True,'map_fixed_controls':True,'no_draw_material_bypass':True,'extended_38_product_candidate':True,'apple_continuous_route_offscreen':True,")
# Reuse actual product offscreen relic/Garage checks, but the City
# product probe uses the selected, authenticated 38 archive.
old="source=edit(prefix,'a.count==7','a.count==8')+(HERE.parent/'city-expanded-relic-gpu'/'AppleRelicTail.swift.txt').read_text()+'        try GarageAppleChecks.run(a[7])\\n    }\\n}\\n'"
new=r'''prefix=edit(prefix,'let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot)','let physical=try CityHeliosPhysicalResourcesX44.load(root:physicalRoot,domain:.extended38)')
prefix=edit(prefix,'let archive=try CityTileArchive(data:physical.terrain,scope:.qualifiedAsterionX44)','let archive=try CityTileArchive(data:physical.terrain,scope:physical.scope)')
relic=(HERE.parent/'city-expanded-relic-gpu'/'AppleRelicTail.swift.txt').read_text()
relic=edit(relic,'CityHeliosProductSession.openDrawablePreview(old.stageAssets,physical:physical)','CityHeliosProductSession.openSelectedDrawablePreview(old.stageAssets,physical:physical,domain:.extended38)')
source=edit(prefix,'a.count==7','a.count==9')+relic+APPLE_ROUTE_TAIL+'        try GarageAppleChecks.run(a[7])\n    }\n}\n'
'''
edit(old,new.strip())
# Transform only the inner existing builder's exact resource/package seams.
mark="assert 'GARAGE_PROBE' in script and 'GarageProbe.bundle' in script and GRAPH in script"
edit(mark,r'''script=edit(script,"'HIGHWAY_CITY_EXPANDED_RELICS']","'HIGHWAY_CITY_EXPANDED_RELICS','HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE']")
script=edit(script,"RESOURCE='a2b836914998387533787c1be057d178d2fbec3a73fda57ffb0732774925b5df'","RESOURCE='726353cfa74df979985c38ddce3e61a4d08930ca19f3d8908ec82b28536406c7'")
script=edit(script,'extra=plan.plan(owner,registry,facades,prior);full=plan.asset_rows(rows,extra);','extra=plan.plan(owner,registry,facades,prior);extra["CityHeliosPhysicalAssetsX44/terrain-asterion-38.json"]=DAMAGE_BYTES;full=plan.asset_rows(rows,extra);')
script=edit(script,'len(full)==94','len(full)==95')
script=edit(script,"len(m['resources'])==94","len(m['resources'])==95")
script=edit(script,'len(z.namelist())==115','len(z.namelist())==116')
script=edit(script,'exact 115 safe leaves','exact 116 safe leaves')
script=edit(script,"'resources':94","'resources':95")
script=edit(script,"'expanded_city_scope':36","'expanded_city_scope':38")
script=script.replace('resources=94','resources=95').replace('expandedScope=36','expandedScope=38')
script=edit(script,'   selected.append(p)','   if n=="CityPracticeStage.swift":\n    p=d/n;p.write_text((g/n).read_text()+"\\n"+APPLE_EXTENSION)\n   selected.append(p)')
script=edit(script,"  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,bundle)","  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,bundle,APPLE_ROUTE)")
'''+mark)
edit("'PROBE':probe,'GARAGE_PROBE':garageProbe","'PROBE':probe,'GARAGE_PROBE':garageProbe,'DAMAGE_BYTES':DAMAGE_BYTES,'APPLE_EXTENSION':APPLE_EXTENSION,'APPLE_ROUTE':APPLE_ROUTE")
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'expanded_candidate_apple',
 'DAMAGE_BYTES':DAMAGE_BYTES,'APPLE_ROUTE':route,'APPLE_ROUTE_TAIL':(HERE/'AppleContinuousTail.swift.txt').read_text(),
 'APPLE_EXTENSION':(HERE/'AppleQualificationExtension.swift.txt').read_text()})
