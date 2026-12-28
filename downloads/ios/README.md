# Highway iOS downloads

These are unsigned arm64 device IPA packages (iOS 16+). Sign using your own
authorized iOS development/sideloading setup, not an App Store distribution.
Neither file contains the owner's signing credentials.

[**Latest qualified Native Lab IPA**](Highway-Native-Lab-ZXC-latest-unsigned.ipa) is a moving alias of the latest verified recorded or interactive test build listed below. Use the versioned filename and checksum if you need immutable bytes.

| File | Source and status |
| --- | --- |
| [Highway Afterglow — bundled web app](Highway-Afterglow-WKWebView-2bb35b1-unsigned.ipa) | Web source `2bb35b1ea71b80acae63d5effbf8e616adc08274`; Capacitor/WKWebView wrapper `70a6e96d2721ba3260edbbb11438ce9dd820987c`; owner confirmed physical iPhone launch. This is the existing full web game packaged locally, not the native Metal engine. |
| [Highway Native Lab — ZXC Mobile + Canyon (latest recorded preview)](Highway-Native-Lab-ZXC-Canyon-89c7b24-unsigned.ipa) | Native source `89c7b24d8b241bb6ac9a926bbc6ae4c159015bba`; [arm64 device CI](https://github.com/triple6xseven/highway/actions/runs/52207198133) and [actual Metal/HUD simulator CI](https://github.com/triple6xseven/highway/actions/runs/52207724254) passed. Original Canyon scenery and ZXC body/optical materials, full recorded 45-second downhill reference. This is not yet a live controlled or online game. |
| [Highway Native Lab — ZXC Mobile (previous test)](Highway-Native-Lab-ZXC-ad3e15b-unsigned.ipa) | Native source `ad3e15b12d0eff3aad416c71df7a8a6854ffe49e`; [device CI](https://github.com/triple6xseven/highway/actions/runs/52203036332) fully passed and arm64/Metal assets independently verified. Separate test app, original car and recorded 45-second downhill reference. Not a complete interactive game or online client. |

The first native ZXC simulator run is tracked separately
[here](https://github.com/triple6xseven/highway/actions/runs/52203050967);
the first Kaido native control prototype passed full simulator CI. This
does not establish sustained performance on a physical iPhone.

Bundle IDs differ: `io.github.triple6xseven.highway` (bundled game) and
`io.github.triple6xseven.highway.nativeprototype` (Native Lab). Installing
the latter must not replace the former or its local save origin. Native Lab versions share the same separate test bundle ID. An unsigned
IPA requires personal signing before installation. No keys are provided.

Check [SHA256SUMS.txt](SHA256SUMS.txt) before signing; signatures change the
archive bytes. Published paths are versioned and immutable. Source branches
are linked from the main repository README. Future qualification is reported
separately; the web/PWA release is not this IPA.
