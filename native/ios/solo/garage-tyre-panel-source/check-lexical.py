#!/usr/bin/env python3
"""Actual Linux Swift parsing; NOT UIKit typecheck or iOS execution."""
from pathlib import Path
import tempfile, hashlib, subprocess, json, os, sys
here=Path(__file__).parent
base,graph=map(Path,sys.argv[1:])
h=lambda x:hashlib.sha256(x).hexdigest()
plan=(here/'BASE-LINK-PLAN.json').read_bytes()
assert h(plan)=='e67401bbcec4af0ccf50896f17b0e8aaaeb98cc112d31d40ec8cac32f6fcf95c'
flags=json.loads(plan)['compileFlags'];a='HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION';b='HIGHWAY_NATIVE_GARAGE_TYRE_PANEL_QUALIFICATION'
compiler=os.environ.get('SWIFTC','swiftc')
with tempfile.TemporaryDirectory(prefix='hwy-garage-panel-parse-') as name:
 path=Path(name)
 helper=graph/'GarageTyrePanelReadout.swift';helperForced=path/helper.name
 helperForced.write_text(helper.read_text().replace('#if canImport(UIKit) &&','#if',1))
 assert h(helperForced.read_bytes())!=h(helper.read_bytes())
 test=path/'TyrePanelUIKitChecks.swift'
 test.write_text((here/'TyrePanelUIKitChecks.swift.txt').read_text().replace('#if canImport(UIKit) &&','#if',1))
 def parse(paths,ff,label):
  subprocess.run([compiler,'-frontend','-parse','-swift-version','5',*[x for v in flags+ff for x in ['-D',v]],*[str(p) for p in paths]],check=True)
  print('GARAGE_TYRE_PANEL_LEXICAL_PASS',label,len(paths),flush=True)
 originals=sorted(base.glob('*.swift'));selected=sorted(graph.glob('*.swift'))
 assert len(originals)==345 and len(selected)==346
 parse(originals,[],'base345')
 parse(selected,[],'both-flags-off')
 parse(selected,[a],'readout-only')
 parse(selected,[b],'panel-only-no-readout')
 parse(selected,[a,b],'panel-and-readout')
 parse([p for p in selected if p!=helper]+[helperForced,test],[a,b],'force-UIKit-branch-and-test-syntax-only')
