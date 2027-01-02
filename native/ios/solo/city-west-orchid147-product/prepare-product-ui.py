#!/usr/bin/env python3
"""Extend exact PB UIKit plan for the candidate 147 selected Home/map."""
from pathlib import Path
import hashlib,json,shutil,sys
assert __debug__
here=Path(__file__).resolve().parent;graph,plan,westArchive=map(lambda p:Path(p).resolve(),sys.argv[1:]);H=lambda b:hashlib.sha256(b).hexdigest();C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
source=json.loads((here/'SOURCE-PLAN.json').read_bytes());roster={p.name:H(p.read_bytes())for p in graph.glob('*.swift')};assert len(roster)==443 and H(C(roster))==source['candidateProductGraph']
g=json.loads((plan/'GRAPH.json').read_bytes());assert g['productGraph']==source['pbSourceGraph'] and g['sourceCount']==443 and not g['productActivation']
g['productGraph']=source['candidateProductGraph'];(plan/'GRAPH.json').write_bytes(C(g))
flags=json.loads((plan/'PRODUCT-FLAGS.json').read_bytes());newFlags=json.loads((here/'PRODUCT-FLAGS.json').read_bytes());assert len(flags)==68 and newFlags[:68]==flags and len(newFlags)==72;(plan/'PRODUCT-FLAGS.json').write_bytes(C(newFlags))
res=json.loads((plan/'RESOURCE-PINS.json').read_bytes());assert len(res['files'])==284 and res['sourceGraph']==source['pbSourceGraph'];b=westArchive.read_bytes();assert len(b)==2719101 and H(b)=='06b0659d0c8cc4592720bcfeeba8aef6a0fc8360f1749c944c46236d0ae81a5c';leaf='CityHeliosPhysicalAssetsX44/terrain-observed-west-orchid-147.json';dest=plan/'assets'/leaf;assert not dest.exists();dest.write_bytes(b);res['sourceGraph']=source['candidateProductGraph'];res['files'][leaf]={'bytes':len(b),'sha256':H(b)};(plan/'RESOURCE-PINS.json').write_bytes(C(res))
w=plan/'ui-witness';shutil.copyfile(here/'West147MapUIKitChecks.swift',w/'West147MapUIKitChecks.swift')
def exact(s,a,b):assert s.count(a)==1,(a,s.count(a));return s.replace(a,b)
p=w/'UIKitWitnessHost.swift';s=p.read_text();s=exact(s,'            #if HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED\n            guard CityExpandedWorldDomain.product == .observedNorthCorridor144,','            #if HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_WEST_ORCHID_147_RENDER_QUALIFIED\n            suites["productMap147"]=try West147MapUIKitChecks.run(parent:parent)\n            #elseif HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_RENDER_QUALIFIED\n            guard CityExpandedWorldDomain.product == .observedNorthCorridor144,');p.write_text(s)
p=w/'run-ui-witness.py';s=p.read_text();s=exact(s,'len(resource_pins["files"])==284','len(resource_pins["files"])==285');s=exact(s,'suite_names["productMapGuide144"]=23','suite_names["productMap147"]=20;witness_files.append(here/"West147MapUIKitChecks.swift")');s=exact(s,'leaf="terrain-observed-north-corridor-144.json" if "HIGHWAY_CITY_EXPANDED_NORTH_CORRIDOR_144_PRODUCT_CANDIDATE" in flags else "terrain-observed-136.json"','leaf="terrain-observed-west-orchid-147.json"');p.write_text(s)
print('WEST147_UIKIT_CANDIDATE_PLAN',source['candidateProductGraph'],443,285,72,'actualUIKitPending=true')
