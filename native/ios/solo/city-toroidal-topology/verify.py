"""Authenticated pure full-world address geometry; no physical scope activation."""
from pathlib import Path
import tempfile,hashlib,subprocess,sys,os,json
here=Path(__file__).resolve().parent
graph,height=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
files={p.name:sha(p.read_bytes()) for p in graph.iterdir()}
assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
assert sha(height.read_bytes())=='0b86e390819762845c5cfd38571ff7f766a767436902c86aeb9055bf2874419a'
assert files['CityTileArchive.swift']=='9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a'
assert files['CityHeliosAdmission.swift']=='4da6998e90b702e4c6e7c7e1c70b4c03287c459d0d33b7eb11d80cf5b17f4ab7'
s=(graph/'CityTileArchive.swift').read_text();p=s[s.index('enum CityTileError:'):s.index('/// Physical static serial')]
a=(graph/'CityHeliosAdmission.swift').read_text();start=a.index('    private static func footprint(');end=a.index('    /// Diagnostic-only projection',start)
with tempfile.TemporaryDirectory(prefix='hwy-world-topology-') as name:
 d=Path(name);src=d/'Projection.swift'
 src.write_text('import Foundation\n'+p+'\nenum CityHeliosAdmissionError:Error {case unsupportedFootprint}\nenum Legacy{\n'+a[start:end].replace('private static func','static func',1)+'}\n')
 subprocess.run([os.environ.get('SWIFTC','swiftc'),'-O','-whole-module-optimization','-parse-as-library',str(src),str(here/'CityToroidalNeighborhood.swift'),str(here/'Tests.swift'),'-o',str(d/'check')],check=True)
 subprocess.run([str(d/'check'),str(height)],check=True)
