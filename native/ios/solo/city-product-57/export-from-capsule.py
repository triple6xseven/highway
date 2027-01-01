"""Re-use only the exact independently regenerated first-wave48 descriptor.
No full-city re-audit on each Apple runner. Preserve all original exporter
checks and require the exact whole output archive, not just its inventory.
Usage: export-from-capsule.py OLD41 FULL_COLLISION HEIGHT OUTPUT
"""
from pathlib import Path
import hashlib,sys
here=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
original=here.parent/'city-wave48'/'export48.py'
raw=original.read_bytes()
assert sha(raw)=='eb5fdba695671c3aebcead28d7d7fa29a6941e46f0dbc37641c8266d84a9dfaa'
scope=here/'wave48-corridor.generated.json'
assert sha(scope.read_bytes())=='e37f789cc12c4359cab6755789a96f65f8fa0953f15dfd50e11e1732cd90d2c6'
assert len(sys.argv)==5
old,source,height,out=sys.argv[1:]
assert not Path(out).exists()
s=raw.decode()
def replace(a,b):
 global s
 assert s.count(a)==1
 s=s.replace(a,b)
replace("'1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a'","'e37f789cc12c4359cab6755789a96f65f8fa0953f15dfd50e11e1732cd90d2c6'")
replace("w=next(x for x in json.loads(raw[corridors])['waves'] if x['name']=='first-wave48')","w=json.loads(raw[corridors]);assert w['name']=='first-wave48'")
sys.argv=[str(original),old,str(scope),source,height,out]
exec(compile(s,str(original),'exec'),{'__file__':str(original),'__name__':'__main__'})
assert sha(Path(out).read_bytes())=='1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949'
print('WAVE48_CAPSULE_EXACT_PASS authenticated_original_archive=true no_new_scope=true')
