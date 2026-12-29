"""Refuse modified exact prospective source receipts before any compiler."""
from pathlib import Path
import copy,runpy,shutil,sys,tempfile
Q=Path(__file__).resolve().parent
f=runpy.run_path(str(Q/'join-physical-graph.py'))
old,base=f['prior']();source=Path(sys.argv[1])
receipt=f['load'](source/'PhysicalGraph.v1.json')
f['verify'](source,receipt,old,base)
def mutate(name,path,operation):
    with tempfile.TemporaryDirectory(prefix='x43-graph-negative-') as name_root:
        out=Path(name_root)/'graph';shutil.copytree(source,out)
        operation(out/path)
        try:f['verify'](out,receipt,old,base)
        except ValueError as e:print('X43_GRAPH_REFUSAL',name,str(e))
        else:raise SystemExit('mutant admitted: '+name)
def flip(p):
    raw=bytearray(p.read_bytes());raw[0]^=1;p.write_bytes(raw)
mutate('changed physical archive owner','candidate/CityTileArchive.swift',flip)
mutate('changed old X42 binder','candidate/CityHeliosProductBindingX42.swift',flip)
mutate('missing new binder','candidate/CityHeliosProductBindingX43.swift',lambda p:p.unlink())
mutate('extra second owner','candidate/Other.swift',lambda p:p.write_text('// unapproved duplicate'))
mutate('changed released baseline','baseline/'+base['files'][0]['name'],flip)
bad=copy.deepcopy(receipt);bad['diagnostic_flags'].append('HIGHWAY_UNAPPROVED_ACTIVATION')
try:f['verify'](source,bad,old,base)
except ValueError as e:print('X43_GRAPH_REFUSAL changed flags',str(e))
else:raise SystemExit('mutant flags admitted')
