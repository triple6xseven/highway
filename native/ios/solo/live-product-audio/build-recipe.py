"""Exact X35 existing builder -> actual offscreen order. No gate relaxation."""
import ast
from pathlib import Path

def patch(source,builder,offscreen):
    product_anchor="PRODUCT/'build-unified-product.py'"
    if source.count(product_anchor)!=1:raise ValueError('product seam drift')
    source=source.replace(product_anchor,"Path("+repr(str(Path(builder)))+")",1)
    anchor='            product.build(build,files,flags,args.asset_root.resolve(),libs,args.output.resolve())'
    if source.count(anchor)!=1:raise ValueError('product-before-probe seam drift')
    gate=("\n            offscreen_spec=importlib.util.spec_from_file_location('city_real_gpu',"+repr(str(Path(offscreen)))+")\n"
          "            offscreen=importlib.util.module_from_spec(offscreen_spec);offscreen_spec.loader.exec_module(offscreen)\n"
          "            offscreen.verify(files,flags,shaders,join.default_library_sources(),work,args.asset_root.resolve(),ROOT)\n")
    source=source.replace(anchor,anchor+gate,1)
    ast.parse(source)
    return source
