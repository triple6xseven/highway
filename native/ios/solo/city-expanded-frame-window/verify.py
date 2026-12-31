from pathlib import Path
import tempfile,subprocess,sys,os
from overlay import digest,BASE
here=Path(__file__).resolve().parent
graph=Path(sys.argv[1])
assert len(list(graph.glob('*.swift')))==314 and digest({p.name:p.read_bytes() for p in graph.iterdir()})==BASE
src=(graph/'CityPracticeStage.swift').read_text()
a=src.index('struct CityStageCommandIdentity:')
b=src.index('/// Small portable terminal latch.',a)
run='struct CityStageRun:Equatable {fileprivate let token:UUID}'
assert src.count(run)==1
with tempfile.TemporaryDirectory() as td:
 combined=Path(td)/'Checks.swift'
 combined.write_text('import Foundation\n'+src[a:b]+run+'\n'+(here/'WindowChecks.swift.txt').read_text())
 exe=Path(td)/'checks'
 subprocess.run([os.environ.get('SWIFTC','swiftc'),'-O',str(combined),str(here/'CityAsterionPresentationProof.swift'),str(here/'CityFrameBudgetWitness.swift'),str(graph/'CityFirstPresentationGate.swift'),str(graph/'CityDriveLaunchReceipt.swift'),'-o',str(exe)],check=True)
 subprocess.run([str(exe)],check=True)
