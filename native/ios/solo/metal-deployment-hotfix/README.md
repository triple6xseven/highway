# Build 41 — Metal deployment compatibility

Build 40's app declared a minimum iOS 16.0, but its ten actual MTLB leaves
contain AIR targets `air64_v28-apple-ios26.5.0` and min-OS header 26.5.
This is a concrete packaging defect, not yet a diagnosis from a physical
iPhone. UIKit can operate while Metal resource preparation fails on older iOS.

The Apple compiler must be invoked with `-std=metal3.0 -mios-version-min=16.0`
for every source. See [Apple compiler deployment target explanation](https://developer.apple.com/forums/thread/105719)
and the [MSL specification](https://developer.apple.com/metal/Metal-Shading-Language-Specification.pdf).
Future package recipes must run this deployment gate before delivering an IPA;
the old build-39/40 workflows are historical evidence, not compatible releases.

No Swift relink is needed for this isolated shader fix: the authorized Build40
unsigned IPA is identified by its exact byte count and SHA-256. Its original
ARM64 executable and 82 original resource leaves are verified and retained.
The exact ten shader source plans are regenerated from pinned owners; every
actual Apple-compiled final library must have iOS 16.0 in both its min-OS
header and every observed AIR target triple. The exact already-shipped 26.5
libraries are negative controls. The 100 archive leaves and their file modes
are retained; only ten libraries, version/build plist and provenance JSON
may differ. App source still refers to the actual compiled Swift revision;
`packaging_source` identifies this subsequent packaging-only commit.

No extra app, no new signing or save migration. No claim of physical A12
pipeline compilation, displayed frame, or device acceptance until tested.
