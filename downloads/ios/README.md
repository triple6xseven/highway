# Highway iOS downloads

These are unsigned arm64 device IPA packages (iOS 16+). Sign using your own
authorized iOS development/sideloading setup, not an App Store distribution.
Neither file contains the owner's signing credentials.

[**Latest bundled full game IPA**](Highway-Afterglow-WKWebView-latest-unsigned.ipa) is the qualified fullscreen bundled game with local diagnostics, the original bundle ID, and local save origin. See the [qualified publication manifest](bundled-latest.json). Hold four fingers still for about 1.2 seconds to open the local diagnostic share sheet. If Chrome or Windows reports malware, do not bypass the warning; report the exact detection.

[**Latest Native Lab — interactive ZXC Sport Practice IPA**](Highway-Native-Lab-ZXC-latest-unsigned.ipa) now includes real touch driving. Open the separate app in landscape, select **Practice**, then **Resume** (the play control); use the gas and steering touch controls. Recorded mode remains available separately. This is a restricted offline prototype, not the complete city, online game or a validated full race. Unsupported reverse/takeoff explicitly stop the practice; Restart resets the run. The alias moves only to verified builds. Use the versioned filename and checksum if you need immutable bytes.

| File | Source and status |
| --- | --- |
| [Highway Afterglow — fullscreen full game with local diagnostics](Highway-Afterglow-WKWebView-9c9b605-diagnostics-7f48138ee7d418471c6637b3b7ac42daf5f570fa-unsigned.ipa) | Web source `9c9b6057e748332cb172de3b7a96a4158debb9c6`; wrapper `7f48138ee7d418471c6637b3b7ac42daf5f570fa`. [ARM64 device, exact web bundle and actual landscape simulator/diagnostic readiness](https://github.com/triple6xseven/highway/actions/runs/52239558870/attempts/1) passed. Same bundled local game and original save origin; personal signing required. Physical iPhone launch, performance and antivirus clearance remain unverified. |
| [Highway Afterglow — fullscreen R2 full game](Highway-Afterglow-WKWebView-9c9b605-fullscreen-r2-unsigned.ipa) | Web source `9c9b6057e748332cb172de3b7a96a4158debb9c6`; wrapper `d64b2bb9a18bbbbaabd312b60bbf151cf4d92779`. [ARM64 build and packaging](https://github.com/triple6xseven/highway/actions/runs/52224201101) passed. Actual simulator reported landscape, hidden status bar, all six local resources ready, 21 real draw calls, enabled cards and safe header edges. Raw capture is a rotated physical framebuffer; CI failed only its screenshot orientation check. [Independent normalized screenshot check](wkwebview-9c9b605-fullscreen-r2/landscape-normalized-result.json) and [raw framebuffer verification](wkwebview-9c9b605-fullscreen-r2/landscape-framebuffer-result.json) passed using the [corrected verifier](https://github.com/triple6xseven/highway/tree/c2c399cc418c24fe310fa0489ea0af2b1cb5edda/packaging/ios), 12/12 host tests. No rebuild or retrospective CI status change. Physical driving and antivirus clearance remain unverified. |
| [Highway Afterglow — previous rebuilt full game](Highway-Afterglow-WKWebView-9c9b605-unsigned.ipa) | Web source `9c9b6057e748332cb172de3b7a96a4158debb9c6`; wrapper `c3f8084b4221c87d82cb3931bd99f59855b06953`. [Device build and packaging checks](https://github.com/triple6xseven/highway/actions/runs/52221115700) passed; 2,367 source tests and all 62 bundled game files verified. Simulator smoke tracked separately in that run. Physical iPhone launch and Chrome/endpoint clearance not yet confirmed for this rebuild. |
| [Highway Afterglow — archived prior build](Highway-Afterglow-WKWebView-2bb35b1-unsigned.ipa) | Web source `2bb35b1ea71b80acae63d5effbf8e616adc08274`; Capacitor/WKWebView wrapper `70a6e96d2721ba3260edbbb11438ce9dd820987c`; owner previously confirmed physical launch, but later reported a Chrome virus/download block; not recommended until the specific warning is resolved. This is not the native Metal engine. |
| [Highway Native Lab — interactive ZXC Sport Practice](Highway-Native-Lab-ZXC-Practice-3ff52b7-unsigned.ipa) | Native source `3ff52b7e027bfcaa8657253a044dd66acfb0e848`; [same-source Mac CI](https://github.com/triple6xseven/highway/actions/runs/52223736029) fully passed: real iPhone Simulator gas (31 km/h), moving steer with ongoing committed time (29 km/h), Pause, Restart, recorded/practice round trip, frame/binding/stage regressions, full original Canyon Metal A/B, live vehicle, and unsigned arm64 iPhone build. [Independent archive audit](native-practice-3ff52b7/BUNDLE-AUDIT.json) verifies nine exact authored resources. No physical iPhone test, online, full game or sustained performance claim. |
| [Highway Native Lab — ZXC Mobile + Canyon (archived recorded preview, no controls)](Highway-Native-Lab-ZXC-Canyon-89c7b24-unsigned.ipa) | Native source `89c7b24d8b241bb6ac9a926bbc6ae4c159015bba`; [arm64 device CI](https://github.com/triple6xseven/highway/actions/runs/52207198133) and [actual Metal/HUD simulator CI](https://github.com/triple6xseven/highway/actions/runs/52207724254) passed. Original Canyon scenery and ZXC body/optical materials, full recorded 45-second downhill reference. This is not yet a live controlled or online game. |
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
archive bytes. Versioned IPA paths are immutable; the two explicitly named latest aliases move to verified builds. Source branches
are linked from the main repository README. Future qualification is reported
separately; the web/PWA release is not this IPA.
