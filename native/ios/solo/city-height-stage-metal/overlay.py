"""Join the exact Build50 first-frame repair and qualified seek transport.
Only the test graph instruments actual Stage admission. No shipping change.
"""
from pathlib import Path
import hashlib,importlib.util,json,subprocess,sys,tempfile
HERE=Path(__file__).resolve().parent
BASE='0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed'
HOTFIX='15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de'
SEEK='c577506f0825efd72daa8c9be49fa9a759853ad8a8c91593d1ac506e7c441fda'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def load(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('Stage seam drift: '+a[:120])
 return s.replace(a,b,1)
def transform(files):
 assert len(files)==314 and digest(files)==BASE
 hot=load('entry_overlay',HERE.parent/'city-first-frame-recovery/overlay.py').transform(files)
 seek=load('seek_overlay',HERE.parent/'city-height-transport/overlay.py').transform(files)
 assert len(hot)==314 and digest(hot)==HOTFIX and len(seek)==316 and digest(seek)==SEEK
 out=dict(files)
 both=[]
 for n in sorted(set(hot)|set(seek)):
  old=files.get(n);a=hot.get(n);b=seek.get(n)
  if a==old:out[n]=b
  elif b==old or a==b:out[n]=a
  else:
   assert old is not None and a is not None and b is not None
   both.append(n)
   with tempfile.TemporaryDirectory() as td:
    td=Path(td)
    for key,v in [('base',old),('hot',a),('seek',b)]: (td/key).write_bytes(v)
    p=subprocess.run(['git','merge-file','-p',str(td/'hot'),str(td/'base'),str(td/'seek')],capture_output=True,check=True)
    out[n]=p.stdout
 assert both==['CityPracticeStage.swift'] and len(out)==316 and all(out[n] is not None for n in out)
 # Read-only test observation is compiled only in this offscreen probe.
 n='CityPracticeStage.swift';s=out[n].decode()
 s=edit(s,'    private let recoveryResources:RecoveryResources?', '''    private let recoveryResources:RecoveryResources?
    #if HIGHWAY_CITY_SEEK_STAGE_TEST
    private var seekAdmissionChanges=0
    private var seekAdmissionNS:UInt64=0
    fileprivate func seekStageObservation()->CitySeekStageObservation? {
        guard let physical=recoveryResources else{return nil}
        return .init(owner:ObjectIdentifier(session),archiveBytes:physical.archive.archiveHeightBytes,
                     reads:physical.archive.seekReads,readNS:physical.archive.seekReadNS,
                     changes:seekAdmissionChanges,admissionNS:seekAdmissionNS)
    }
    #endif''')
 s=edit(s,'                    _=try admission.admit(request:request,liveRun:run,lease:session.lease)', '''                    #if HIGHWAY_CITY_SEEK_STAGE_TEST
                    let oldIDs=session.tileIDs
                    let admittedStart=DispatchTime.now().uptimeNanoseconds
                    #endif
                    _=try admission.admit(request:request,liveRun:run,lease:session.lease)
                    #if HIGHWAY_CITY_SEEK_STAGE_TEST
                    let admittedNS=DispatchTime.now().uptimeNanoseconds-admittedStart
                    if oldIDs != session.tileIDs{seekAdmissionChanges+=1;seekAdmissionNS+=admittedNS}
                    #endif''')
 s+='''
#if HIGHWAY_CITY_SEEK_STAGE_TEST
struct CitySeekStageObservation {
    let owner:ObjectIdentifier
    let archiveBytes,reads:Int
    let readNS:UInt64
    let changes:Int
    let admissionNS:UInt64
}
extension CityHeliosProductSession {
    func seekStageObservation()->CitySeekStageObservation? {stage.seekStageObservation()}
}
#endif
'''
 out[n]=s.encode();return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_SEEK_STAGE_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' noIPA=true')
