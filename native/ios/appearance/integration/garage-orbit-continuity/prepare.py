#!/usr/bin/env python3
import importlib.util,sys,tempfile
from pathlib import Path
sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
build=HERE.parents[2]/'solo/product-package/build.py'
spec=importlib.util.spec_from_file_location('build39',build);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
x,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);m.recipe.need(not out.exists() and x not in out.parents and HERE.parents[4] not in out.parents,'fresh isolated graph output')
with tempfile.TemporaryDirectory(prefix='hwy-garage-orbit-base-') as name:
 files,manifest,*_=m.assembly.prepare(x,Path(name));graph=m.integrated.validate(m.hud.transform(m.settings.transform(m.menu.transform(files))),m.recipe.SOURCE_SHA)
 out.mkdir()
 for n,b in graph.items():(out/n).write_bytes(b)
 print('ASHLEY_GARAGE_ORBIT_BASE_PASS inputs='+str(len(graph))+' graphSHA='+m.integrated.digest(graph),flush=True)
