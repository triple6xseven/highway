from pathlib import Path
import hashlib,json,sys
repo,owner,graph,plan,exe=map(Path,sys.argv[1:])
h=lambda b:hashlib.sha256(b).hexdigest()
old=repo/'native/ios/nextgen-live/verify-sdk.py';r=plan/'APPLE-COMPILER-RECIPE.swift-python.txt'
assert h(old.read_bytes())=='cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328'
assert h(r.read_bytes())=='61f7856e06aaeb367e95de9e02e0e846efce945cc9a2fbf85770005d0110ada0'
g={p.name:h(p.read_bytes())for p in graph.iterdir()};assert len(g)==345 and h((json.dumps(g,sort_keys=True,separators=(',',':'))+'\n').encode())=='edb9f1d89f61c62b90c3c83f4bb7693ec429cd10995aa89b4426bedfffb0fb34'
assert not exe.exists()
sys.argv=[str(old),str(owner),str(graph),str(exe)]
exec(compile(r.read_text(),str(old),'exec'),{'__file__':str(old),'__name__':'__main__'})
