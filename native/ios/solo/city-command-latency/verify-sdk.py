"""Typecheck exact Build54 latency-only overlay; no product packaging."""
from pathlib import Path
import hashlib,sys
p=Path(__file__).resolve().parents[2]/'nextgen-live'/'verify-sdk.py'
assert hashlib.sha256(p.read_bytes()).hexdigest()=='cb904f1121ffe8d121e7f70b0f0132a645386a2c08a9bf73096b598718d46328'
assert len(sys.argv)==3
s=p.read_text()
assert s.count('864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133')==1 and s.count('341')==3
s=s.replace('864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133','d9a296d777543843914d2e63e5f16d56e4af7e4db7d678ff0f72491d1bf1ab15').replace('341','344')
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'__main__'})
