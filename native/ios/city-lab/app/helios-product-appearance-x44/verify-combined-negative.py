import copy,importlib.util,shutil,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('combine',HERE/'join-with-material.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
assert len(sys.argv)==2
source=Path(sys.argv[1]).resolve();r=m.a.load(source/'CombinedGraph.v1.json');m.verify(source,r)
def rejected(label,alter):
    with tempfile.TemporaryDirectory(prefix='x44-combined-negative-') as name:
        target=Path(name)/'graph';shutil.copytree(source,target)
        rec=copy.deepcopy(r);alter(target,rec)
        try:m.verify(target,rec)
        except (ValueError,OSError) as exc:print('X44_COMBINED_REJECT',label,str(exc));return
        raise AssertionError('unexpected acceptance '+label)
def mutate(path):path.write_bytes(path.read_bytes()+b'\n')
rejected('replace joined typed Stage',lambda t,r:mutate(t/'candidate/CityPracticeStage.swift'))
rejected('drop typed material owner',lambda t,r:(t/'candidate/CityHeliosProductMaterialX44.swift').unlink())
rejected('drop Ashley receipt',lambda t,r:(t/'candidate/ZxcX34GarageReceiptBridge.swift').unlink())
rejected('replace typed material identity',lambda t,r:r.update(materialSHA='0'*64))
rejected('replace appearance identity',lambda t,r:r.update(appearanceSHA='0'*64))
print('X44_COMBINED_NEGATIVES_PASS 5')
