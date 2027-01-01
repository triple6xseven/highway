#!/usr/bin/env python3
"""Private Workshop tyre panel projection: original345 -> readout345 -> UI346.
Every original transaction/control/renderer source remains unchanged except
two isolated opt-in owners; no route or app activation.
"""
from pathlib import Path
import hashlib,json,sys
H=lambda b:hashlib.sha256(b).hexdigest()
C=lambda v:(json.dumps(v,sort_keys=True,separators=(',',':'))+'\n').encode()
def graph(f):return H(C({k:H(v) for k,v in f.items()}))
BASE='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
READOUT='0d4860c2a97666d8f7afa35fb16a678384ec488d00774156fe887ee80387cec0'
FLAG='HIGHWAY_NATIVE_GARAGE_TYRE_READOUT_QUALIFICATION && HIGHWAY_NATIVE_GARAGE_TYRE_PANEL_QUALIFICATION'
PINS={
 'GarageTyreGripReadout.append.swift.txt':'375a00b4ba6ff55921d5307b1b2c89eb7b106bd5620589f1244444a93441fbaf',
 'GarageTyrePanelAdmission.append.swift.txt':'735b546a91afad381f01ccffa07847a2a67e39cf6f1a5c4f9a60761d5f0ba1f8',
 'GarageTyrePanelReadout.swift.txt':'9da290cf5f10890a2599b8d089483f9b889b0810c5824e8108d686cf701839ca',
 'TyrePanelController.append.swift.txt':'b2a257bc757bac205fb2ffb9781f90a7af79b1a78dbfe4ae3bc965d8387798d6'
}
ROWS=[
('    private weak var saveButton: UIButton?\n','''    private var tyreGripScale=NativeDrivingHUDScale.factory
    private var tyreGripViews:(block:UIStackView,title:UILabel,traction:UILabel,cornering:UILabel,note:UILabel)?
'''),
('        body.addArrangedSubview(label("Estimated setup values only, not a measured or installed configuration.", .caption1))\n','''        installTyreGripReadout()
'''),
('        summary.text = GarageTuningReadout.summary(calculated,stock:stock)\n','''        repaintTyreGrip(using:ticket)
'''),
('        ticket = nil; invalidateContacts()\n','''        paintTyreGrip(.unavailable)
'''),
]
def overlay(body):
 before=body.decode();s=before
 for a,f in ROWS:
  assert s.splitlines(keepends=True).count(a)==1,a
  indent=a[:len(a)-len(a.lstrip())]
  s=s.replace('\n'+a,'\n'+a+indent+'#if '+FLAG+'\n'+f+indent+'#endif\n',1)
 lines=[];hidden=False;blocks=0
 for line in s.splitlines(keepends=True):
  if line.strip()=='#if '+FLAG:
   assert not hidden;hidden=True;blocks+=1
  elif hidden and line.strip()=='#endif':hidden=False
  elif not hidden:lines.append(line)
 assert blocks==4 and not hidden and ''.join(lines)==before
 return s.encode()
def main():
 base,out,receipt=map(Path,sys.argv[1:]);assert not out.exists() and not receipt.exists()
 assert base.resolve()!=out.resolve() and base.resolve() not in out.resolve().parents
 files={p.name:p.read_bytes() for p in base.iterdir()}
 assert len(files)==345 and graph(files)==BASE and all(n.endswith('.swift') for n in files)
 here=Path(__file__).parent
 witness={k:(here/k).read_bytes() for k in PINS}
 assert {k:H(b) for k,b in witness.items()}==PINS
 s='NativeGarageTuningEditSession.swift';ui='NativeGarageTuningBoardController.swift';helper='GarageTyrePanelReadout.swift'
 assert H(files[s])=='ff833a2bee707b2946bc5e119b3a7cab94b4d612ad345d8f8222f6b7d9c04316'
 assert H(files[ui])=='fd0af21e73aa8b3fa73fdf8b13741221352ccb3f445492e1e955b6ea64a80cc8'
 assert helper not in files
 baseline=dict(files);a=witness['GarageTyreGripReadout.append.swift.txt']
 files[s]+=a
 assert graph(files)==READOUT and H(files[s])=='f9d6f8a1ba6ef93a58f4fbbb2ee04279fae42a80e581794da594321983689c50'
 readout=dict(files)
 q=witness['GarageTyrePanelAdmission.append.swift.txt'];files[s]+=q
 u=witness['TyrePanelController.append.swift.txt'];files[ui]=overlay(files[ui])+u
 files[helper]=witness['GarageTyrePanelReadout.swift.txt']
 assert len(files)==346 and [k for k in baseline if baseline[k]!=files[k]]==[k for k in baseline if k in (s,ui)]
 # Reconstruct prior readout graph from exact appended pieces and exact
 # insertion-only controller before/after projection.
 restored=dict(files);restored.pop(helper);restored[s]=restored[s].removesuffix(q)
 body=restored[ui].removesuffix(u).decode();lines=[];hidden=False
 for line in body.splitlines(keepends=True):
  if line.strip()=='#if '+FLAG:
   assert not hidden;hidden=True
  elif hidden and line.strip()=='#endif':hidden=False
  elif not hidden:lines.append(line)
 assert not hidden;restored[ui]=''.join(lines).encode()
 assert restored==readout and graph(restored)==READOUT
 restored[s]=restored[s].removesuffix(a)
 assert restored==baseline and graph(restored)==BASE
 assert H(files['GarageTuningControlModel.swift'])=='a567beb976eb77585e435b0311b5f023232664c59c0a9577ec9c51cf93043c86'
 out.mkdir();[(out/k).write_bytes(v) for k,v in files.items()]
 result={'base':BASE,'priorReadout':READOUT,'privateGraph':graph(files),'sources':346,'unchangedOriginalSources':343,
         'changedExistingOwners':{k:{'before':H(baseline[k]),'after':H(files[k])} for k in [s,ui]},
         'addedPanelHelper':{'name':helper,'sha256':H(files[helper])},'uiFlagOffRestoredGraph':READOUT,'bothFlagsOffRestoredGraph':BASE,
         'pureGarageTuningReadoutExistingOwnerUnchanged':True,'actualRouteActivated':False,'actualUIActivated':False,'physicsChanged':False,'actualSDKVerified':False,'actualDeviceVerified':False}
 receipt.write_bytes(C(result));print('GARAGE_DRY_TYRE_PANEL_SOURCE_GRAPH_PASS '+C(result).decode().strip())
if __name__=='__main__':main()
