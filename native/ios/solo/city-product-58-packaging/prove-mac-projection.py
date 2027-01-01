"""Prove the SDK repair changes zero actual Mac scene compiler inputs."""
from pathlib import Path
import ast,hashlib,json,re,sys
repo,owner,old,new,out=map(Path,sys.argv[1:])
def sha(b):return hashlib.sha256(b).hexdigest()
def canon(v):return (json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def graph(path):
 f={p.name:sha(p.read_bytes())for p in path.iterdir()};assert len(f)==344;return f,sha(canon(f))
og,oh=graph(old);ng,nh=graph(new)
assert oh=='8f7707f31b861dabbec95351a6421431d016039d8e9721cfc6aa5a9102385654' and nh=='342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617'
changed={p for p in og if og[p]!=ng[p]}
assert changed=={'TidalLiveController.swift'} and og['TidalLiveController.swift']=='77e0cd2244695dad19994a4a8e162fff130139d335377c012c6a7853715e7bde' and ng['TidalLiveController.swift']=='a1f13daa5cffcef04be9ad7860eba836c3353a6ed4963570dcccb72392c428a6'
manifest=owner/'native/ios/city-lab/app/helios-product-appearance-x44/ExpectedCombinedGraph.v1.json'
raw=manifest.read_bytes();assert sha(raw)=='8bae71138b08edbc71d622aff894661007008f455418498df7a9392b59dee5c1'
names={r['name']for r in json.loads(raw)['candidate']};assert len(names)==192
profile=repo/'native/ios/solo/city-stage-latency/apple-profile.py';r=profile.read_bytes();assert sha(r)=='2caabeb6424bcd6f5aad5aded22e4f7b25cd326ac27c1c1be6f3c90f1b83bc29'
gpu=repo/'native/ios/solo/product-package/integrated-gpu.py';g=gpu.read_text()
excluded=ast.literal_eval(re.search(r'^EXCLUDED=(\{[^\n]+\})$',g,re.M).group(1));assert excluded<=names
additional=set(re.search(r'additional=set\("([^"]+)"\.split\(\)\)',r.decode()).group(1).split())
adapter=repo/'native/ios/solo/city-product-57/apple/apple-scope48.py';b=adapter.read_bytes();assert sha(b)=='3e40831f8fde1bc44b227a0cfb9fc0f58a134eae75859b25b71371d4fe9971ef'
x=re.search(r'include=\(names-build\.gpu\.EXCLUDED\)\|additional\|(\{[^}]+\})',b.decode())
assert x
selected=(names-excluded)|additional|ast.literal_eval(x.group(1))
assert len(selected)==215 and selected<=set(og) and selected.isdisjoint(changed)
assert all(og[n]==ng[n] for n in selected)
receipt={'oldGraph':oh,'newGraph':nh,'changedOnly':sorted(changed),'macSourceInputs':len(selected),'macInputInventorySHA256':sha(canon({n:og[n]for n in sorted(selected)})),'manifestSHA256':sha(raw),'profileSHA256':sha(r),'adapterSHA256':sha(b),'gpuSourceSHA256':sha(g.encode()),'sameMacInputBytesBeforeExistingIdenticalTestOverlays':True}
assert not out.exists();out.write_bytes(canon(receipt))
print('BUILD58_R2_MAC_PROJECTION_PASS',sha(out.read_bytes()),receipt['macInputInventorySHA256'])
