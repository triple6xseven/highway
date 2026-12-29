# Original native paint / rim value contract

The original seven palette and four rim choices, factory finish of all 33
stable vehicle IDs, custom 24-bit sRGB hex, nearest compatible palette and
factory Reset paint semantics are captured from the actual JS source.
ZXC has C2CBD8, Bingo has 9954CD; custom color is independent of palette ID.
Reset changes paint, rim and stripe only, never body kit, edited vinyl,
mechanical setup, or online identity. No user save was inspected or imported.

The 256-channel table is exact Float32 output from the pinned Three.js Color
implementation, checked against 4,352 representative RGB values plus all
33 factory selections. Convert once when preparing a finish, not per draw.
Malformed custom hex / palette / rim or unsupported stripe refuses rather
than inventing a default or showing a partial result. The current native
shader has the paint/rim uniform ABI; stripe and editable vinyl need separate
qualification. This is not a full garage save transfer.

`sh native/ios/appearance/finish/tests/verify-finish.sh` runs actual Swift
against the source oracle. The dedicated X34 Apple Metal fixture compares
stock and fitted looks rendered with a custom #A14AFF and Gold rims against
the merged original-body reference, and checks unchanged upload counts and
bytes. The same appearance generation now carries the prepared finish colors and
exact body geometry. True color-only changes preserve `preparationID` and
perform no new geometry preparation when the same single-LOD store/kit is
current. Body edits leave finish intact. The X34 disposable source proposal
passes the snapshot colors to the original opaque and optical draw uniforms;
factory values take the exact unchanged stock path. The shared Stage owner
must adopt the pinned proposal before publishing a game build.

`session/` contains the separate per-car 24-byte finish store and strict
preview/Apply/Cancel with actual current presentation receipt. `ui/` supplies
the native UIKit Finish panel and local hex/RGB form; the existing injected
`ZxcNativeGarageHost` exclusively owns either Body or Finish editor at a time.
At install load both records before publishing one appearance generation.
A real device check of the actual combined app remains necessary; no new
renderer, Stage, physics or save migration is claimed.
