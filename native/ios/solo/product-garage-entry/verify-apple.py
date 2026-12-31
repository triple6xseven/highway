"""One real Mac Metal regression executable, then iOS16 unsigned Build46.
The garage offscreen proof is not a fabricated UIKit/display receipt.
"""
from pathlib import Path
import hashlib,sys,tempfile
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-presentation-rate'
GRAPH='4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a'
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('Apple garage seam drift '+a)
 return s.replace(a,b,1)
garage=HERE.parents[1]/'appearance/integration/paused-garage/PausedAppleGPUChecks.swift'
raw=garage.read_bytes()
# Freeze the independent pre-existing bounded-City GPU test source.
assert hashlib.sha256(raw).hexdigest()=='b8d38430c04aa7072db701a701d1ffd4d5f42d5e3928f886d6716402940b5580'
code=raw.decode()
code=edit(code,'@main @MainActor enum PausedAppleGPUChecks {','@MainActor enum GarageAppleChecks {')
code=edit(code,'    static func main()throws{','    static func run(_ bundlePath:String)throws{')
code=edit(code,'Bundle(path:CommandLine.arguments[1])','Bundle(path:bundlePath)')
code=edit(code,'populationLibraries:r.populationLibraries,completion:', 'populationLibraries:r.populationLibraries,streetPlacements:try CityX44StreetPlacements.load(root:root.appendingPathComponent("CityStreetPlacements")),completion:')
code=edit(code,'        let initial=try nonnil(stage.advancedQualificationFrame','''        var previewPolicy=CityDriveLaunchReceipt()
        try require(previewPolicy.begin(run,tick:0,garagePreview:true)&&previewPolicy.poll(run,at:1,uploadReady:true,gpuPending:false)==.draw,"garage preview policy")
        // The real offscreen terminal below has no drawable capability;
        // it must not be used as evidence to open the UIKit menu.
        let initial=try nonnil(stage.advancedQualificationFrame'''.replace(')==.draw',') == .draw'))
code=edit(code,'        try require(stage.pause(run:run),"explicit actual pause")','''        try require(initial.stamp.snapshot.ticks==0 && !previewPolicy.canDrive(run) && !previewPolicy.garageAfterPause,"offscreen cannot grant drive or menu")
        previewPolicy.stop()
        try require(!previewPolicy.garageAfterPause,"no manufactured displayed receipt")
        try require(stage.pause(run:run),"explicit actual test pause")''')
code=edit(code,'        print("ASHLEY_PAUSED_GARAGE_ACTUAL_METAL_PASS','        try stage.retire()\n        print("ASHLEY_DIRECT_GARAGE_OFFSCREEN_METAL_PASS')
baseDir=HERE.parent/'city-asterion-product-drawable'
base=(baseDir/'AppleProductSmoke.swift').read_text()
mark='        // Actual product (not the qualificationForMetalTest constructor).'
assert base.count(mark)==1
prefix=base.split(mark)[0].replace('@main @MainActor enum AppleProductSmoke {',
    (HERE.parent/'city-expanded-relic-gpu'/'AppleRelicAudit.swift.txt').read_text()+'\n@main @MainActor enum AppleExpandedRelicMetal {')
source=edit(prefix,'a.count==7','a.count==8')+(HERE.parent/'city-expanded-relic-gpu'/'AppleRelicTail.swift.txt').read_text()+'        try GarageAppleChecks.run(a[7])\n    }\n}\n'
script=(baseDir/'build-ipa.py').read_text()
stop='  # Reuse the exact original single-target optimized builder.'
script=edit(script,stop,'  print("ASHLEY_EXPANDED_RELIC_METAL_QUALIFIED graphSHA="+GRAPH+" resources=94 libraries=13 airTriples=47 physicalDevice=false",flush=True)\n'+stop)
script=edit(script,"recipe.VERSION='0.1.12';recipe.BUILD='43';recipe.IPA='Highway-Native-Lab-0.1.12-build43-expanded-city-unsigned.ipa'","recipe.VERSION='0.1.15';recipe.BUILD='46';recipe.IPA='Highway-Native-Lab-0.1.15-build46-garage-entry-unsigned.ipa'")
script=edit(script,"version=0.1.12 build=43 libraries=13","version=0.1.15 build=46 libraries=13")
script=edit(script,"'expanded_city_scope':36,","'expanded_city_scope':36,'expanded_relic_atomic':True,'strict_relic_offscreen_aa_b':True,'presentation_rate_choices':[0,30,60],'direct_garage_menu':True,'garage_offscreen_test':True,'garage_actual_drawable_test':False,")
script=edit(script,"122e76d6f1c6fe5a4cfc46a876f901eac2c401f727ad494de7acca24023c3bb5",GRAPH)
script=edit(script,"flags=manifest['default_flags']+[overlay.FLAG]","flags=manifest['default_flags']+[overlay.FLAG,'HIGHWAY_CITY_EXPANDED_RELICS']")
script=edit(script,"HERE/'AppleProductSmoke.swift'","PROBE,GARAGE_PROBE")
script=script.replace("len(files)==309","len(files)==311").replace("inputs=309 graphSHA=","inputs=311 graphSHA=").replace("'swift_inputs':309","'swift_inputs':311")
script=edit(script,"  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs)", """  # Same real resource inventory in a disposable macOS test bundle.
  import shutil,plistlib
  bundle=d/'GarageProbe.bundle';res=bundle/'Contents/Resources'
  shutil.copytree(d/'package/UnifiedResources',res)
  (bundle/'Contents/Info.plist').write_bytes(plistlib.dumps({'CFBundlePackageType':'BNDL','CFBundleIdentifier':'io.github.highway.test.direct-garage','CFBundleVersion':'1'}))
  plan.write_assets(res,extra)
  for library in maclibs.iterdir():shutil.copy2(library,res/library.name)
  run(d/'probe',d/'GeneratedPreviewAssets',physical,prior,facades,owner,maclibs,bundle)""")
assert 'GARAGE_PROBE' in script and 'GarageProbe.bundle' in script and GRAPH in script
sys.path.insert(0,str(baseDir))
with tempfile.TemporaryDirectory(prefix='hwy-garage-metal-probe-') as name:
 probe=Path(name)/'AppleExpandedRelicMetal.swift';probe.write_text(source)
 garageProbe=Path(name)/'GarageAppleChecks.swift';garageProbe.write_text(code)
 exec(compile(script,str(baseDir/'build-ipa.py'),'exec'),{'__file__':str(baseDir/'build-ipa.py'),'__name__':'__main__','PROBE':probe,'GARAGE_PROBE':garageProbe})
