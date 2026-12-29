"""Reject naive Stage replacement and resource/source/flag drift."""
from pathlib import Path
import importlib.util,json,shutil,sys,tempfile
sys.dont_write_bytecode=True
q=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('join',q/'join-graph.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
p,r,before,base,full=m.originals()
joined,physical,render=map(Path,sys.argv[1:]);receipt=m.load(joined/'JoinedGraph.v1.json')
m.verify(joined,receipt,p,r,base)
with tempfile.TemporaryDirectory(prefix='x44-joined-negative-') as name:
    temp=Path(name)/'graph';shutil.copytree(joined,temp)
    def reject(label,test):
        try:test()
        except ValueError:print('X44_GRAPH_NEGATIVE_PASS',label)
        else:raise SystemExit('unexpected graph admission '+label)
    candidate=temp/'candidate';stage=candidate/'CityPracticeStage.swift';old=stage.read_bytes()
    for label,source in [('physical-only Stage',physical),('render-only Stage',render)]:
        stage.write_bytes((source/'candidate/CityPracticeStage.swift').read_bytes())
        reject(label,lambda:m.verify(temp,receipt,p,r,base))
    stage.write_bytes(old)
    for name in ('CityHeliosProductBindingX43.swift','CityVehicleSession.swift','CityHeliosVisualResourcesX43.swift'):
        owner=candidate/name;old=owner.read_bytes();owner.write_bytes(old+b'\n')
        reject('changed '+name,lambda:m.verify(temp,receipt,p,r,base));owner.write_bytes(old)
    duplicate=candidate/'SecondStage.swift';duplicate.write_bytes(stage.read_bytes())
    reject('second Stage',lambda:m.verify(temp,receipt,p,r,base));duplicate.unlink()
    changed=json.loads(json.dumps(receipt));changed['diagnostic_flags'].append('HIGHWAY_CITY_STAGE_HOST_ONLY')
    reject('host-only activation flag',lambda:m.verify(temp,changed,p,r,base))
