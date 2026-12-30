#!/usr/bin/env python3
"""One inactive post-39 candidate: preserve garage yaw and category across panels.
Authenticate the exact qualified source graph; never rewrite the existing app,
Stage, physics, save formats, package recipe or any owner checkout.
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
BASE='c31941ef07fa548357bdf3b272e6b11fad0b9008052d07ed468fc74a32816c9a'
PINS={
 'CityModeStageController.swift':'8e7feccd65a19e45af5e18ddb5288a3e723d3d69cae7effee7f5b3f8bad9defb',
 'CityPracticeStageAdapter.swift':'ef7c21b4632d748e83a334f7ef23d7b06032cbd0f42b0dcef5daf956125e09f4',
 'NativeGarageBodyBoardController.swift':'18f202efb5e7e374c4cee493630d19c8c39a5ded32b8469f15bcd4dc22eb95f4',
 'ZxcNativeGarageHost.swift':'92dde180880ac755ea236fafccac5384740719fe3051fbd9b90764e1359a8451',
}
ADDED='NativeGarageInspectionMemory.swift'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def change(s,old,new):
 if s.count(old)!=1:raise ValueError('owner seam drift: '+old)
 return s.replace(old,new,1)
def controller(s):
 s=change(s,'    private var garageYaw:Double=0,garagePanStart:Double=0','    private var garageYaw:Double=0,garagePanStart:Double=0\n    private let garageInspection=NativeGarageInspectionMemory()')
 s=change(s,'adapter.openPausedGarage(directory:disk)','adapter.openPausedGarage(directory:disk,initialYaw:garageYaw)')
 s=change(s,'host.open(in:self,inspectYaw:', 'host.open(in:self,inspection:garageInspection,inspectYaw:')
 # The old panel reset happened after the real initial preview was queued.
 return change(s,'            garageYaw=0;garagePanel=panel','            garagePanel=panel')
def adapter(s):
 s=change(s,'func openPausedGarage(directory:URL)throws->ZxcNativeGarageHost? {\n        guard canOpenPausedGarage,','func openPausedGarage(directory:URL,initialYaw:Double=0)throws->ZxcNativeGarageHost? {\n        guard initialYaw.isFinite,abs(initialYaw)<=Double.pi,canOpenPausedGarage,')
 # Seed before the original restore schedules its first dirty preview. No
 # second frame, GPU allocation, camera mutation or extra command needed.
 return change(s,'            garageFlight=g\n            // Restore only the durable appearance','            g.yaw=initialYaw\n            garageFlight=g\n            // Restore only the durable appearance')
def board(s):
 s=change(s,'private var inspection = GarageBodyInspection()','private let inspection: NativeGarageInspectionMemory')
 s=change(s,'                     inspectYaw: @escaping (Double) -> Void = { _ in },','                     inspection: NativeGarageInspectionMemory = .init(),\n                     inspectYaw: @escaping (Double) -> Void = { _ in },')
 s=change(s,'shelf: shelf, readEquipped: readEquipped, inspectYaw: inspectYaw,','shelf: shelf, readEquipped: readEquipped, inspection: inspection, inspectYaw: inspectYaw,')
 s=change(s,'                 inspectYaw: @escaping (Double) -> Void, didFinish:','                 inspection: NativeGarageInspectionMemory,\n                 inspectYaw: @escaping (Double) -> Void, didFinish:')
 return change(s,'self.inspectYaw = inspectYaw; self.didFinish','self.inspection = inspection; self.inspectYaw = inspectYaw; self.didFinish')
def host(s):
 s=change(s,'func open(in parent:UIViewController, inspectYaw:', 'func open(in parent:UIViewController, inspection:NativeGarageInspectionMemory = .init(), inspectYaw:')
 return change(s,'            },inspectYaw:inspectYaw,','            },inspection:inspection,inspectYaw:inspectYaw,')
TRANSFORMS={'CityModeStageController.swift':controller,'CityPracticeStageAdapter.swift':adapter,'NativeGarageBodyBoardController.swift':board,'ZxcNativeGarageHost.swift':host}
def transform(files):
 if len(files)!=285 or digest(files)!=BASE or ADDED in files:raise ValueError('exact qualified 285-source graph required')
 result=dict(files)
 for name,fn in TRANSFORMS.items():
  if sha(files[name])!=PINS[name]:raise ValueError('owner drift '+name)
  result[name]=fn(files[name].decode()).encode()
 result[ADDED]=(HERE/ADDED).read_bytes()
 if set(n for n in files if result[n]!=files[n])!=set(PINS):raise ValueError('unexpected changed owner')
 return result
if __name__=='__main__':
 src,out=map(lambda s:Path(s).resolve(),sys.argv[1:]);
 if out.exists() or src in out.parents:raise ValueError('fresh separate output required')
 files={p.name:p.read_bytes() for p in src.iterdir() if p.is_file() and not p.is_symlink()}
 if len(files)!=len(list(src.iterdir())):raise ValueError('nonregular source')
 result=transform(files);out.mkdir()
 for n,b in result.items():(out/n).write_bytes(b)
 print('ASHLEY_GARAGE_ORBIT_GRAPH_PASS inputs=286 changedOwners=4 added=1 graphSHA='+digest(result)+' active=false')
