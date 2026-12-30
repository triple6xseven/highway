"""Run prior actual Stage regressions plus expanded pickup source/UI seam."""
from pathlib import Path
import sys
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'city-asterion-product-drawable'
s=(OLD/'verify-host.py').read_text()
s=s.replace("122e76d6f1c6fe5a4cfc46a876f901eac2c401f727ad494de7acca24023c3bb5","7b8407fcca58257916b57a227e33cdefa9f77d8da56039d70c4d765abeaf9d64")
# The earlier runner binds its own HERE. Extend its generated harness, not
# a parallel fake physics or draw implementation.
marker="exec(compile(s,str(p),'exec'),ns);ns['main']()"
assert s.count(marker)==1
s=s.replace(marker,'''s=overlay.edit(s,"  harness=d/'HostChecks.swift';", "  tail=tail+"+repr(RELIC_TAIL)+"\\n  harness=d/'HostChecks.swift';")
s=s.replace("HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW']", "HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW','HIGHWAY_CITY_EXPANDED_RELICS']")
ns['SCENE_AUDIT']+=RELIC_AUDIT
exec(compile(s,str(p),'exec'),ns);ns['main']()''')
exec(compile(s,str(OLD/'verify-host.py'),'exec'),{'__file__':str(OLD/'verify-host.py'),'__name__':'expanded_relic_host','RELIC_TAIL':(HERE/'RelicTail.swift.txt').read_text(),'RELIC_AUDIT':(HERE/'RelicAudit.swift.txt').read_text()})
