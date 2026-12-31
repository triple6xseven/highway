"""Existing gated Garage and City Metal builder, add only the map source."""
from pathlib import Path
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'product-garage-entry'
s=(OLD/'verify-apple.py').read_text()
s=s.replace('4096c9c3ce183988eafc998de039583836d343d95baa970db645c7ad86e9703a','09fecc521a9652fdbb24e92bd3738d4f00ca1db3f207140e01ecf0000ac198ef')
s=s.replace('len(files)==311','len(files)==314').replace('inputs=311 graphSHA=','inputs=314 graphSHA=').replace("'swift_inputs':311","'swift_inputs':314")
s=s.replace("recipe.VERSION='0.1.15';recipe.BUILD='46';recipe.IPA='Highway-Native-Lab-0.1.15-build46-garage-entry-unsigned.ipa'","recipe.VERSION='0.1.16';recipe.BUILD='47';recipe.IPA='Highway-Native-Lab-0.1.16-build47-city-map-unsigned.ipa'")
s=s.replace('version=0.1.15 build=46 libraries=13','version=0.1.16 build=47 libraries=13')
s=s.replace("'garage_actual_drawable_test':False,","'garage_actual_drawable_test':False,'original_city_map':True,'map_read_only':True,'map_actual_uikit_simulator_gate':True,")
exec(compile(s,str(OLD/'verify-apple.py'),'exec'),{'__file__':str(OLD/'verify-apple.py'),'__name__':'city_map_apple'})
