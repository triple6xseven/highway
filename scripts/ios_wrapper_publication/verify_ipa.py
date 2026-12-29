"""Bounded structural and provenance audit, not an antivirus verdict."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import plistlib
import stat
import re
import struct
import zipfile

ROOT = 'Payload/Highway Afterglow.app/'
NATIVE = {'App': 2, 'Frameworks/Capacitor.framework/Capacitor': 6,
          'Frameworks/Cordova.framework/Cordova': 6}
NATIVE_RESOURCES = {
    'Info.plist', 'PkgInfo', 'Assets.car', 'config.xml', 'capacitor.config.json',
    'AppIcon60x60@2x.png', 'AppIcon76x76@2x~ipad.png',
    'Base.lproj/Main.storyboardc/Info.plist',
    'Base.lproj/Main.storyboardc/UIViewController-BYZ-38-t0r.nib',
    'Base.lproj/LaunchScreen.storyboardc/Info.plist',
    'Base.lproj/LaunchScreen.storyboardc/01J-lp-oVM-view-snD-IY-ifK.nib',
    'Base.lproj/LaunchScreen.storyboardc/UIViewController-01J-lp-oVM.nib',
    'Frameworks/Capacitor.framework/native-bridge.js',
    'Frameworks/Capacitor.framework/PrivacyInfo.xcprivacy',
    'Frameworks/Capacitor.framework/Info.plist',
    'Frameworks/Cordova.framework/PrivacyInfo.xcprivacy',
    'Frameworks/Cordova.framework/Info.plist',
}
DYLIBS = {'@rpath/Capacitor.framework/Capacitor', '@rpath/Cordova.framework/Cordova'}
RPATHS = {'/usr/lib/swift', '@executable_path/Frameworks', '@loader_path/Frameworks'}
# Official 8.7.2 device slices, verified against SwiftPM binary ZIP
# checksums from ionic-team/capacitor-swift-pm@569aa206ea1f05715ee02dadd70301c969b3fe38.
# These files were also byte-identical in the previously shipped wrapper.
OFFICIAL_FRAMEWORKS = {
    'Frameworks/Capacitor.framework/Capacitor': 'f9f6c8f24682a608033c162c0c208d2a59ec7973ffac9eae1a8f2f5ba21df2a8',
    'Frameworks/Capacitor.framework/native-bridge.js': '268e15311ac90a5213f2cb91859781206b03d5bda90da9b9e074a6dffe16336c',
    'Frameworks/Capacitor.framework/PrivacyInfo.xcprivacy': '1bac827f49b2b8a5358491b9698203bf191791a6f1ba3a3ace3b1285d52d2d17',
    'Frameworks/Capacitor.framework/Info.plist': '8ce093d293c5bb008cdcd6826e29519304ddf2ed649fc034c3ab210a8de6fa62',
    'Frameworks/Cordova.framework/Cordova': '18fefb8087fca514871a250fddc7da5ec39c0c0838e847f2d3d9ad28f5ca9077',
    'Frameworks/Cordova.framework/PrivacyInfo.xcprivacy': '5a9b8fc0cddb10201bb47cc2804b3f004c7251476622d25bfc4eb54ed46e1084',
    'Frameworks/Cordova.framework/Info.plist': '8befb33c598d30a5613d6cb381dbfe30ffc0ba18ae67102ac4873e33856e598c',
}
SHIMS = {'cordova.js', 'cordova_plugins.js'}
WEB_EXT = {'.bin', '.css', '.glb', '.html', '.hwg', '.js', '.png', '.svg', '.txt', '.wasm', '.webmanifest', '.webp', '.woff', '.woff2'}


# Original, source-pinned local radio tracks only. No global MP3 exemption.
RADIO_ORIGINAL_MP3 = {
    'radio-original/blacktop-arc.mp3',
    'radio-original/carbon-sideslip.mp3',
    'radio-original/ion-oversteer.mp3',
    'radio-original/vector-bloom.mp3',
}


def require(condition, label):
    if not condition:
        raise ValueError(label)


def sha(data):
    return hashlib.sha256(data).hexdigest()


class HtmlAudit(HTMLParser):
    def __init__(self, names):
        super().__init__(convert_charrefs=True)
        self.names = names
        self.scripts = []
        self.external = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        require(tag not in {'iframe', 'object', 'embed', 'base', 'form'}, f'Unexpected HTML element: {tag}')
        require(not any(k.startswith('on') for k in attrs), 'Inline event payload in HTML')
        require(not (tag == 'meta' and attrs.get('http-equiv', '').lower() == 'refresh'), 'HTML redirect')
        if tag == 'script':
            src = attrs.get('src', '')
            require(src.startswith('./assets/') and src[2:] in self.names and attrs.get('type') == 'module', f'Nonlocal or inline script: {src}')
            self.scripts.append(src)
        for k in {'src', 'href', 'action', 'poster', 'data', 'srcset'} & attrs.keys():
            value = (attrs[k] or '').strip()
            if value.startswith(('https:', 'http:', '//', 'javascript:', 'data:', 'file:')):
                require(tag == 'link' and attrs.get('rel') == 'preconnect' and value == 'https://stream.nightride.fm', f'Unexpected external/active HTML reference: {tag}/{k}/{value}')
                self.external.append(value)


def macho(data, filetype):
    require(len(data) >= 32, 'Short Mach-O')
    magic, cpu, _, kind, count, size, _, _ = struct.unpack_from('<8I', data)
    require(magic == 0xfeedfacf and cpu == 0x0100000c and kind == filetype, 'Not expected physical ARM64 Mach-O')
    require(0 < count <= 256 and size <= len(data) - 32, 'Invalid Mach-O load command table')
    off, end = 32, 32 + size
    loads, rpaths, platforms = [], [], []
    for _ in range(count):
        require(off + 8 <= end, 'Truncated Mach-O command')
        cmd, length = struct.unpack_from('<II', data, off)
        require(length >= 8 and off + length <= end, 'Invalid Mach-O command size')
        c = cmd & 0x7fffffff
        if c in {0xc, 0xd, 0x18, 0x1f, 0x20, 0x23, 0x1c}:
            require(length >= 12, 'Short path command')
            start, = struct.unpack_from('<I', data, off + 8)
            require(12 <= start < length, 'Invalid Mach-O path offset')
            raw = data[off + start:off + length]
            require(b'\0' in raw, 'Unterminated Mach-O path')
            name = raw.split(b'\0', 1)[0].decode('utf-8')
            if c == 0x1c:
                require(name in RPATHS, f'Unexpected runtime search path: {name}')
                rpaths.append(name)
            else:
                require(name in DYLIBS or name.startswith(('/System/Library/Frameworks/', '/usr/lib/')), f'Unexpected native library: {name}')
                loads.append(name)
        elif c == 0x32:
            require(length >= 24, 'Short build version command')
            platform, minimum = struct.unpack_from('<II', data, off + 8)
            require(platform == 2, 'Not physical iOS platform')
            platforms.append(minimum)
        elif c == 0x2c:
            require(length >= 24 and struct.unpack_from('<I', data, off + 16)[0] == 0, 'Encrypted/unexpected Mach-O')
        elif c == 0x1d:
            raise ValueError('Unexpected embedded code signature in unsigned IPA')
        off += length
    require(off == end and len(platforms) == 1, 'Incomplete build/platform command')
    require(filetype != 2 or platforms[0] == 0x100000, 'Unexpected app deployment target')
    return {'sha256': sha(data), 'bytes': len(data), 'loadLibraries': loads, 'rpaths': rpaths,
            'minimumOS': f'{platforms[0] >> 16}.{(platforms[0] >> 8) & 255}.{platforms[0] & 255}'}


def source_files(root):
    files = {}
    for p in root.rglob('*'):
        require(not p.is_symlink(), f'Source symlink: {p}')
        if p.is_file():
            name = p.relative_to(root).as_posix()
            require(p.suffix in WEB_EXT or name in RADIO_ORIGINAL_MP3, f'Unexpected source web extension: {name}')
            files[name] = p.read_bytes()
    require({'index.html', 'device-lab.html', 'sw.js', 'road.wasm', 'radio.wasm'} <= files.keys(), 'Incomplete source web assets')
    require(RADIO_ORIGINAL_MP3 <= files.keys(), 'Incomplete original radio assets')
    return files


def verify_wrapper_config(config):
    require(config.get('appId') == 'io.github.triple6xseven.highway' and config.get('appName') == 'Highway Afterglow' and
            config.get('webDir') == 'www' and config.get('packageClassList') == [], 'Wrapper identity or native plugins changed')
    require(set(config) == {'appId', 'appName', 'webDir', 'backgroundColor', 'ios', 'plugins', 'packageClassList'}, 'Unexpected WebView/server config')
    require(config.get('plugins') == {'SystemBars': {'hidden': True, 'animation': 'NONE'}}, 'Unexpected built-in SystemBars config')
    require(type(config['plugins']['SystemBars']['hidden']) is bool, 'SystemBars hidden is not a Boolean')
    require(config.get('ios') == {'contentInset': 'never', 'preferredContentMode': 'mobile', 'backgroundColor': '#110c2d'}, 'Unexpected native WebView settings')


def inspect_ipa(dist, ipa, game_revision=None, wrapper_revision=None):
    original = source_files(dist)
    with zipfile.ZipFile(ipa) as z:
        infos = z.infolist()
        require(0 < len(infos) <= 256 and sum(i.file_size for i in infos) <= 64 * 1024 * 1024, 'Out-of-bound IPA archive')
        seen, files = set(), {}
        for member in infos:
            name = member.filename
            plain = name.rstrip('/')
            require(name not in seen and '\\' not in name and '\x00' not in name and not name.startswith('/') and
                    str(PurePosixPath(plain)) == plain and '..' not in PurePosixPath(plain).parts, f'Unsafe/duplicate archive path: {name}')
            seen.add(name)
            require(name == 'Payload/' or name.startswith(ROOT), f'Unexpected archive root: {name}')
            mode = member.external_attr >> 16
            require(not stat.S_ISLNK(mode) and not member.flag_bits & 1, f'Symlink/encrypted entry: {name}')
            require(member.file_size <= 16 * 1024 * 1024, f'Oversized entry: {name}')
            if member.is_dir():
                continue
            rel = name.removeprefix(ROOT)
            require(stat.S_IFMT(mode) in {0, stat.S_IFREG} and (not mode & 0o111 or rel in NATIVE), f'Unexpected executable/special file: {rel}')
            files[rel] = z.read(member)  # CRC checked by zipfile; no filesystem extraction
        public = {k.removeprefix('public/'): v for k, v in files.items() if k.startswith('public/')}
        exact = set(public) - SHIMS
        require(exact == original.keys() and all(public.get(k) == v for k, v in original.items()), 'IPA web files differ from exact built source')
        require(all(public[k] == b'' for k in SHIMS & public.keys()), 'Nonempty Cordova shim in plugin-free wrapper')
        require(set(files) - {f'public/{k}' for k in public} == set(NATIVE) | NATIVE_RESOURCES, 'Unexpected/missing native resource')
        require(all(sha(files[k]) == v for k, v in OFFICIAL_FRAMEWORKS.items()), 'Official Capacitor/Cordova ARM64 framework hash mismatch')
        require(all(not v.startswith((b'MZ', b'\x7fELF', b'\xcf\xfa\xed\xfe', b'\xca\xfe\xba\xbe', b'PK\x03\x04')) for v in public.values()), 'Embedded native/ZIP executable in web payload')
        require(all(public[k].startswith(b'\0asm') for k in ('road.wasm', 'radio.wasm')), 'Invalid expected WebAssembly payload')
        config = json.loads(files['capacitor.config.json'])
        verify_wrapper_config(config)
        info = plistlib.loads(files['Info.plist'])
        require(info.get('CFBundleIdentifier') == config['appId'] and info.get('CFBundleDisplayName') == config['appName'] and
                info.get('CFBundleExecutable') == 'App' and info.get('MinimumOSVersion') == '16.0' and
                info.get('CFBundleSupportedPlatforms') == ['iPhoneOS'] and info.get('UIRequiredDeviceCapabilities') == ['arm64'], 'App identifier/platform changed')
        require(not any(k in info for k in ('NSAppTransportSecurity', 'UIBackgroundModes', 'CFBundleURLTypes', 'LSApplicationQueriesSchemes')), 'Unexpected transport/background/URL permission')
        require(info.get('UIStatusBarHidden') is True and {'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight'} <= set(info.get('UISupportedInterfaceOrientations', [])), 'Original native landscape support missing')
        diagnostic = None
        if game_revision is not None or wrapper_revision is not None or any(k in info for k in ('HighwayGameRevision','HighwayWrapperRevision')):
            diagnostic = {'game': info.get('HighwayGameRevision'), 'wrapper': info.get('HighwayWrapperRevision')}
            require(all(isinstance(v,str) and re.fullmatch(r'[0-9a-f]{40}',v) for v in diagnostic.values()), 'Missing or invalid diagnostic revision stamp')
            if game_revision is not None or wrapper_revision is not None:
                require(diagnostic == {'game':game_revision,'wrapper':wrapper_revision}, 'Diagnostic revision stamp differs from the exact qualified source')
        html = {}
        for name in sorted(k for k in public if k.endswith('.html')):
            parser = HtmlAudit(set(public))
            parser.feed(public[name].decode('utf-8'))
            require(len(parser.scripts) == 1, f'Unexpected module count: {name}')
            html[name] = {'localModules': parser.scripts, 'externalPreconnects': parser.external}
        native = {k: macho(files[k], typ) for k, typ in NATIVE.items()}
        return {'archiveSHA256': sha(ipa.read_bytes()), 'archiveBytes': ipa.stat().st_size, 'archiveEntries': len(infos),
                'exactWebFiles': len(original), 'emptyShims': sorted(SHIMS & public.keys()), 'native': native,
                'officialFrameworkFiles': OFFICIAL_FRAMEWORKS,
                'localOrigin': 'capacitor://localhost (pinned Capacitor defaults)', 'bundleId': config['appId'],
                'minimumOS': info['MinimumOSVersion'], 'html': html, 'unsigned': True,
                'diagnosticRevisions': diagnostic,
                'note': 'Integrity/structure check only; not a malware-scan verdict or physical-device qualification.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('dist', type=Path)
    parser.add_argument('ipa', type=Path)
    parser.add_argument('receipt', type=Path, nargs='?')
    parser.add_argument('--game-revision')
    parser.add_argument('--wrapper-revision')
    args = parser.parse_args()
    result = inspect_ipa(args.dist, args.ipa, args.game_revision, args.wrapper_revision)
    data = json.dumps(result, indent=2, sort_keys=True) + '\n'
    if args.receipt:
        args.receipt.write_text(data, encoding='utf-8')
    print(data, end='')


if __name__ == '__main__':
    main()
