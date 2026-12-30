"""Compile the untouched production atomic storage in isolation."""
import hashlib, os, subprocess, tempfile
from canonical import patch
from pathlib import Path
HERE=Path(__file__).resolve().parent
src=(HERE.parent/'city-live-relics'/'NativeCityRelicProgress.swift').read_text()
a=src.index('@MainActor protocol NativeCityRelicStorage')
b=src.index('@MainActor final class NativeCityRelicDefaultsStorage')
c=src.index('@MainActor final class NativeCityRelicAtomicStorage')
storage='import Foundation\n'+src[a:b]+src[c:]
print('RELIC_ATOMIC_SOURCE sha256='+hashlib.sha256(storage.encode()).hexdigest(),flush=True)
with tempfile.TemporaryDirectory(prefix='relic-atomic-diag-') as name:
 d=Path(name)
 exp=HERE.parent/'exploration'
 for mode,source in [('prior',storage),('candidate',patch(storage))]:
  print('RELIC_ATOMIC_MODE '+mode+' sha256='+hashlib.sha256(source.encode()).hexdigest(),flush=True)
  (d/'Atomic.swift').write_text(source)
  subprocess.run([os.environ.get('SWIFTC','swiftc'),'-swift-version','5','-module-cache-path',str(d/'module-cache'),str(d/'Atomic.swift'),str(exp/'NativeRelicHunt.swift'),str(exp/'NativeRelicCatalog.generated.swift'),str(HERE/'Probe.swift'),'-o',str(d/'probe')],check=True)
  subprocess.run([str(d/'probe'),mode],check=True)
