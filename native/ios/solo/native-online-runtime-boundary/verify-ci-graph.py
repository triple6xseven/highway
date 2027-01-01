#!/usr/bin/env python3
"""Independent exact artifact receipt and all-leaf gate for separate CI jobs."""
import hashlib,json,sys
from pathlib import Path
assert __debug__ and len(sys.argv)==2
root=Path(sys.argv[1])
expected={'graph':'342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617','leaves':344,'recipeCommit':'3093a3fad07691dc38957f76093b30f07de5e4a4','oldOwnerCommit':'c2400efa5cdf94075fe21b2c36635b503bda8bf2','webMainCommit':'b85e1a80e923d65c195a1f2a09f2c33dfbbdc5f6','originalFixtureRunIDs':[53059959958,53016917648,52888624109],'originalFixtureArtifactIDs':[18369557160,18351261047,18297229934],'sourceOnly':True,'newProductLink':False,'productActivation':False,'noIPA':True}
assert set(n.name for n in root.iterdir())=={'GRAPH-RECEIPT.json','graph'}
receipt=root/'GRAPH-RECEIPT.json';g=root/'graph'
assert receipt.is_file() and not receipt.is_symlink() and g.is_dir() and not g.is_symlink()
canon=lambda d:(json.dumps(d,sort_keys=True,separators=(',',':'))+'\n').encode()
assert receipt.read_bytes()==canon(expected)
sha=lambda b:hashlib.sha256(b).hexdigest()
leaves=list(g.iterdir())
assert len(leaves)==344 and all(p.suffix=='.swift' and p.is_file() and not p.is_symlink() for p in leaves)
assert sha(canon({p.name:sha(p.read_bytes()) for p in leaves}))==expected['graph']
print('NATIVE_ONLINE_EXACT_CI_GRAPH_RECEIPT_PASS graph='+expected['graph']+' leaves=344 originalFixtures=3 noActivation=true')
