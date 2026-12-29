"""Append Stage-owned test-only paired traffic to X38's exact generated owner."""
from pathlib import Path
from hashlib import sha256
import sys
q=Path(__file__).resolve().parent
p=Path(sys.argv[1]);s=p.read_text();pin=sha256(p.read_bytes()).hexdigest()
# X38 isolated host, X41 plain product, and exact X42 populated
# effective Stage graph respectively. No unseen source is patched.
assert pin in ('99352d3bee8aa9059c4680622cb32b35ae921df4138de316533f444117b85341',
               '22a274dc54d616121c2dec4f425a4e56866b91ec369144233b3fddeb982e08cb',
               'ef17325d71a6f6908c3fb23e8c0c6d78ffdedee54d3ae9c0446210a5b578b554'),pin
def change(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
change('    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?','''    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?
    private var x43Traffic:CityStageTrafficCompositionX43?''')
change('        heliosAdmission=nil;raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()',
       '        x43Traffic?.retire();x43Traffic=nil;heliosAdmission=nil;raw=Self.neutral;run=nil;clock.reset();invalidateStageFrame()')
s+='\n'+(q/'StageTrafficComposition.swift.txt').read_text()+'\n'+(q/'StageTrafficMetal.swift.txt').read_text()
p.write_text(s)
print('X43 stage overlay',pin,sha256(p.read_bytes()).hexdigest())
