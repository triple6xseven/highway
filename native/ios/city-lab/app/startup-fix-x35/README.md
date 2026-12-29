# X35 startup menu hotfix

The published X35 menu depends on *both* actual UIKit app-active and actual
scene-active state, but it refreshed only on scene callbacks. If the scene
callback precedes final app activation, the two buttons remain disabled
until another scene transition. The new startup fix observes the app's
activation/deactivation/background notifications and scene callbacks,
rechecking actual state. A single scoped deferred update covers an immediate
UIKit state transition; stale work is invalidated on resign/disconnect.
The displayed enabled state and action use the same strict gate. Missing
build identity, inactive app/scene and retained prior mode remain refused.

This explains a source-observed startup race, not a confirmed physical-device
reproduction. Source/canonical 152-input X35 graph lexical pass plus 43 real
Swift checks, including active ordering, invalid state and predecessor drain.
Actual Apple arm64 IPA build and independent archive verification run before
versioned publication. Same Native Lab bundle ID, 0.1.5 (36), no new app or
changed City physics/resources. No changes to the direct/web port; no
third/fourth app or unsigned security bypass. The X44 continuation lane is
not merged here. Physical-device launch remains the user's acceptance check.
