#!/usr/bin/env python3
"""Exact source ownership, real route reachability, and composer negatives."""
from pathlib import Path
import subprocess, tempfile,sys,hashlib,shutil,re
here=Path(__file__).parent;base,selected=map(Path,sys.argv[1:])
def h(p):return hashlib.sha256(p.read_bytes()).hexdigest()
files={p.name for p in base.glob('*.swift')}
assert len(files)==345 and len(list(selected.glob('*.swift')))==346
assert {p for p in files if h(base/p)!=h(selected/p)}=={'NativeGarageTuningBoardController.swift','NativeGarageTuningEditSession.swift'}
assert {p.name for p in selected.glob('*.swift')}-files=={'GarageTyrePanelReadout.swift'}
assert (base/'GarageTuningControlModel.swift').read_bytes()==(selected/'GarageTuningControlModel.swift').read_bytes()
board=(selected/'NativeGarageTuningBoardController.swift').read_text()
assert board.count('body.addArrangedSubview(block)')==1
assert board.count('paintTyreGrip(.unavailable)')==3
assert 'guard ticket != nil else{return}' in board
# Original source is exact (including actual City ownership, old host and
# original unactivated routes; no new renderer route or install call).
controller=(selected/'CityModeStageController.swift').read_text()
menu=controller.split('private func configureGarageMenu() {',1)[1].split('private func openInitialGarageAfterDisplay',1)[0]
assert re.findall(r'UIAction\(title:"([^"]+)"',menu)==['Body','Finish']
assert not any('NativeGarageZxcRoutes.openers(' in (base/n).read_text() for n in files)
calls=[n for n in files if 'host.openTuning(' in (base/n).read_text()]
assert calls==['NativeGarageZxcRoutes.swift']
print('GARAGE_TYRE_PANEL_OWNER_PASS changed=2 added=1 untouched=343 routeMenu=Body,Finish workshopCurrentProductReachable=false')
for name in ['CityModeStageController.swift','NativeGarageZxcRoutes.swift','ZxcNativeGarageHost.swift','NativeGarageTuningStore.swift','GarageTuningControlModel.swift','NativeDrivingHUDScale.swift']:
 print('PIN',name,h(base/name))
# Negative controls isolated: corrupt one exact original byte or one
# witness append; reject before any output graph/receipt publication.
with tempfile.TemporaryDirectory(prefix='hwy-garage-panel-negative-') as d:
 d=Path(d);b=d/'base';b.mkdir()
 for p in base.glob('*.swift'):(b/p.name).symlink_to(p)
 f=b/'NativeGarageTuningBoardController.swift';f.unlink();f.write_bytes((base/f.name).read_bytes()+b'\n')
 def reject(program,src,label):
  out=d/(label+'-out');receipt=d/(label+'-receipt.json')
  p=subprocess.run([sys.executable,str(program),str(src),str(out),str(receipt)],capture_output=True)
  assert p.returncode!=0 and not out.exists() and not receipt.exists()
  print('GARAGE_TYRE_PANEL_NEGATIVE_PASS',label)
 reject(here/'compose-panel.py',b,'altered-base')
 p=d/'witness';p.mkdir()
 for name in ['compose-panel.py','GarageTyreGripReadout.append.swift.txt','GarageTyrePanelAdmission.append.swift.txt',
              'GarageTyrePanelReadout.swift.txt','TyrePanelController.append.swift.txt']:
  shutil.copyfile(here/name,p/name)
 w=p/'TyrePanelController.append.swift.txt';w.write_bytes(w.read_bytes()+b'\n')
 reject(p/'compose-panel.py',base,'altered-witness')
