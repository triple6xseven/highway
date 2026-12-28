# Native iOS experiment (not a shipped target)

This directory defines ownership for the proposed MetalKit vertical slice.
It contains design entry points only; no executable, Xcode project, engine
or native physics currently exists here. Keep the existing web and
Capacitor releases independent.

- [Core](core/README.md): simulation and data parity.
- [Renderer](renderer/README.md): Metal resources and frame snapshots.
- [Network](network/README.md): native transport adapter and compatibility.
- [Platform](platform/README.md): Swift app lifecycle, layout and device instrumentation.

Read the [iOS engineering plan](../../docs/ios/README.md) before adding code.
