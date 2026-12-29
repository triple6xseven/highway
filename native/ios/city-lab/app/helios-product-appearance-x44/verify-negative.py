"""Refuse modified exact source graph before any compiler or product effect."""
import copy, importlib.util, shutil, sys, tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('appearance_graph',HERE/'join-appearance.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
assert len(sys.argv)==2
source=Path(sys.argv[1]).resolve();r=m.load(source/'AppearanceGraph.v1.json');m.verify(source,r)
def rejected(label,alter):
    with tempfile.TemporaryDirectory(prefix='x44-appearance-negative-') as name:
        target=Path(name)/'graph';shutil.copytree(source,target)
        rec=copy.deepcopy(r);alter(target,rec)
        try:m.verify(target,rec)
        except (ValueError,OSError) as exc:print('X44_APPEARANCE_REJECT',label,str(exc));return
        raise AssertionError('unexpected acceptance '+label)
def mutate(path):
    path.write_bytes(path.read_bytes()+b'\n')
rejected('modified existing Stage',lambda t,r:mutate(t/'candidate/CityPracticeStage.swift'))
rejected('modified Ashley material seam',lambda t,r:mutate(t/'candidate/CityAdvancedClearMaterial.swift'))
rejected('missing appearance receipt bridge',lambda t,r:(t/'candidate/ZxcX34GarageReceiptBridge.swift').unlink())
rejected('competing entry',lambda t,r:(t/'candidate/AnotherApp.swift').write_text('@main struct AnotherApp{}'))
rejected('changed original release graph',lambda t,r:mutate(t/'baseline/CityPracticeStage.swift'))
rejected('changed prior graph identity',lambda t,r:r.update(priorSHA='0'*64))
rejected('changed diagnostic flags',lambda t,r:r['diagnostic_flags'].append('HIGHWAY_UNREVIEWED'))
print('X44_APPEARANCE_NEGATIVES_PASS 7')
