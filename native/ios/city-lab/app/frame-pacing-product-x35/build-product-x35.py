"""One exact same-ID X35 product; uses only the qualified X34 packaging owner."""
import hashlib
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'native-mode-product-x34/build-unified-product.py'
PIN='6cf3611cbad9696d354eea3caade889627b01a7ff45f94902cda8257f424e0a5'
def source():
    raw=OLD.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('X34 exact packaging owner drift')
    s=raw.decode()
    for a,b in [
        ("base.VERSION='0.1.3';base.BUILD='34'","base.VERSION='0.1.4';base.BUILD='35'"),
        ("X34BuildManifest.json","X35BuildManifest.json"),
        ("Highway-Native-Lab-X34-Preview-unsigned.ipa","Highway-Native-Lab-X35-Preview-unsigned.ipa"),
        ("X34 ACTUAL UNSIGNED SAME-BUNDLE PREVIEW IPA","X35 ACTUAL UNSIGNED SAME-BUNDLE PREVIEW IPA"),
        ("unified Downhill and bounded City native hardware preview, optimized -O; not physical GPU/release qualification","unified Downhill and bounded City native hardware preview, actual opt-in frame pacing diagnostics X35, optimized -O; not physical GPU/release qualification")]:
        if s.count(a)!=1:raise ValueError('exact X34 build seam drift: '+a)
        s=s.replace(a,b,1)
    return s
def build(*args):
    # The canonical X34 packaging owner's relative resource paths continue
    # to point at the same exact world, shader and appearance resources.
    ns={'__file__':str(OLD),'__name__':'x35_product_from_x34'}
    exec(compile(source(),str(OLD),'exec'),ns)
    ns['build'](*args)
if __name__=='__main__':
    s=source()
    print('X35 exact build projection',hashlib.sha256(s.encode()).hexdigest())
