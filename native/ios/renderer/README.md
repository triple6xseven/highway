# Renderer

The first native MetalKit slice consumes immutable pinned road stations,
recorded world poses and actual Kaido static triangles. It uses one render
pass (sky, ribbon and car), depth, and the highest supported MSAA sample
count up to four. It uses fixed meshes, explicit frame admission (maximum
three outstanding command buffers), no synchronous GPU waits, and
drawable-sized projection. The preview sky, material lighting, ribbon
details and chase camera are new native presentation, not claimed browser
shader/image parity. No physics or network authority here.

`NativeRenderer.swift` owns the MTKView delegate and command queue;
`MetalGeometry.swift` owns validated immutable assets; `NativeRendererMath.swift`
owns projection, view and playback clock; `NativeShaders.metal` contains
the native shader entry points. CPU math/geometry tests run on macOS;
the actual Metal shader/pipeline and a successful command completion require
Xcode and simulator or physical device. See [Kaido asset](assets/README.md).
