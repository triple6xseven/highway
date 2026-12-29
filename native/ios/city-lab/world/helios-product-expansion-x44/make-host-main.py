"""Re-use exact X43 Stage source cohort and add a real 2460 tick corridor."""
from pathlib import Path
from hashlib import sha256
import sys
a=Path(sys.argv[1]).read_bytes()
assert sha256(a).hexdigest()=='655114ece53ca0d9f0aed7539b56b6f55caf99baa1efa28d4b740ef3e430fef5'
s=a.decode().replace('X43_PHYSICAL','X44_PHYSICAL').replace('X43_PACKAGE','X44_PACKAGE').replace('X43_OUTER','X44_OUTER').replace('CityHeliosProductBindingX43','CityHeliosProductBindingX44').replace('CityHeliosPhysicalResourcesX43','CityHeliosPhysicalResourcesX44').replace('CityHeliosDiagnosticRequestX43','CityHeliosDiagnosticRequestX44').replace('--highway-helios-x43','--highway-helios-x44').replace('terrain-helios-14.json','terrain-asterion-36.json').replace('.qualifiedHelios132X42','.qualifiedAsterionX44')
q=Path(__file__).resolve().parent
def change(a,b):
 global s
 assert s.count(a)==1,a;s=s.replace(a,b,1)
change('a.count==13,"old oracle, old assets, exact 14 physical package, outer tape, old terrain, next edge tape"',
       'a.count==15,"old original tapes, exact 36 physical package, old terrain, real corridor and 14 terrain"')
change('        let oldPhysical=CityHeliosProductAssets(terrain:try bytes(a[11]),registry:registryBytes,npcGround:ground)',
'''        let oldPhysical=CityHeliosProductAssets(terrain:try bytes(a[11]),registry:registryBytes,npcGround:ground)
        let old14=CityHeliosProductAssets(terrain:try bytes(a[14]),registry:registryBytes,npcGround:ground,scope:.qualifiedHelios132X42)
        let corridor=try JSONDecoder().decode(Oracle.self,from:bytes(a[13]))
        try require(corridor.sourceRevision==oracle.sourceRevision&&corridor.sourceTree==oracle.sourceTree&&corridor.traces.count==1&&corridor.traces[0].name=="asterionCorridor"&&corridor.traces[0].rows.count==2460,"independent source corridor")''')
# The unchanged genuine 14-owner boundary must still refuse next 131.
change('''        let exit=try open(.heliosOuterWest),exitInitial=exit.readout
        let exitH=try attach(exit),exitRun=try exit.resume(),exitID=exit.physicalOwnerForHost,src=next.traces[0]''',
'''        let exit=try CityHeliosProductBindingX43.qualificationForHost(assets,physical:old14,route:.heliosOuterWest,streamDigest:stream,digest:digest),exitInitial=exit.readout
        let exitH=try need(exit.handlers(),"prior actual touch")
        try require(exit.confirmAttachment(true),"prior actual attachment")
        exit.setFocused(true);exit.certifyLayout(true)
        let exitRun=try exit.resume(),exitID=exit.physicalOwnerForHost,src=next.traces[0]''')
# These actual old14 errors use the unchanged old binder type.
start=s.index('        let exit=');end=s.index('        try require(matches==1800',start)
s=s[:start]+s[start:end].replace('CityHeliosProductBindingX44.Failure','CityHeliosProductBindingX43.Failure')+s[end:]
# The old 14 successful cohort and new 37 both run through original source.
start=s.index('        print("X44_PHYSICAL_PASS');
s=s[:start]+(q/'CorridorMain.swift.txt').read_text()+s[s.index('    }\n}',start):]
Path(sys.argv[2]).write_text(s)
