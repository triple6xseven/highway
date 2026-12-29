#!/usr/bin/env python3
"""Exercise refusals in the actual wave checking functions, no synthetic green SDK."""
import argparse, importlib.util, json, os, shutil, tempfile
from pathlib import Path
import sys
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
s=importlib.util.spec_from_file_location('ashley_wave',HERE/'verify-wave.py')
v=importlib.util.module_from_spec(s);s.loader.exec_module(v)

def main(x,combined):
    expected=0
    def must_refuse(label, fn):
        nonlocal expected
        try:fn()
        except ValueError:expected+=1;return
        raise RuntimeError("mutation accepted: "+label)
    receipt=v.load(combined/'CombinedGraph.v1.json')
    graph=v.graph_files(combined/'candidate',receipt['candidate'])
    with tempfile.TemporaryDirectory(prefix='ashley-wave-negative-') as name:
        work=Path(name);root=work/'repo';root.mkdir()
        def source(p,body='struct IsolatedThing {}'):
            f=root/p; f.parent.mkdir(parents=True,exist_ok=True); f.write_text(body);return p
        one=source(v.ROOT+'catalog/Catalog.swift')
        host=source(v.HOST)
        assert v.source_plan(root,[one,host],graph)==sorted([one,host])
        replacements=[source(p) for p in v.REPLACEMENTS if p != v.HOST]
        assert v.source_plan(root,replacements,graph)==sorted(replacements)
        must_refuse('replacement in wrong directory',lambda:v.source_plan(root,[source(v.ROOT+'catalog/NativeGarageTuningEditSession.swift')],graph))
        must_refuse('absolute',lambda:v.source_plan(root,['/'+one],graph))
        must_refuse('traversal',lambda:v.source_plan(root,[v.ROOT+'catalog/../integration/ZxcNativeGarageHost.swift'],graph))
        must_refuse('source outside scope',lambda:v.source_plan(root,['native/ios/city-lab/Other.swift'],graph))
        must_refuse('test entry',lambda:v.source_plan(root,[source(v.ROOT+'nitro/tests/Looks.swift')],graph))
        must_refuse('other existing owner',lambda:v.source_plan(root,[source(v.ROOT+'vinyl/CityPracticeStage.swift')],graph))
        must_refuse('input repeated',lambda:v.source_plan(root,[one,one],graph))
        must_refuse('twin name',lambda:v.source_plan(root,[one,source(v.ROOT+'vinyl/Catalog.swift')],graph))
        must_refuse('other app',lambda:v.source_plan(root,[source(v.ROOT+'nitro/Evil.swift','@main struct OtherApp {}')],graph))
        ln=root/(v.ROOT+'catalog/Linked.swift');ln.symlink_to(root/one)
        must_refuse('symlink file',lambda:v.source_plan(root,[str(ln.relative_to(root))],graph))
        ld=root/(v.ROOT+'catalog/other');ld.symlink_to((root/one).parent,target_is_directory=True)
        must_refuse('symlink parent',lambda:v.source_plan(root,[v.ROOT+'catalog/other/Catalog.swift'],graph))
        graphsum=work/'combined';shutil.copytree(combined,graphsum)
        rows=receipt['candidate']; p=graphsum/'candidate'/rows[0]['name'];p.write_bytes(p.read_bytes()+b'\n')
        must_refuse('owner bytes',lambda:v.graph_files(graphsum/'candidate',rows))
        extra=graphsum/'baseline'/'Extra.swift';extra.write_text('struct Unreviewed {}')
        base=v.load(x/'native/ios/city-lab/app/x41-product-graph/ExpectedGraph.v1.json')
        must_refuse('baseline inventory',lambda:v.graph_files(graphsum/'baseline',base['baseline']['files']))
        receipt['default_flags']=receipt['default_flags']+['ALLOW_GARAGE']
        (graphsum/'CombinedGraph.v1.json').write_text(json.dumps(receipt))
        must_refuse('activation flag',lambda:v.qualify(x,graphsum,root,[],False))
    print("ASHLEY_X44_WAVE_NEGATIVE_PASS refusals="+str(expected))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('x44',type=Path);p.add_argument('combined',type=Path)
    a=p.parse_args();main(a.x44.resolve(),a.combined.resolve())
