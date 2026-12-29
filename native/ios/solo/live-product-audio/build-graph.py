"""Execute the original sealed X35 generator with a seven-owner exact overlay."""
import hashlib,os,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
root=Path(sys.argv[1]).resolve();args=sys.argv[2:]
host=args==['--host-check']
if host:args=['--graph-only']
if subprocess.check_output(['git','-C',root,'rev-parse','HEAD'],text=True).strip()!='0a7d0cb408d7595b0b17517c0ecad02208e94583':raise ValueError('exact released X35 startup source required')
os.environ['HIGHWAY_X35_AUDIO_BASE']=str(root)
old=root/'native/ios/city-lab/app/frame-pacing-x35/verify-pacing-sdk.py'
raw=old.read_bytes()
if hashlib.sha256(raw).hexdigest()!='491b0ea769911de66e1b4938163cf655650148a77d5faf3d8170bacd7bdd0fad':raise ValueError('X35 SDK graph drift')
source=raw.decode()
def patch(a,b):
    global source
    if source.count(a)!=1:raise ValueError('graph seam drift: '+a[:120])
    source=source.replace(a,b,1)
# This text is inside the existing generator's triple-quoted exact source
# transform, after the final X35 pacing selection, before actual SDK compile.
anchor="        files.append(pacing/'CityX35FramePacing.swift')"
insertion=anchor+"\n        audio_spec=importlib.util.spec_from_file_location('native_audio_overlay',"+repr(str(HERE/'overlay.py'))+")\n        audio=importlib.util.module_from_spec(audio_spec);audio_spec.loader.exec_module(audio)\n        files=audio.apply(files,work/'live_audio')"
if host:
    insertion+="\n        host_spec=importlib.util.spec_from_file_location('native_audio_host',"+repr(str(HERE/'verify-host.py'))+")\n        host_check=importlib.util.module_from_spec(host_spec);host_spec.loader.exec_module(host_check)\n        host_check.verify(files,LAB/'world/fixtures/HeliosOrbitalTiles.json')"
patch(anchor,insertion)
if args==['--graph-only']:
    pass
elif len(args)==4 and args[0]=='--asset-root' and args[2]=='--output':
    patch("if sys.argv[1:] not in ([],['--graph-only']):raise ValueError('only SDK or graph-only allowed')",
          "if len(sys.argv[1:])!=4 or sys.argv[1]!='--asset-root' or sys.argv[3]!='--output':raise ValueError('actual build args required')")
    anchor="exec(compile(source,str(OLD),'exec'),{'__file__':str(OLD),'__name__':'__main__'})"
    offscreen="        offscreen_spec=importlib.util.spec_from_file_location('city_real_gpu',"+repr(str(HERE/'verify-offscreen.py'))+")\n        offscreen=importlib.util.module_from_spec(offscreen_spec);offscreen_spec.loader.exec_module(offscreen)\n        offscreen.verify(files,flags,shaders,join.default_library_sources(),work,args.asset_root.resolve(),ROOT)\n"
    patch(anchor,"product_anchor=\"PRODUCT/'build-unified-product.py'\"\nif source.count(product_anchor)!=1:raise ValueError('product seam drift')\nsource=source.replace(product_anchor,"+repr("Path("+repr(str(HERE/'build-audio-product.py'))+")")+",1)\ncity_gpu_anchor='        if args.output:'\nif source.count(city_gpu_anchor)!=1:raise ValueError('offscreen seam drift')\nsource=source.replace(city_gpu_anchor,"+repr(offscreen+"        if args.output:")+",1)\n"+anchor)
else:raise ValueError('use --graph-only or --asset-root PATH --output PATH')
sys.argv=[str(old),*args]
exec(compile(source,str(old),'exec'),{'__file__':str(old),'__name__':'__main__'})
