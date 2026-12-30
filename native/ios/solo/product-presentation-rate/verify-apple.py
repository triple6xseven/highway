"""Actual Apple offscreen A/A/B, then verified same-bundle unsigned build45."""
from pathlib import Path
import tempfile,sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-asterion-product-drawable'
base=(OLD/'AppleProductSmoke.swift').read_text()
mark='        // Actual product (not the qualificationForMetalTest constructor).'
assert base.count(mark)==1
# Exact tested build43 setup and resources. Only the new harness body and
# original persistent collection flag change. No synthetic displayed receipt.
prefix=base.split(mark)[0].replace('@main @MainActor enum AppleProductSmoke {',
    (HERE.parent/'city-expanded-relic-gpu'/'AppleRelicAudit.swift.txt').read_text()+'\n@main @MainActor enum AppleExpandedRelicMetal {')
source=prefix+(HERE.parent/'city-expanded-relic-gpu'/'AppleRelicTail.swift.txt').read_text()+'    }\n}\n'
script=(OLD/'build-ipa.py').read_text()
stop='  # Reuse the exact original single-target optimized builder.'
assert script.count(stop)==1
# Package only after the actual strict GPU harness exits successfully.
script=script.replace(stop, '  print("ASHLEY_EXPANDED_RELIC_METAL_QUALIFIED graphSHA="+GRAPH+" resources=94 libraries=13 airTriples=47 physicalDevice=false",flush=True)\n'+stop,1)
script=script.replace("recipe.VERSION='0.1.12';recipe.BUILD='43';recipe.IPA='Highway-Native-Lab-0.1.12-build43-expanded-city-unsigned.ipa'","recipe.VERSION='0.1.14';recipe.BUILD='45';recipe.IPA='Highway-Native-Lab-0.1.14-build45-frame-rate-unsigned.ipa'")
script=script.replace("version=0.1.12 build=43 libraries=13","version=0.1.14 build=45 libraries=13")
script=script.replace("'expanded_city_scope':36,","'expanded_city_scope':36,'expanded_relic_atomic':True,'strict_relic_offscreen_aa_b':True,'presentation_rate_choices':[0,30,60],")
script=script.replace("122e76d6f1c6fe5a4cfc46a876f901eac2c401f727ad494de7acca24023c3bb5","008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983")
script=script.replace("flags=manifest['default_flags']+[overlay.FLAG]","flags=manifest['default_flags']+[overlay.FLAG,'HIGHWAY_CITY_EXPANDED_RELICS']")
script=script.replace("HERE/'AppleProductSmoke.swift'","PROBE")
script=script.replace("len(files)==309","len(files)==310").replace("inputs=309 graphSHA=","inputs=310 graphSHA=").replace("'swift_inputs':309","'swift_inputs':310")

assert 'HIGHWAY_CITY_EXPANDED_RELICS' in script and 'PROBE' in script
# The prior build imports its own overlay, not the later source overlay.
sys.path.insert(0,str(OLD))
with tempfile.TemporaryDirectory(prefix='hwy-relic-metal-probe-') as name:
 probe=Path(name)/'AppleExpandedRelicMetal.swift';probe.write_text(source)
 exec(compile(script,str(OLD/'build-ipa.py'),'exec'),{'__file__':str(OLD/'build-ipa.py'),'__name__':'__main__','PROBE':probe})
