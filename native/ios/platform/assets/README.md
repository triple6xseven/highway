# Native app icon

`NativeAppIcon.svg` is the native-only vector adaptation of the Highway road and sunset in `public/icon.svg`, with the cooler palette, cyan outline and large **N** badge. It is not shared with the web/Capacitor wrapper. The iPhone app retains its existing `Highway Native Lab` display name, bundle identifier and data container.

The checked-in `NativeAppIcon.xcassets/AppIcon.appiconset/AppIcon.png` is an opaque RGB 1024 × 1024 rendition. The single iOS 16 app-icon entry lets Xcode's asset compiler supply the device sizes; do not round the icon corners or store alpha in this image. All three native Xcode variants register the catalog as an app-target resource and select `AppIcon`. The generator fails if the PNG or its catalog entry is missing or invalid.

To regenerate the artwork after editing the SVG, render it with Inkscape and strip only the entirely opaque alpha channel with Pillow (these are design tools, not app-build dependencies):

```bash
# From native/ios/platform/assets
inkscape NativeAppIcon.svg --export-filename=/tmp/highway-native-icon.png
python3 - <<'PY'
from PIL import Image
image = Image.open('/tmp/highway-native-icon.png').convert('RGBA')
assert image.size == (1024, 1024) and image.getchannel('A').getextrema() == (255, 255)
image.convert('RGB').save('NativeAppIcon.xcassets/AppIcon.appiconset/AppIcon.png', optimize=True)
PY
```

Run `python3 native/ios/tools/test_native_app_icon.py` from the repository root, and the generator's three `--check` variants. Xcode must still compile the actual catalog and the resulting iPhone IPA must carry its primary icon metadata and image files. A host-rendered preview is not a physical Home Screen installation test.
