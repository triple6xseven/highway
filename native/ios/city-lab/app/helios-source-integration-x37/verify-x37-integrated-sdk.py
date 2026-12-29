"""X37 qualified source only; exact X36 graph, new math reference and controlled material."""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'helios-source-integration-x36/verify-x36-integrated-sdk.py'
if sys.argv[1:] not in ([],['--graph-only']):raise ValueError('X37 source-only gate, no build or app release')
raw=OLD.read_bytes()
if hashlib.sha256(raw).hexdigest()!='7486098a4da51d41223787ac1c5e6b98ce5585fd4b4c1b3042afb1cb07b20e48':raise ValueError('exact X36 SDK graph drift')
text=raw.decode()
anchor="'CityTrafficResponse.swift':world/'helios-traffic-expansion-x36/make-response-probe.py'}"
new=anchor[:-1]+",\n            'CityVehicleTyres.swift':APP/'helios-angular-oracle-x37/make-relaxation-overlay.py'}"
if text.count(anchor)!=1:raise ValueError('exact X36 source replacement seam drift')
text=text.replace(anchor,new,1)
anchor="LAB/'frame/helios-facade-loader-x36/CityHeliosFacadeHostPlan.swift']"
new=anchor[:-1]+",APP/'helios-angular-oracle-x37/Node24RelaxationExp.swift',LAB/'frame/helios-material-camera-x37/CityHeliosControlledSourceView.swift']"
if text.count(anchor)!=1:raise ValueError('exact X36 source append seam drift')
text=text.replace(anchor,new,1)
exec(compile(text,str(OLD),'exec'),{'__file__':str(OLD),'__name__':'__main__'})
