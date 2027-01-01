"""Nondeployable localhost-only test projection; preserve actual protocol logic."""
import hashlib,sys
from pathlib import Path
assert __debug__
graph,main,out,port,mode=Path(sys.argv[1]),Path(sys.argv[2]),Path(sys.argv[3]),int(sys.argv[4]),sys.argv[5]
assert 0<port<65536 and mode in ('strict','apple-local-only') and out.is_dir()
p=graph/'RelayProtocol.swift';b=p.read_bytes()
assert hashlib.sha256(b).hexdigest()=='cf7dafe958c1130bc8ce9e4db969b3013030a65e156b54e577b6e0c1c89f6851'
old=b'components.scheme = "wss"\n        components.host = "highway-link.triple6xseven.workers.dev"'
new=f'components.scheme = "ws"\n        components.host = "127.0.0.1"\n        components.port = {port}'.encode()
assert b.count(old)==1
(out/'RelayProtocol.swift').write_bytes(b.replace(old,new))
(out/'web/src/link').mkdir(parents=True)
(out/'web/package.json').write_text('{"type":"module"}\n')
def blob(p,h):
 b=p.read_bytes();assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==h;return b
b=blob(main/'src/link/bridge.js','fa02eae7e8f6c449e4412a716ca0a8b14137c5fb')
old=b"wss://highway-link.triple6xseven.workers.dev/v1/"
new=f'ws://127.0.0.1:{port}/v1/'.encode();assert b.count(old)==1
(out/'web/src/link/bridge.js').write_bytes(b.replace(old,new))
(out/'web/src/link/origins.js').write_bytes(blob(main/'src/link/origins.js','0359e6a76bb3038b0abbe85ec04d7e1539337703'))
if mode=='apple-local-only':
 # Explicit local-only qualification of a replica. HTTP CORS and all other
 # production origin handling are unchanged. Require exact loopback host in
 # the actual Worker request; never authorize Native on a production host.
 p=main/'bridge/worker.js'
 b=blob(p,'24303a9de98f2082b68dc2318ce64dba9622114e')
 old=b"!allowedGameOrigin(request.headers.get('Origin'))"
 new=b"(!allowedGameOrigin(request.headers.get('Origin'))&&!(url.hostname==='127.0.0.1'&&request.headers.get('Origin')==='highway-native://localhost'))"
 assert b.count(old)==1
 # 'main' is a disposable git-archive copy created inside the test temp dir.
 assert out.resolve() not in main.resolve().parents and main.parent==out.parent
 assert main.name=='main' and out.name=='projection' and not (main/'.git').exists()
 p.write_bytes(b.replace(old,new))
print('LOCAL_ONLY_PROJECTION '+mode+' nativeURL=127.0.0.1 actualProductionUnchanged=true')
