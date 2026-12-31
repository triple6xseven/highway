import os,subprocess,sys,tempfile
from pathlib import Path
import overlay
g=Path(sys.argv[1]).resolve();HERE=Path(__file__).resolve().parent
assert overlay.digest({p.name:p.read_bytes() for p in g.iterdir()})=='4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a'
subset=['NativeModeSwitchOwner.swift','NativeSoloLaunchCatalog.swift','NativeSoloLaunchSource.generated.swift','NativeSoloLaunchGate.swift','NativeSoloEditionMenuPublication.swift','NativeGarageMenuEntry.swift','SliceAsset.swift']
with tempfile.TemporaryDirectory(prefix='native-garage-menu-') as name:
 d=Path(name)
 subprocess.run([os.environ.get('SWIFTC','swiftc'),'-parse-as-library','-swift-version','5','-D','HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW',*(['-use-ld=lld'] if sys.platform.startswith('linux') else []),'-module-cache-path',str(d/'modules'),*[str(g/n) for n in subset],str(HERE/'GarageMenuChecks.swift'),'-o',str(d/'host')],check=True)
 subprocess.run([d/'host'],check=True)
