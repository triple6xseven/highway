"""Reproduce the exact release session owner for a smaller host test.

Read only the literal replace-once edits to this owner in the pinned release
overlay. Do not execute its Python. Require both the release input and the
resulting file's independently recorded digest.
"""
from pathlib import Path
import ast,hashlib,sys
def sha(x):return hashlib.sha256(x).hexdigest()
raw,src,out=map(Path,sys.argv[1:])
assert not out.exists() and sha(raw.read_bytes())=='3642bc2ea782ba54d5e4965d4cdfc4474b6c84a36f9a76fe55ce4b3517d4c37b'
assert sha(src.read_bytes())=='57d9990f891b91168ee8d51e8d862d395bf520321629f37656a0c4284091c831'
s=src.read_text();active=False;count=0
for statement in ast.parse(raw.read_text()).body:
    if not isinstance(statement,ast.Assign) or len(statement.targets)!=1 or not isinstance(statement.targets[0],ast.Name):continue
    target=statement.targets[0].id
    if target=='p':
        active=ast.literal_eval(statement.value)=='TidalSportSession.swift'
    if active and target=='s' and isinstance(statement.value,ast.Call):
        f=statement.value
        if not isinstance(f.func,ast.Name) or f.func.id!='one':continue
        assert len(f.args)==3 and isinstance(f.args[0],ast.Name) and f.args[0].id=='s'
        a,b=map(ast.literal_eval,f.args[1:]);assert s.count(a)==1;s=s.replace(a,b);count+=1
assert count==6 and sha(s.encode())=='ef7d51788acf0675a28dd5700643ee1ae923b8eb006b9d26181c702307858153'
out.write_text(s)
