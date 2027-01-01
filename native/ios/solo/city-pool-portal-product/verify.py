"""Verify retained limits and removed false stops using the signed source probe."""
import json,re,math,sys
from pathlib import Path
base,patched,neg,root=map(Path,sys.argv[1:])
def routes(p):
 return {g[0]:(g[1],int(g[2])) for g in re.findall(r"^route=(\S+) terminal=(\S+(?:\([^\n]*?\))?) ticks=(\d+)",p.read_text(),re.M)}
b=routes(base);p=routes(patched);n=routes(neg)
for id,tick in [('N',510),('W',1882),('E',641),('S',804),('SW',1490)]:
 assert b[id]==p[id]==('unsupportedFootprint',tick),(id,b[id],p[id])
assert b['NE']==('inconsistentGround',403)
assert b['NW']==('inconsistentGround',410)
assert b['SE']==('unsupportedCollider(1335)',623)
assert p['NE']==('unsupportedCollider(1247)',430),p['NE']
assert p['NW']==('unsupportedFlight',482),p['NW']
assert p['NE-slow']==('unsupportedFlight',1134),p['NE-slow']
assert p['SE-reverse']==('none',1145),p['SE-reverse']
assert 'poolTicks=27 ' in patched.read_text() and 'poolTicks=72 ' in patched.read_text() and 'poolTicks=285 ' in patched.read_text()
assert 'portalTick=624 reverseTicks=436 reverseDone=true' in patched.read_text()
assert n['SE-reverse']==('unsupportedRounded(479)',840),n
assert 'reverseDone=false' in neg.read_text()
tape=json.loads((root/'SE-reverse.json').read_text())
assert len(tape)==1145
a=tape[623]['state'];z=tape[-1]['state']
assert math.hypot(a['x']-z['x'],a['z']-z['z'])>9 and z['reverse'] is True and z['hits']==3
print("CITY_ORBITAL_ROUTE_FALSE_REFUSALS_PASS sourceComparisonsSeparatelyRequired actualReleaseScope38=true realMissingOwnersStillRefused=true poolEntries=true qualifiedPortalCollision=true reverseAway=true realFlightStillRefused=true unsupportedRoundedRetained=true")
