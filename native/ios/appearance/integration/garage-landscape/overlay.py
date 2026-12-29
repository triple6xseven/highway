#!/usr/bin/env python3
"""Actual crop on the prior authenticated frame-adapter candidate."""
import hashlib,sys,shutil
from pathlib import Path
HERE=Path(__file__).resolve().parent
def sha(x):return hashlib.sha256(x).hexdigest()
def change(s,a,b):
 if s.count(a)!=1:raise ValueError("adapter drift "+a)
 return s.replace(a,b,1)
def adapter(s):
 s=change(s,'        let extent:CityPracticeDrawableExtent\n        let host:ZxcNativeGarageHost','''        var extent:CityPracticeDrawableExtent
        var previewLayout:NativeGarageLandscapePreview?
        weak var panel:UIView?
        let host:ZxcNativeGarageHost''')
 s=change(s,'let root,let extent=surface.measuredExtent(in:root),','let root,let extent=measuredGarageOrDrivingExtent(in:root),')
 s=change(s,'g.deadline?.cancel();g.pump.retire();g.host.sealClosed();garageFlight=nil',
          'g.deadline?.cancel();g.pump.retire();g.host.sealClosed();restoreFullDrivingViewport(g);garageFlight=nil')
 return s+'\n'+(HERE/'AdapterViewportExtension.swiftpart').read_text()
def main():
 source,out=map(lambda x:Path(x).resolve(),sys.argv[1:])
 if out.exists() or source in out.parents:raise ValueError("separate output required")
 if len(list(source.iterdir()))!=193:raise ValueError("expected exact 193-source frame adapter")
 p=source/'CityPracticeStageAdapter.swift'
 if p.is_symlink() or sha(p.read_bytes())!='060ab84ced71c74b10495845e4c1ef940eb5adba6dd440233e682539f4c6d50b':raise ValueError("adapter input drift")
 p=source/'CityPracticeSurface.swift'
 if p.is_symlink() or sha(p.read_bytes())!='2bf09a7f90342b3091683ef324d2bb62a58a680d340a1ad99561d4e9ef9f591f':raise ValueError("surface input drift")
 out.mkdir()
 for p in source.iterdir():
  if p.is_symlink() or not p.is_file():raise ValueError("unexpected source "+p.name)
  if p.name=='CityPracticeStageAdapter.swift':(out/p.name).write_text(adapter(p.read_text()))
  else:shutil.copyfile(p,out/p.name)
 shutil.copyfile(HERE/'NativeGarageLandscapePreview.swift',out/'NativeGarageLandscapePreview.swift')
 print("ASHLEY_GARAGE_LANDSCAPE_GRAPH_PASS 194 sources changedOwners=1 added=1 noLiveUI=true")
if __name__=='__main__':main()
