"""Actual Apple offscreen A/A/B, no changes to source graph or shipped IPA."""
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
    (HERE/'AppleRelicAudit.swift.txt').read_text()+'\n@main @MainActor enum AppleExpandedRelicMetal {')
source=prefix+(HERE/'AppleRelicTail.swift.txt').read_text()+'    }\n}\n'
script=(OLD/'build-ipa.py').read_text()
stop='  # Reuse the exact original single-target optimized builder.'
assert script.count(stop)==1
script=script.split(stop)[0]+'''
  print("ASHLEY_EXPANDED_RELIC_METAL_QUALIFIED graphSHA="+GRAPH+" resources=94 libraries=13 airTriples=47 ipa=false physicalDevice=false",flush=True)
if __name__=='__main__':main()
'''
script=script.replace("122e76d6f1c6fe5a4cfc46a876f901eac2c401f727ad494de7acca24023c3bb5","7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64")
script=script.replace("flags=manifest['default_flags']+[overlay.FLAG]","flags=manifest['default_flags']+[overlay.FLAG,'HIGHWAY_CITY_EXPANDED_RELICS']")
script=script.replace("HERE/'AppleProductSmoke.swift'","PROBE")
assert 'HIGHWAY_CITY_EXPANDED_RELICS' in script and 'PROBE' in script
# The prior build imports its own overlay, not the later source overlay.
sys.path.insert(0,str(OLD))
with tempfile.TemporaryDirectory(prefix='hwy-relic-metal-probe-') as name:
 probe=Path(name)/'AppleExpandedRelicMetal.swift';probe.write_text(source)
 exec(compile(script,str(OLD/'build-ipa.py'),'exec'),{'__file__':str(OLD/'build-ipa.py'),'__name__':'__main__','PROBE':probe})
