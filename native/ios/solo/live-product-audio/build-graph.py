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
    # Build and independently preserve the unsigned artifact first. The exact
    # same GPU gate must still complete before publisher eligibility; a failed
    # probe no longer destroys the only artifact from a long Apple compile.
    recipe=HERE/'build-recipe.py'
    injection=("import importlib.util\n"
        "recipe_spec=importlib.util.spec_from_file_location('product_recipe',"+repr(str(recipe))+")\n"
        "recipe=importlib.util.module_from_spec(recipe_spec);recipe_spec.loader.exec_module(recipe)\n"
        "source=recipe.patch(source,"+repr(str(HERE/'build-audio-product.py'))+","+repr(str(HERE/'verify-offscreen.py'))+")\n")
    patch(anchor,injection+anchor)
else:raise ValueError('use --graph-only or --asset-root PATH --output PATH')
sys.argv=[str(old),*args]
exec(compile(source,str(old),'exec'),{'__file__':str(old),'__name__':'__main__'})
