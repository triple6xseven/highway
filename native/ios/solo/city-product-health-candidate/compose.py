"""Private five-owner background/diagnostics graph, not release selection."""
import hashlib,json,sys
from pathlib import Path
src,trim,tele,out=map(Path,sys.argv[1:])
def sha(b):return hashlib.sha256(b).hexdigest()
def load(g):return {p.name:p.read_bytes() for p in g.iterdir()}
def graph(f):return sha((json.dumps({n:sha(b) for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
original=load(src);assert len(original)==344 and graph(original)=='04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f'
telemetry=load(tele);assert len(telemetry)==344 and graph(telemetry)=='bc79eda40accfe1c15a552b9eff6c4f2e597db1f8257f6b570e02660693a3fcf'
touched={n for n in original if original[n]!=telemetry[n]};assert touched=={'TidalLiveDiagnostics.swift','TidalLiveController.swift','TidalSportSession.swift'}
pins={'NativeRenderer.swift':('b31025a5b107fa98d4723c50728c8ddbfd13d9b68fead0a6591b15536d37b843','a3de8a858a4c31d10b3ee4c56896bfa62e5914d9a2c3abfb58bdb235fa9846ac'),'CanyonModeStageController.swift':('a8d88e4aa2dcc8023c56f9e52ad778955abf8fa1b40b5d05138221b7e6d204ab','6634d865a1d5fcf7dd2a782f3b1765136f2d7a890359a1b5c4f0b1c2de1f2c65')}
trimmed=load(trim);assert set(trimmed)==set(pins) and not touched.intersection(trimmed)
for n,(old,new) in pins.items():assert sha(original[n])==old and sha(trimmed[n])==new
result={**telemetry,**trimmed};assert {n for n in result if result[n]!=original[n]}==touched|set(trimmed)
out.mkdir();[(out/n).write_bytes(b)for n,b in result.items()]
print('HEALTH_COMBINED_GRAPH',graph(result),'fiveOwners=true sources=344 actualSDK=false noIPA=true')
