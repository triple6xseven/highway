# X31 iPhone proof UI and local evidence

This entry point belongs only to the separate `HighwayCityMetalProof` application. It has no gameplay, camera or microphone access, on-screen scene renderer, telemetry, upload, auto-run, URL scheme, or user-account identifier. Tap **Run Metal proof** explicitly on a physical supported iPhone. The working state gets an asynchronous scheduling/frame opportunity before the synchronous `@MainActor` runner begins; UI animation may pause during that run. It is an offscreen exercise, not FPS, full City parity, presentation verification or gameplay.

The UI receives the actual typed `CityX31DeviceProofResult`. Its presentation boundary uses the runner's shared existing policy, checks canonical source/fixture/archive identities and exact 852×393 dimensions, draw/count fields, six negative controls, actual readback flag, non-presentation/non-FPS flags, exact raw BGRA digest and pixel metrics. It retains the runner's original JSON bytes, not a rewritten success document. The actual photo preview is from that captured buffer. A separate bounded lossless PNG encoder changes only channel order BGRA→RGBA; it preserves every alpha byte and hidden RGB at alpha=0, uses original top-down rows and explicit sRGB. The preview may composite transparency, but the exported PNG can be decoded/reordered to reproduce the raw BGRA SHA-256. No hidden resize, premultiplication or colour substitution is performed by export. Stored-block zlib costs about 1.34 MB for the one diagnostic frame, trading small file size for deterministic no-dependency output.

Successful report/image stay in memory while this app is open. A failed subsequent attempt does not overwrite that verified result and is clearly labelled as latest failure versus previous verified capture. Failure JSON records static phase/code, safe completed stage labels and finite elapsed duration when available, never arbitrary NSError details or user paths. Only user-selected **Copy** uses the local-only clipboard; **Share JSON + PNG** creates uniquely named temporary files for the system share/save sheet, including the attempt number. **Copy/Share failure JSON** exports only the failed attempt. Temporary share files are removed when its sheet closes; user-saved copies remain. No automatic transfer or background sync. Save before closing the app if retention across launches is needed.

Portrait and landscape use the device's safe area, scroll layout, adaptive metric grid, and adaptive export buttons. The app does not force orientation or inspect any personal files. Actual SwiftUI/UIKit/iPhoneOS compile and real phone run are independent mandatory gates.

## Portable presentation-only test

After composition (or supply `HIGHWAY_X31_PROOF_POLICY=/path/to/actual/CityX31ProofPolicy.swift` to this isolated checkout), run:

```sh
sh native/ios/city-lab/device-metal-x31/app/tests/verify-ui.sh
```

This test explicitly uses synthetic raw pixels and mock report data, **never** the actual GPU runner; no handset claim is possible. It verifies source/report and metric guards, raw digest, rejected stale attempt updates, preservation and separate reporting, exact JSON export, distinct share directories, safe cleanup and alias isolation. The separate Python stdlib PNG decoder proves raw BGRA byte equality and validates PNG CRC/zlib, including alpha=0 with nonzero hidden RGB and partial alpha. Independently compiled digest-removal/channel-order mutants must fail. No dependencies are added to the app.
