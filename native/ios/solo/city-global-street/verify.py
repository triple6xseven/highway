"""Pure original full-world street distance, without any admission change."""
from pathlib import Path
import tempfile,hashlib,subprocess,sys,os,re,struct,json
here=Path(__file__).resolve().parent
graph,witness,bends=map(Path,sys.argv[1:])
sha=lambda x:hashlib.sha256(x).hexdigest()
files={p.name:sha(p.read_bytes()) for p in graph.iterdir()}
assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
assert sha(witness.read_bytes())=='7629be32374bb1d62daedfacc60b8c00c061013fe083859d62c8e257b59b264d'
p=graph/'CityTileArchive.swift';raw=p.read_bytes()
assert sha(raw)=='9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a'
s=raw.decode()
start=s.index('enum CityTileError:');end=s.index('/// Physical static serial')
base=s[start:end]
words=re.findall(r'0x[0-9a-f]{8}',base[base.index('private static let asterionBendWords'):base.index('private static func hairpin')])
blob=struct.pack('<%dI'%len(words),*[int(x,16) for x in words])
assert len(words)==720 and blob==bends.read_bytes() and sha(blob)=='2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8'
add=(here/'Helper.txt').read_text();a='    static func finite(_ x:Double';assert base.count(a)==s.count(a)==1
# Source helper only; existing admittedStreetDistance and window authorization unchanged.
candidate=s.replace(a,add+a)
assert candidate.replace(add,'',1)==s
with tempfile.TemporaryDirectory(prefix='hwy-global-street-') as name:
 d=Path(name);src=d/'Checks.swift'
 src.write_text('import Foundation\n'+base.replace(a,add+a)+(here/'Checks.swift').read_text())
 subprocess.run([os.environ.get('SWIFTC','swiftc'),'-O','-whole-module-optimization','-parse-as-library',str(src),'-o',str(d/'check')],check=True)
 subprocess.run([str(d/'check'),str(witness)],check=True)
print('ASHLEY_CITY_GLOBAL_STREET_SEALED_SOURCE_PASS originalBends=720 exactSource=true oldAdmissionUnchanged=true candidateFileSHA='+sha(candidate.encode()))
