"""Compose the original sealed 36-owner physical expansion into the 292-source graph.
Keep the actual existing app, Stage, renderer gates and old binders; do not activate."""
import hashlib,json,subprocess,sys,tempfile
from pathlib import Path
BASE='85283699490f69345fe0cb4db677917a5f3ced795d125c54f1a6fe69961995c3'
OWNER='c2400efa5cdf94075fe21b2c36635b503bda8bf2'
STAGE='ce66fb65bbb59e606f1f7c3fe6943c0c9a34d27ba8379eb9c79160da92cd9c5d'
BINDER='9893e4c2c70513010abc17d3b9c6e86097f987251c9204222edfc724b08b120c'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(v,m):
 if not v:raise ValueError(m)
def pinned(p,h):
 b=p.read_bytes();need(not p.is_symlink() and sha(b)==h,'unreviewed '+str(p));return b
def edit(s,a,b):
 need(s.count(a)==1,'source seam '+a);return s.replace(a,b,1)
def transform(source,owner,out):
 need(not out.exists() and source not in out.parents,'fresh candidate')
 files={p.name:p.read_bytes() for p in source.iterdir() if p.is_file() and not p.is_symlink()}
 need(len(files)==292==len(list(source.iterdir())) and digest(files)==BASE,'exact prior 292 graph')
 need(subprocess.check_output(['git','-C',str(owner),'rev-parse','HEAD'],text=True).strip()==OWNER,'owner pin')
 lane=owner/'native/ios/city-lab/world/helios-product-expansion-x44'
 component=lane/'make-overlays.py'
 pinned(component,'a29968a31e30714c4c88e4ef19084542415e5a052ad39df23ca3e19711ac564a')
 session=pinned(lane/'make-session-overlay.py','38c3ef305d2ac0ae44689bf9ac9fb3ed05026231a82960927f5a7164cd6b0412').decode()
 need(sha(files['CityPracticeStage.swift'])==STAGE and sha(files['CityHeliosProductBindingX43.swift'])==BINDER,'actual joined Stage/binder')
 names=['CityTileArchive.swift','CityGroundedWallResponse.swift','CityVehicleSession.swift','CityGreenStart.swift','CityCheckpoint.swift','CityHeliosAdmission.swift','CityPracticeStage.swift','CityHeliosProductBindingX43.swift']
 with tempfile.TemporaryDirectory(prefix='asterion-owners-') as name:
  d=Path(name)
  for n in names:(d/n).write_bytes(files[n])
  # Original reviewed generator produces identical component bytes. Its
  # sole Stage pin is adjusted to the exact combined prior app graph.
  subprocess.run([sys.executable,str(component),str(d)],check=True)
  prefix=files[names[-1]].split(b'\n#if canImport(Metal)')[0]
  need(sha(prefix)=='d335d0f7aaed0ccfcfb05be02919c17c85f9a3ac9eae397cd67ed15f33191d8d','old physical-only binder prefix')
  (d/names[-1]).write_bytes(prefix)
  session=edit(session,'9400c28b72d7350f72141f8259d26cf64185cba6ee325035bca9c7247501abd0',STAGE)
  script=d/'session.py';script.write_text(session)
  subprocess.run([sys.executable,str(script),str(d)],check=True)
  expected={'CityTileArchive.swift':'ff43b4397efd44b2010e291166099afab65741fbd6d71cdbe004e05e369c7321','CityGroundedWallResponse.swift':'ad6435e71d89902df8aeb566e5ea6a47c17f60a2a8d68ec476f22b249efe13ae','CityVehicleSession.swift':'3bb30978d8a038f746926b3db415c5bf3cfbffa20e3bc5803367b3c3912a6679','CityGreenStart.swift':'0ad679f07844dab909dd855c2bac0757f6ff941a584f5a2e312108b09fd1b86c','CityCheckpoint.swift':'51a3c83e06ef6c160da5269566e13e552454777c9b080f8b017adf95abcada8e','CityHeliosAdmission.swift':'d91101d0fa9cf149418ba0c28b4da5f9de7fe28e14325c6d84121a22b095497e','CityHeliosProductBindingX44.swift':'1237e7a18faca0460c07445abbaa5a34ae5c45add002efe094c667cb97a43107'}
  for n,h in expected.items():pinned(d/n,h)
  # Do not widen the legacy generic Scope constructor. Only a verified
  # archive can grant this exact new 36-owner scope.
  s=files['CityHeliosAdmission.swift'].decode()
  s=edit(s,'            ids = Set(sealedIDs)\n        }','''            ids = Set(sealedIDs)
        }
        init(archive: CityTileArchive) throws {
            if archive.scope == .qualifiedAsterionX44 {
                guard archive.tileIDs == CityTileGrid.qualifiedAsterionX44IDs else {throw CityHeliosAdmissionError.unsupportedScope}
                ids = Set(archive.tileIDs)
            } else {try self.init(sealedIDs: archive.tileIDs)}
        }''')
  # Swift's initialization rule requires delegating on both branches or
  # direct assignment on both. Use an independently verified value.
  s=edit(s,'            } else {try self.init(sealedIDs: archive.tileIDs)}','            } else {ids = try Scope(sealedIDs: archive.tileIDs).ids}')
  s=edit(s,'self.scope = try .init(sealedIDs: archive.tileIDs)','self.scope = try .init(archive: archive)')
  (d/'CityHeliosAdmission.swift').write_text(s)
  # Expanded physical runs are not in the existing X43 render-source
  # envelope. Refuse before creating a pose/camera/visual owner.
  s=(d/'CityPracticeStage.swift').read_text()
  s=edit(s,'guard live(request),recoveryResources?.npcGround != nil,!heliosX43SeenInterval,!heliosX43Offered,','guard live(request),recoveryResources?.npcGround != nil,recoveryResources?.archive.scope != .qualifiedAsterionX44,!heliosX43SeenInterval,!heliosX43Offered,')
  (d/'CityPracticeStage.swift').write_text(s)
  result=dict(files)
  for n in names[:-1]+['CityHeliosProductBindingX44.swift']:result[n]=(d/n).read_bytes()
 need(len(result)==293 and sum(files[n]!=result[n] for n in files)==7,'owner inventory')
 out.mkdir()
 for n,b in result.items():(out/n).write_bytes(b)
 print(f'ASHLEY_ASTERION_PRODUCT_GRAPH_PASS inputs=293 graphSHA={digest(result)} changedOwners=7 activation=false',flush=True)
if __name__=='__main__':transform(*map(lambda p:Path(p).resolve(),sys.argv[1:]))
