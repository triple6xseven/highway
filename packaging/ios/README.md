# Highway Afterglow iOS device IPA (isolated packaging)
This branch builds the unmodified web game from `2bb35b1ea71b80acae63d5effbf8e616adc08274`.
The original `main`, Pages deployment, physics, graphics, and content are not changed.
The build uses a bundled local WebKit/Capacitor app, not a redirect to Pages.
The native shell keeps the original title and icon, hides the native status bar, and allows portrait or either landscape direction. Its minimum OS is iOS 16, consistent with the game's Safari 16 build target.

The Actions artifact is an unsigned arm64 physical-device IPA plus SHA-256 and source revision.
Use the same personal signing method as Angel Touch, with bundle ID
`io.github.triple6xseven.highway`. No Apple signing credentials are stored or used here.
The app is independently installed: existing Safari/PWA saves are not automatically migrated.
The packaged offline bundle is checked byte-for-byte. The custom WebView origin can affect
web service workers, share URLs, sensor APIs and online transports; physical iPhone acceptance
for controls, audio, multiplayer, storage and sustained performance remains separate.
No App Store or public release publication is performed by this branch.
