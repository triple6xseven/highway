#!/usr/bin/env python3
"""MANUAL qualification recipe. Requires Apple Xcode SDKs, no push/run/archive."""
from pathlib import Path
import tempfile, hashlib, subprocess, json,sys
here=Path(__file__).parent
base,graph=map(Path,sys.argv[1:])
h=lambda x:hashlib.sha256(x).hexdigest()
canonical=lambda v:(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def graph_id(path):
 return h(canonical({p.name:h(p.read_bytes()) for p in path.iterdir()}))
plan=(here/'BASE-LINK-PLAN.json').read_bytes()
assert h(plan)=='e67401bbcec4af0ccf50896f17b0e8aaaeb98cc112d31d40ec8cac32f6fcf95c'
flags=json.loads(plan)['compileFlags'];a='HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION';b='HIGHWAY_NATIVE_GARAGE_TYRE_PANEL_QUALIFICATION'
assert graph_id(base)=='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
assert graph_id(graph)=='807a292ce53bbaf98d6802524ce3a9c0e1a7d5845d8d31e09cfa8a9f4ba67505'
with tempfile.TemporaryDirectory(prefix='hwy-garage-panel-sdk-') as name:
 path=Path(name)
 witness=path/'TyrePanelUIKitChecks.swift';witness.write_bytes((here/'TyrePanelUIKitChecks.swift.txt').read_bytes())
 def run(sdk,target,paths,ff,label):
  sdkpath=subprocess.check_output(['xcrun','--sdk',sdk,'--show-sdk-path'],text=True).strip()
  subprocess.run(['xcrun','--sdk',sdk,'swiftc','-sdk',sdkpath,'-target',target,'-swift-version','5',
                  '-module-name','HighwayNative','-parse-as-library','-typecheck','-module-cache-path',str(path/'cache'/sdk),
                  *[x for f in flags+ff for x in ['-D',f]],*[str(p) for p in paths]],check=True)
  print('GARAGE_TYRE_PANEL_APPLE_TYPECHECK_PASS',sdk,target,label,len(paths),flush=True)
 originals=sorted(base.glob('*.swift'));selected=sorted(graph.glob('*.swift'))
 assert len(originals)==345 and len(selected)==346
 run('iphoneos','arm64-apple-ios16.0',originals,[],'base345')
 run('iphoneos','arm64-apple-ios16.0',selected,[],'both-flags-off')
 run('iphoneos','arm64-apple-ios16.0',selected,[a],'readout-only')
 run('iphoneos','arm64-apple-ios16.0',selected,[a,b],'panel-and-readout')
 run('iphoneos','arm64-apple-ios16.0',selected+[witness],[a,b],'panel-and-test-witness')
 run('iphonesimulator','arm64-apple-ios16.0-simulator',selected+[witness],[a,b],'simulator-panel-and-test-witness')
