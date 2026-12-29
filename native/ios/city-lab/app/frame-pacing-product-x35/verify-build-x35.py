"""Use the exact qualified X35 SDK graph to build one optimized same-ID IPA."""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'frame-pacing-x35/verify-pacing-sdk.py'
PIN='491b0ea769911de66e1b4938163cf655650148a77d5faf3d8170bacd7bdd0fad'
args=sys.argv[1:]
if len(args)!=4 or args[0]!='--asset-root' or args[2]!='--output':raise ValueError('explicit asset root and fresh output required')
raw=OLD.read_bytes()
if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('exact X35 SDK graph drift')
source=raw.decode()
a="if sys.argv[1:] not in ([],['--graph-only']):raise ValueError('only SDK or graph-only allowed')"
b="if len(sys.argv[1:])!=4 or sys.argv[1]!='--asset-root' or sys.argv[3]!='--output':raise ValueError('X35 exact product args required')"
if source.count(a)!=1:raise ValueError('X35 SDK arg guard drift')
source=source.replace(a,b,1)
anchor="exec(compile(source,str(OLD),'exec'),{'__file__':str(OLD),'__name__':'__main__'})"
insertion="""product_anchor="PRODUCT/'build-unified-product.py'"
if source.count(product_anchor)!=1:raise ValueError('X35 actual product source seam drift')
source=source.replace(product_anchor,"APP/'frame-pacing-product-x35/build-product-x35.py'",1)
"""+anchor
if source.count(anchor)!=1:raise ValueError('X35 exact SDK execution seam drift')
source=source.replace(anchor,insertion,1)
exec(compile(source,str(OLD),'exec'),{'__file__':str(OLD),'__name__':'__main__'})
