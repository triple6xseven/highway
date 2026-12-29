#!/usr/bin/env python3
import argparse, importlib.util, tempfile,sys
from pathlib import Path
sys.dont_write_bytecode=True
s=importlib.util.spec_from_file_location('solo_compile',Path(__file__).with_name('compile-solo-graph.py'));m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
p=argparse.ArgumentParser();p.add_argument('x44',type=Path);p.add_argument('combined',type=Path);p.add_argument('manifest',type=Path);p.add_argument('--ashley',type=Path,default=m.ROOT);a=p.parse_args()
paths=m.base.load(a.manifest);src,expected,flags,diag=m.prepare(a.x44.resolve(),a.combined.resolve(),a.ashley.resolve(),paths)
old={k:v for k,v in src.items() if not str(v).startswith(str(a.ashley.resolve()/'native/ios/solo'))}
assert len(old)==222
count=0
def reject(fn):
 global count
 try:fn()
 except ValueError:count+=1;return
 raise RuntimeError('invalid Solo graph admitted')
with tempfile.TemporaryDirectory() as d:
 root=Path(d)
 def f(rel,text='struct SoloFixture {}'):
  path=root/rel;path.parent.mkdir(parents=True,exist_ok=True);path.write_text(text);return rel
 ok=f('native/ios/solo/settings/Fresh.swift');assert m.check_solo(root,[ok],old)==[ok]
 reject(lambda:m.check_solo(root,[ok,ok],old))
 reject(lambda:m.check_solo(root,[f('native/ios/solo/settings/tests/NotProduction.swift')],old))
 reject(lambda:m.check_solo(root,[f('native/ios/city-lab/Other.swift')],old))
 reject(lambda:m.check_solo(root,[f('native/ios/solo/settings/NativeGarageTuningEditSession.swift')],old))
 reject(lambda:m.check_solo(root,[f('native/ios/solo/launch/OtherApp.swift','@main struct OtherApp {}')],old))
 reject(lambda:m.check_solo(root,[ok,f('native/ios/solo/records/Fresh.swift')],old))
 reject(lambda:m.check_solo(root,[f('native/ios/solo/integration/Other.swift')],old))
 link=root/'native/ios/solo/settings/Linked.swift';link.symlink_to(root/ok)
 reject(lambda:m.check_solo(root,[str(link.relative_to(root))],old))
 reject(lambda:m.check_solo(root,['native/ios/solo/settings/../launch/Other.swift'],old))
 reject(lambda:m.check_solo(root,['/'+ok],old))
 reject(lambda:m.check_solo(root,[],old))
 reject(lambda:m.check_solo(root,[f('native/ios/solo/settings/Another.swift','@UIApplicationMain class App {}')],old))
print('ASHLEY_SOLO_SOURCE_NEGATIVE_PASS',count,'explicitOldOwners',len(old))
