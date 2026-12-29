"""Reject incorrect X43 graph before any actual Apple compiler invocation."""
from pathlib import Path
import importlib.util,json,shutil,sys,tempfile
sys.dont_write_bytecode=True
q=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('join',q/'join-render-graph.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
old,base=m.original();source=Path(sys.argv[1]).resolve();receipt=m.load(source/'RenderGraph.v1.json')
m.verify(source,receipt,old,base)
with tempfile.TemporaryDirectory(prefix='x43-graph-negative-') as name:
    temp=Path(name)/'graph';shutil.copytree(source,temp)
    def reject(label,test):
        try:test()
        except ValueError: print('X43_GRAPH_NEGATIVE_PASS',label)
        else: raise SystemExit('unexpected graph admission '+label)
    candidate=temp/'candidate'
    for owner in ('CityPracticeStage.swift','CityHeliosControlledSourceView.swift','CityHeliosProductBindingX42.swift','CityHeliosRenderResourcesX43.swift'):
        p=candidate/owner;oldBytes=p.read_bytes();p.write_bytes(oldBytes+b'\n')
        reject('changed '+owner,lambda:m.verify(temp,receipt,old,base));p.write_bytes(oldBytes)
    extra=candidate/'SecondStage.swift';extra.write_bytes((candidate/'CityPracticeStage.swift').read_bytes())
    reject('second Stage',lambda:m.verify(temp,receipt,old,base));extra.unlink()
    changed=json.loads(json.dumps(receipt));changed['diagnostic_flags'].append('HIGHWAY_CITY_STAGE_HOST_ONLY')
    reject('host-only activation flag',lambda:m.verify(temp,changed,old,base))
