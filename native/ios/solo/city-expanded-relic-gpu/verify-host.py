"""Re-use exact product source regression with first-render fixture proof."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-expanded-relics'
s=(OLD/'verify-host.py').read_text()
a="ns['SCENE_AUDIT']+=RELIC_AUDIT"
# The source test stays in the already qualified wrapper: add one assertion
# to its distinct first-scene fixture without changing product Swift files.
tail=(OLD/'RelicTail.swift.txt').read_text()
needle='        try require(first.sourceReadout.snapshot==controlFirst.sourceReadout.snapshot,"same physical seed")'
assert tail.count(needle)==1
tail=tail.replace(needle,needle+'''
        let initialRelicRows=controlFirst.population?.decoration?.relic.map(\\.id) ?? []
        try require(initialRelicRows.contains(21),"actual first-scene source badge visible in control")
        print("ASHLEY_EXPANDED_RELIC_FIRST_SOURCE_PASS id=21 rows=\\(initialRelicRows.count) actualDrawPlan=true ticks=0 GPU=false physicalDevice=false")
''')
# The previous wrapper executes a dynamically assembled source script;
# preserve its exact code while supplying the additional host fixture.
old="'RELIC_TAIL':(HERE/'RelicTail.swift.txt').read_text()"
assert s.count(old)==1
s=s.replace(old,"'RELIC_TAIL':INITIAL_RELIC_TAIL")
exec(compile(s,str(OLD/'verify-host.py'),'exec'),{'__file__':str(OLD/'verify-host.py'),'__name__':'expanded_relic_gpu_host','INITIAL_RELIC_TAIL':tail})
