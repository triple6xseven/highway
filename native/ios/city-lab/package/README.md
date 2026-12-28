# Fixed City developer resource package (inactive)
This isolated source-only build helper does not change the app, Xcode project,
rendering policy, City scope, existing Canyon Practice, or bundled web IPA.
It prepares the **exact fixed four-tile** 14-file resource folder from the
reviewed original City source, not a second map or repacked approximations.
The immutable payload is 5,719,139 bytes, including five genuine original
terrain texture fields (5,430,080 bytes).

Prepare from the repository root with the existing locked Node dependencies:

```sh
npm ci --ignore-scripts
python3 native/ios/city-lab/package/prepare_city_assets.py prepare /tmp/CityPracticeAssets
python3 native/ios/city-lab/package/prepare_city_assets.py verify /tmp/CityPracticeAssets
bash native/ios/city-lab/package/tests/verify-city-package.sh
```

The preparation path must not already exist. Any hash, size, source tree,
missing/extra file, nonregular entry, or directory layout mismatch refuses the
whole package before it is moved into its final local output. No original
source test tape, test probe, HTML, audio, browser, or new external material is
bundled. Source probes are transient verification inputs only. The existing
original source shader files are included for terrain provenance; they are not
the compiled Metal library.

Future Xcode packaging must preserve `CityPracticeAssets/` as a folder
reference (or exact verified copy), rather than flattening resources; notably
the Palm catalog's immutable `city/foliage/palm.native.bin` remains relative
to the package root. The current three production Metal sources are compiled
by the intended candidate separately; use existing ZXC base and sidecar
from the actual release bundle rather than duplicate them here. The loader
`CityPracticeResourceBundle.locate(in:)` returns the real stage asset
arguments and texture directory; it deliberately does not instantiate the
stage or authenticate by a caller-supplied digest. The actual stage, decoder,
Palm catalog and texture loader retain the existing independent source-seal
authority. Same-size corrupted data cannot become admitted just because the
layout passes.

The Linux gate uses genuine source texture generation and opens the actual
native stage with the original sealed world and Palm resources, not fake
assets. It verifies all paths and hashes, nine build-time negative controls,
and two independent runtime admission controls. This does not certify iOS SDK,
drawable presentation, physical iPhone playability, unrestricted City terrain,
or a new IPA. The first app candidate remains separately gated.
