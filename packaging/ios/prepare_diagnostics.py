"""Install the diagnostics only into the generated native wrapper."""
import argparse
import hashlib
from pathlib import Path
import plistlib
import re


# Capacitor 8.7.2: exactly the delegate and controller audited for the
# wrapper proxy. Even a future lockfile upgrade must requalify this boundary.
PINNED_NAVIGATION_SOURCE = {'WebViewDelegationHandler.swift': '8d7805b28751b1e426b83ee36344563d3dea710310181e2b5af3adf17f8a93c0', 'CAPBridgeViewController.swift': '0485aee1f25b0ed028ce944fb98306e6a92330038ce7fd923aa87b4ada4bbfec'}


def audit_navigation_source(wrapper):
    root = wrapper / 'node_modules/@capacitor/ios/Capacitor/Capacitor'
    for name, digest in PINNED_NAVIGATION_SOURCE.items():
        if hashlib.sha256((root / name).read_bytes()).hexdigest() != digest:
            raise ValueError(f'Pinned Capacitor navigation implementation changed: {name}')


def patch_scene(scene, wrapper):
    old = '        window?.rootViewController = CAPBridgeViewController()'
    if scene.count(old) != 1:
        raise ValueError('Unexpected pinned Capacitor SceneDelegate template')
    new = '''#if DEBUG && targetEnvironment(simulator)
        if ProcessInfo.processInfo.environment["HIGHWAY_WRAPPER_SMOKE"] == "1" {
            window?.rootViewController = HighwaySimulatorSmokeController()
        } else {
            window?.rootViewController = HighwayDiagnosticController()
        }
#else
        window?.rootViewController = HighwayDiagnosticController()
#endif'''
    sample = (wrapper / 'WrapperDiagnosticSample.js').read_text().rstrip()
    controller = (wrapper / 'WrapperDiagnostics.swift').read_text()
    placeholder = '    /* HIGHWAY_DIAGNOSTIC_SAMPLE */'
    if controller.count(placeholder) != 1 or '"""#' in sample or r'\#(' in sample:
        raise ValueError('Unexpected diagnostic JavaScript raw-string substitution')
    controller = controller.replace(placeholder, '\n'.join('    ' + line for line in sample.splitlines()))
    store = (wrapper / 'WrapperDiagnosticStore.swift').read_text()
    smoke = (wrapper / 'SimulatorSmoke.swift').read_text()
    failure = (wrapper / 'WrapperStartupFailureEvidence.js').read_text().rstrip()
    marker = '          /* HIGHWAY_SMOKE_STARTUP_EVIDENCE */'
    if smoke.count(marker) != 1 or '"""#' in failure or r'\#(' in failure:
        raise ValueError('Unexpected DEBUG startup evidence substitution')
    smoke = smoke.replace(marker, '\n'.join('          ' + line for line in failure.splitlines()))
    if smoke.count('class HighwaySimulatorSmokeController: HighwayDiagnosticController') != 1:
        raise ValueError('Simulator smoke must exercise the installed diagnostic controller')
    return '\n'.join((scene.replace(old, new), store, controller, smoke))


def patch_revision(plist, game, wrapper):
    if not all(re.fullmatch(r'[0-9a-f]{40}', value) for value in (game, wrapper)):
        raise ValueError('Incomplete diagnostic build provenance')
    plist['HighwayGameRevision'] = game
    plist['HighwayWrapperRevision'] = wrapper
    return plist


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('scene', type=Path)
    parser.add_argument('info', type=Path)
    parser.add_argument('wrapper', type=Path)
    parser.add_argument('game_sha')
    parser.add_argument('wrapper_sha')
    args = parser.parse_args()
    audit_navigation_source(args.wrapper)
    scene = patch_scene(args.scene.read_text(), args.wrapper)
    info = patch_revision(plistlib.loads(args.info.read_bytes()), args.game_sha, args.wrapper_sha)
    args.scene.write_text(scene)
    args.info.write_bytes(plistlib.dumps(info, sort_keys=False))


if __name__ == '__main__':
    main()
