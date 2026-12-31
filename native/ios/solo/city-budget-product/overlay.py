"""One exact Build51 product graph: Build50 + qualified seek + diagnostics.
No two-frame runtime, no reduced rendering quality or new edition.
"""
from pathlib import Path
import hashlib,importlib.util,json,subprocess,sys,tempfile
HERE=Path(__file__).resolve().parent
BASE='0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed'
HOT='15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de'
SEEK='c577506f0825efd72daa8c9be49fa9a759853ad8a8c91593d1ac506e7c441fda'
DIAG='efba675076d0a7c1049c1d30ff9620e8afbf9a9af795fff1aa30586397fd0f31'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def load(n,p):
 spec=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('Build51 seam drift: '+a[:120])
 return s.replace(a,b,1)
def transform(files):
 assert len(files)==314 and digest(files)==BASE
 hot=load('entry_overlay',HERE.parent/'city-first-frame-recovery/overlay.py').transform(files)
 seek=load('seek_overlay',HERE.parent/'city-height-transport/overlay.py').transform(files)
 diag=load('budget_overlay',HERE.parent/'city-expanded-frame-window/overlay.py').transform(hot)
 assert len(hot)==314 and digest(hot)==HOT and len(seek)==316 and digest(seek)==SEEK and len(diag)==314 and digest(diag)==DIAG
 out=dict(files);both=[]
 for n in sorted(set(diag)|set(seek)):
  old=files.get(n);a=diag.get(n);b=seek.get(n)
  if a==old:out[n]=b
  elif b==old or a==b:out[n]=a
  else:
   assert old is not None and a is not None and b is not None
   both.append(n)
   with tempfile.TemporaryDirectory() as td:
    td=Path(td)
    for k,v in [('base',old),('hot',a),('seek',b)]: (td/k).write_bytes(v)
    out[n]=subprocess.run(['git','merge-file','-p',str(td/'hot'),str(td/'base'),str(td/'seek')],capture_output=True,check=True).stdout
 assert both==['CityPracticeStage.swift'] and len(out)==316 and all(out[n] is not None for n in out)
 def patch(n,*ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityHeliosProductBindingX44.swift',
 ('    static func load(root:URL,domain:CityExpandedWorldDomain = .base36)throws->CityHeliosProductAssets {','''    static let heightDirectoryName="CityFullHeightStoreV1"
    /// The product must name the exact bundled directory; legacy source
    /// probes and 36-owner domain retain their existing resource contract.
    static func load(root:URL,domain:CityExpandedWorldDomain = .base36,heightRoot:URL?=nil)throws->CityHeliosProductAssets {
        if let heightRoot {
            guard domain == .extended38,heightRoot.isFileURL,
                  heightRoot.lastPathComponent==heightDirectoryName,
                  heightRoot.deletingLastPathComponent().standardizedFileURL==root.deletingLastPathComponent().standardizedFileURL else{throw Failure.invalidRoot}
            let info=try heightRoot.resourceValues(forKeys:[.isDirectoryKey,.isSymbolicLinkKey])
            guard info.isDirectory==true,info.isSymbolicLink==false,
                  Set(try FileManager.default.contentsOfDirectory(atPath:heightRoot.path))==Set(["height.bin","height.json"])else{throw Failure.invalidRoot}
            for (name,size) in [("height.bin",CityFullHeightStore.fileBytes),("height.json",28271)] {
                let info=try heightRoot.appendingPathComponent(name,isDirectory:false).resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
                guard info.isRegularFile==true,info.isSymbolicLink==false,info.fileSize==size else{throw Failure.invalidLeaf(name)}
            }
        }'''),
 ('return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:domain.scope)','return .init(terrain:payloads[0],registry:payloads[1],npcGround:npc,scope:domain.scope,heightRoot:heightRoot)'))
 patch('CityAsterionProductController.swift',
 ('        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),domain:selected)','''        let p=try CityHeliosPhysicalResourcesX44.load(root:root.appendingPathComponent(CityHeliosPhysicalResourcesX44.directoryName,isDirectory:true),domain:selected,
            heightRoot:selected == .extended38 ? root.appendingPathComponent(CityHeliosPhysicalResourcesX44.heightDirectoryName,isDirectory:true):nil)'''))
 # The first-frame receipt and live slot remain exactly Build50. No test
 # instrumentation copied from the seam probe.
 assert out['CityAsterionPresentationProof.swift']==hot['CityAsterionPresentationProof.swift']
 assert b'HIGHWAY_CITY_SEEK_STAGE_TEST' not in out['CityPracticeStage.swift']
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_BUDGET_PRODUCT_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' singleFlight=true')
