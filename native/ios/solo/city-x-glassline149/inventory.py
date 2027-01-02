#!/usr/bin/env python3
"""Read exact selected Build66 source dependencies; no activation, no assets or user data."""
from pathlib import Path
import hashlib, json, re, sys
BASE='93fdc7529d72c942fdd3abca3ec6173c7e9df73b44dcdd6f7196f659762b1e1d'
H=lambda x: hashlib.sha256(x).hexdigest()
C=lambda x: (json.dumps(x,sort_keys=True,separators=(',',':'))+'\n').encode()
MARK=re.compile(r'(?i)WestOrchid147|WestX54|WEST_ORCHID_147|schema\s*==\s*15|case\s+15:|terrain-observed-west-orchid-147|\.observedNorthCorridor144|\.qualifiedAsterionObservedNorthCorridorX53')
REQUIRED={'CityTileArchive.swift','CityCheckpoint.swift','CityCollisionSourceProjection.swift','CityVehicleSupport.swift','CityHeliosProductBindingX44.swift','CityGroundedWallResponse.swift'}
def collect(graph,out):
    leaf={p.name:p.read_bytes() for p in graph.glob('*.swift') if p.is_file() and not p.is_symlink()}
    roster={n:H(b) for n,b in leaf.items()}; assert len(roster)==451 and H(C(roster))==BASE, 'Build66 source identity'
    assert REQUIRED.issubset(leaf),'missing City dependencies'
    out.mkdir(); (out/'swift').mkdir(); index={}
    for name,b in sorted(leaf.items()):
        matches=[(i,line) for i,line in enumerate(b.decode().splitlines(),1) if MARK.search(line)]
        if matches or name in REQUIRED:
            index[name]={'sha256':roster[name],'matches':matches}
            # This graph is assembled entirely from already published repo sources.
            # Retain exact relevant City-owned dependency text only, not shared assets.
            if name.startswith('City') or name in REQUIRED:
                (out/'swift'/name).write_bytes(b)
    (out/'ROSTER.json').write_bytes(C(roster))
    (out/'REFERENCES.json').write_bytes(C(index))
    print('CITY149_EXACT_BUILD66_INVENTORY',BASE,len(roster),len(index))
    for name,row in index.items():
        print('CITY149_DEPENDENCY',name,row['sha256'],len(row['matches']))
    assert all(H(p.read_bytes())==roster[p.name] for p in (out/'swift').glob('*.swift'))
    assert H(C({p.name:H(p.read_bytes()) for p in graph.glob('*.swift')}))==BASE
if __name__=='__main__': collect(*map(Path,sys.argv[1:]))
