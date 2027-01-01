#!/usr/bin/env python3
"""Same private scope39; add only its explicit host Orbital start."""
from pathlib import Path
import sys,subprocess
src,previous,dst=map(Path,sys.argv[1:])
subprocess.run([sys.executable,str(previous),str(src),str(dst)],check=True)
p=dst/'CityVehicleSession.swift';s=p.read_text()
a='guard archive.scope != .hostNorth115 || northWitness, start != .north115Witness || northWitness else{throw CityTileError.unsupportedSource}'
b='''let orbitalNorth=archive.scope == .hostNorth115 && damageOrbitalWitness && start == .orbital && tiles==CityTileGrid.scopeIDs
        guard archive.scope != .hostNorth115 || northWitness || orbitalNorth,start != .north115Witness || northWitness else{throw CityTileError.unsupportedSource}'''
assert s.count(a)==1
p.write_text(s.replace(a,b))
print('HOST_ORBITAL_NORTH115_SCOPE_PASS onlyExplicitOriginalOrbital=true')
