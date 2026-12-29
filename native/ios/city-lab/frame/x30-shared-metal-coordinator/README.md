# X30 isolated shared Metal composition

This coordinator owns a single offscreen render pass. It joins one genuine
isolated physical City session and its read-only camera/appearance/traffic/
street receipts, the renderer-owned terrain selection cache, and the admitted
immutable visual resources. It uses three separate libraries; each component
must use the same BGRA8Unorm_srgb color and depth32Float depth attachment.

All component admission and descriptor checks occur before opening the
encoder. One clear, one depth buffer, opaque terrain → moving traffic →
opaque street props → additive street glows, one end. No component submits,
presents, or clears other layers. An error in any layer discards the entire
uncommitted command buffer; no partial buffer can escape. An encoded ticket
is one-shot and held until discarded or explicitly read back; stale or
foreign tickets are refused. The only commit is an explicit synchronous
**offscreen qualification** readback, not a live/gameplay path. A late cut
never constitutes or permits a previously shown frame. No waiting would be
introduced into the eventual live renderer by using this test-only call.

Supported scene is explicitly not full source world parity: full terrain
geometry, qualifying moving traffic, four-tile original street candidates
and glows only. The original source full City props, parked traffic/bursts,
player model/appearance draw, sky and active CityPracticeStage are not
integrated. The separate physical package remains bounded; no widening by
visual resources. Color/optics/material source authority and presentation
fences of the live Stage remain future explicit gates. There is no app,
project, deployment or stable release activation in this folder.

`bash verify-order.sh` tests the real generic transaction seam with a
controlled host recorder, including all layer failures and stale cuts. It
is not an Apple GPU claim. Actual Apple SDK and offscreen Metal qualification
must compile the complete composed owner sources; a simulated encoder is
never substituted for a real Metal device. This folder does not start CI.
