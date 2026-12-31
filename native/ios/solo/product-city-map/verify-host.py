"""Re-use authenticated 46 host harness and extend its real paused route."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-presentation-rate'
s=(OLD/'verify-host.py').read_text().replace('008fff2f129e41999bab7fa78ffb89c9119cc7f41a5bc98ffa7a164310481983','09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef')
mark="tail+='\\n        for rate in [NativePresentationRate.fps30,.fps60] {\\n'+rateTail"
assert s.count(mark)==1
# The previous real product witness consumes every source interval,
# including its baseline. Re-use that exact accepted 120-tick drive and
# evaluate the map at its paused boundary. No second route recipe.
s=s.replace(mark,"rateTail=edit(rateTail,'            receipts.stop()','            receipts.stop()\\n'+MAP_TAIL)\n"+mark)
mark="audit=(OLD/'RelicAudit.swift.txt').read_text()"
assert s.count(mark)==1
s=s.replace(mark,"tail+=GARAGE_TAIL\n"+mark)
needle="'NativeSoloCameraCatalogue.generated.swift']"
assert s.count(needle)==1
s=s.replace(needle,"'NativeSoloCameraCatalogue.generated.swift','NativeCityMap.swift','NativeCityMapSource.generated.swift']")
exec(compile(s,str(OLD/'verify-host.py'),'exec'),{'__file__':str(OLD/'verify-host.py'),'__name__':'city_map_host','GARAGE_TAIL':(HERE.parent/'product-garage-entry'/'GarageTail.swift.txt').read_text(),'MAP_TAIL':(HERE/'MapStageTail.swift.txt').read_text()})
