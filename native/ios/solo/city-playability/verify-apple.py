"""Same Native Lab, iOS16, full Apple SDK/GPU package after new gates."""
from pathlib import Path

HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-city-map'
p=OLD/'verify-apple.py'
s=p.read_text()
def edit(a,b):
 global s
 assert s.count(a)==1,a[:100]
 s=s.replace(a,b,1)
edit('09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef','d10e632c66d993bcc9da34b86e5924b1a2ac404a9a002ceaee8f030ee20f0be9')
edit("recipe.VERSION='0.1.16';recipe.BUILD='47';recipe.IPA='Highway-Native-Lab-0.1.16-build47-city-map-unsigned.ipa'","recipe.VERSION='0.1.17';recipe.BUILD='48';recipe.IPA='Highway-Native-Lab-0.1.17-build48-city-pacing-map-unsigned.ipa'")
edit('version=0.1.16 build=47 libraries=13','version=0.1.17 build=48 libraries=13')
edit("'map_actual_uikit_simulator_gate':True,","'map_actual_uikit_simulator_gate':True,'map_fixed_controls':True,'no_draw_material_bypass':True,'extended_38_product_active':False,")
exec(compile(s,str(p),'exec'),{'__file__':str(p),'__name__':'city_playability_apple'})
