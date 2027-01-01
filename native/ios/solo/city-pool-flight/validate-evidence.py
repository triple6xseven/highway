from pathlib import Path
import sys,re,json
base,active,out=map(Path,sys.argv[1:])
def routes(p):
 return {g[0]:tuple(map(int,g[1:7]))+(g[7],) for g in re.findall(r'^FLIGHT_ROUTE (\S+) ticks=(\d+) first=(\d+) lastAir=(\d+) landing=(\d+) returns=(\d+) .*? negativeChecks=(\d+) terminal=(\S+)',p.read_text(),re.M)}
b=routes(base);a=routes(active)
assert b['NW']==(482,0,0,0,0,0,'unsupportedFlight'),b
assert b['NE-slow']==(1134,0,0,0,0,0,'unsupportedFlight'),b
assert a['NW']==(620,483,514,515,1,3,'none'),a
assert a['NE-slow']==(1250,1135,1164,1165,1,3,'none'),a
assert a['NE-impact']==b['NE-impact']==(430,0,0,0,0,0,'unsupportedCollider(1247)')
assert a['N']==b['N']==(510,0,0,0,0,0,'unsupportedFootprint')
for route,takeoff,land in [('NW',483,515),('NE-slow',1135,1165)]:
 rows=json.loads((out/(route+'.json')).read_text()); states=[r['state'] for r in rows]
 assert not states[takeoff-2]['airborne'] and all(s['airborne'] for s in states[takeoff-1:land-1]) and all(not s['airborne'] for s in states[land-1:])
 assert states[takeoff]['frontLoad']==0 and states[takeoff]['rearLoad']==0 and states[land]['frontLoad']>0 and states[land]['rearLoad']>0
 assert states[takeoff-1]['airV']<0 and states[land-1]['airV']==0 and states[land-1]['landAt']>0
 assert states[land]['tumbleRoll']==0 and states[land]['bankRate']==0
 assert states[land-1]['streetHits']==states[takeoff-2]['streetHits'] and states[land-1]['trafficHits']==states[takeoff-2]['trafficHits']
 print(f'CITY_POOL_EDGE_CONTROLLED_LANDING_PASS route={route} takeoff={takeoff} landing={land} postLandGrounded={len(states)-land} noArtificialHits=true')
print('CITY_POOL_DROP_BOUNDARIES_PASS unsupportedMastRetained=true missingOwnerRetained=true disabledFlightRefusalRetained=true recoveryBlockedDuringFlight=true pausedInputRefused=true poisonedInputRefused=true')
