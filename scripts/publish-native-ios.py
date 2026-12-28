#!/usr/bin/env python3
"""Prepare and verify a Native Lab release. Run ONLY from the trusted main checkout."""

import argparse
import hashlib
import json
import plistlib
from pathlib import Path
import re
import stat
import struct
import time
import urllib.request
import zipfile

ALIAS = "Highway-Native-Lab-ZXC-latest-unsigned.ipa"
ARTIFACT = "Highway-Native-Practice-unsigned.ipa"
MANIFEST = "native-latest.json"
SUMS = "SHA256SUMS.txt"
BUNDLE_ID = "io.github.triple6xseven.highway.nativeprototype"
MIN_IOS = "16.0"
APP = "Payload/HighwayNative.app/"
BASE_URL = "https://raw.githubusercontent.com/triple6xseven/highway/ios-downloads/downloads/ios/"
TABLE_HEADER = "| File | Source and status |\n| --- | --- |\n"
MAX_IPA = 95 * 1024 * 1024  # GitHub's 100 MiB file limit, with headroom.
RESOURCES = (
    "Info.plist", "HighwayNative", "Assets.car", "default.metallib", "Slice.json", "Kaido.json",
    "ZxcSlice.json", "ZxcMobile.json", "ZxcMobile.materials.json", "CanyonScenery.json",
    "CanyonScenery.bin", "CanyonFullScenery.json", "CanyonFullScenery.bin",
)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def require_hex(value, size):
    require(re.fullmatch(r"[a-f0-9]{" + str(size) + r"}", value) is not None, "Invalid hex identity")


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def read_regular(path, limit=MAX_IPA):
    mode = path.lstat().st_mode
    require(stat.S_ISREG(mode) and path.stat().st_size <= limit, "Non-regular or oversized file: " + path.name)
    return path.read_bytes()


def validate_macho(blob):
    require(len(blob) >= 32, "Truncated device Mach-O")
    magic, cpu, _, kind, count, size, _, _ = struct.unpack_from("<8I", blob)
    require((magic, cpu, kind) == (0xFEEDFACF, 0x0100000C, 2), "Not a thin arm64 executable")
    require(32 + size <= len(blob) and count <= size // 8, "Invalid Mach-O commands")
    offset = 32
    build_versions = []
    for _ in range(count):
        require(offset + 8 <= 32 + size, "Truncated load command")
        command, length = struct.unpack_from("<2I", blob, offset)
        require(length >= 8 and offset + length <= 32 + size, "Invalid load command size")
        if command == 0x32:  # LC_BUILD_VERSION
            require(length >= 24, "Truncated build version")
            build_versions.append(struct.unpack_from("<2I", blob, offset + 8))
        offset += length
    require(offset == 32 + size, "Mismatched command extent")
    # UIKit simulator also uses arm64; platform 2 is device iOS, not simulator (7).
    require(build_versions == [(2, 0x00100000)], "Device iOS 16.0 target mismatch")


def validate_ipa(path, expected_source):
    require(path.is_file() and not path.is_symlink() and 0 < path.stat().st_size <= MAX_IPA, "Invalid IPA file")
    with zipfile.ZipFile(path) as archive:
        infos = archive.infolist()
        names = {i.filename for i in infos}
        require(len(infos) == len(names) <= 4096, "Duplicate or excessive archive entries")
        require(sum(i.file_size for i in infos) <= 250 * 1024 * 1024, "Oversized expanded IPA")
        for info in infos:
            name = info.filename
            require(
                (name == "Payload/" or name.startswith(APP))
                and "\\" not in name
                and all(part not in ("..", ".", "") for part in name.rstrip("/").split("/"))
                and not stat.S_ISLNK(info.external_attr >> 16)
                and not info.flag_bits & 1,
                "Unexpected archive entry",
            )
            require(
                not name.endswith((".html", ".mobileprovision", ".p12", ".pem", ".key"))
                and "capacitor" not in name.lower()
                and "/_CodeSignature/" not in name,
                "Unexpected web or signing content",
            )
        require(all(APP + name in names and archive.getinfo(APP + name).file_size > 0 for name in RESOURCES),
                "Missing required native practice resources")
        require(archive.testzip() is None, "Corrupt archive")
        plist = plistlib.loads(archive.read(APP + "Info.plist"))
        expected = {
            "CFBundleIdentifier": BUNDLE_ID, "MinimumOSVersion": MIN_IOS,
            "CFBundleExecutable": "HighwayNative", "CFBundleSupportedPlatforms": ["iPhoneOS"],
            "CFBundlePackageType": "APPL", "UIDeviceFamily": [1],
            "UISupportedInterfaceOrientations": ["UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"],
        }
        require(all(plist.get(k) == v for k, v in expected.items()), "Native package identity/platform/orientation mismatch")
        require(plist.get("HighwayNativeSourceRevision") == expected_source,
                "Missing or wrong diagnostic build source stamp")
        primary_icon = plist.get("CFBundleIcons", {}).get("CFBundlePrimaryIcon", {})
        require(primary_icon.get("CFBundleIconName") == "AppIcon", "Missing native primary AppIcon")
        compiled_icon = archive.read(APP + "Assets.car")
        require(len(compiled_icon) > 64, "Missing compiled native asset catalog")
        validate_macho(archive.read(APP + "HighwayNative"))
        identity = {key: plist[key] for key in ("CFBundleVersion", "CFBundleShortVersionString", "HighwayNativeSourceRevision")}
        return {**identity, "CFBundleIconName": "AppIcon", "AppIconAssetsSHA256": digest(compiled_icon)}


def parse_sums(text):
    result = {}
    for line in text.splitlines():
        match = re.fullmatch(r"([a-f0-9]{64})  ([A-Za-z0-9.-]+\.ipa)", line)
        require(match is not None, "Invalid checksum manifest line")
        checksum, name = match.groups()
        require(name not in result, "Duplicate checksum")
        result[name] = checksum
    return result


def prepare(directory, artifact, source, source_ref, previous, prior_digest, producer_digest, run_id, attempt):
    for value, size in ((source, 40), (previous, 40), (prior_digest, 64), (producer_digest, 64)):
        require_hex(value, size)
    require(source != previous, "Source already published")
    require(re.fullmatch(r"refs/heads/[A-Za-z0-9._/-]+", source_ref) is not None, "Invalid source ref")
    require(run_id.isdecimal() and attempt.isdecimal(), "Invalid run identifier")
    require(directory.is_dir() and not directory.is_symlink() and not directory.parent.is_symlink(),
            "Invalid downloads directory")
    ipa = artifact / ARTIFACT
    identity = validate_ipa(ipa, source)
    blob = read_regular(ipa)
    sha = digest(blob)
    require(sha == producer_digest, "Producer digest mismatch")
    require(read_regular(artifact / "SHA256.txt", 1024).decode() == f"{sha}  {ARTIFACT}\n",
            "Artifact checksum mismatch")
    require(read_regular(artifact / "source-revision.txt", 128).decode() == source + "\n",
            "Artifact source mismatch")

    # Compare-and-swap against the exact currently published native identity.
    # Never infer the prior build from an unrelated bundled alias or its filename.
    sums_text = read_regular(directory / SUMS, 1024 * 1024).decode()
    sums = parse_sums(sums_text)
    current_digest = digest(read_regular(directory / ALIAS))
    require(sums.get(ALIAS) == current_digest, "Native alias checksum does not match index")
    index = read_regular(directory / "README.md", 1024 * 1024).decode()
    old_matches = []
    for name, old_sha in sums.items():
        if name != ALIAS and name.startswith("Highway-Native-Lab-") and old_sha == prior_digest:
            rows = [r for r in index.splitlines() if f"]({name})" in r and f"Native source `{previous}`" in r]
            if rows:
                require(digest(read_regular(directory / name)) == prior_digest, "Previous immutable IPA mismatch")
                old_matches.append(name)
    require(len(old_matches) == 1, "Previous native source does not identify a unique immutable version")
    versioned = f"Highway-Native-Lab-Practice-{source}-unsigned.ipa"
    ci_prefix = f"https://github.com/triple6xseven/highway/actions/runs/{run_id}/attempts/"
    ci_url = ci_prefix + attempt
    row = (
        f"| [Highway Native Lab — restricted interactive practice]({versioned}) | "
        f"Native source `{source}`; [reverse/crest parity, bounded diagnostics, compiled native AppIcon, actual host Metal projection, arm64 device and actual simulator touch/mode-transition CI]({ci_url}) "
        "passed. Separate restricted practice app, not full game or online parity. Physical iPhone launch, "
        "sustained performance and endpoint clearance not yet verified. |\n"
    )
    manifest = {
        "schema": 1, "source_sha": source, "source_ref": source_ref,
        "previous_source_sha": previous, "previous_ipa_sha256": prior_digest,
        "sha256": sha, "bytes": len(blob), "versioned_file": versioned, "alias": ALIAS,
        "bundle_id": BUNDLE_ID, "minimum_ios": MIN_IOS, "build": identity,
        "ci": ci_url, "qualification": "reverse-crest-diagnostics-appicon-host-metal-device-arm64-and-simulator-restricted-practice-ui",
        "physical_device_verified": False, "signed": False,
    }
    old = None
    if (directory / MANIFEST).exists() or (directory / MANIFEST).is_symlink():
        old = json.loads(read_regular(directory / MANIFEST, 64 * 1024))
    if current_digest != prior_digest or (old is not None and old.get("source_sha") == source):
        # A previous attempt can commit successfully then lose raw CDN verification.
        # Only the SAME run and byte-identical receipt is eligible for read-only resume.
        # Any other release or rebuilt IPA fails rather than overwriting the immutable path.
        require(old is not None and current_digest == sha
                and re.fullmatch(re.escape(ci_prefix) + r"[0-9]+", old.get("ci", "")) is not None
                and {**manifest, "ci": old["ci"]} == old
                and sums.get(versioned) == sha and read_regular(directory / versioned) == blob
                and row.replace(ci_url, old["ci"]) in index,
                "Native alias changed; re-audit current download before promotion")
        return old
    if old is not None:
        require(old["source_sha"] == previous and old["sha256"] == prior_digest
                and old["versioned_file"] == old_matches[0], "Previous native manifest mismatch")

    require(versioned not in sums and not (directory / versioned).exists()
            and not (directory / versioned).is_symlink(), "Immutable version path already exists")
    require(index.count(TABLE_HEADER) == 1, "Unexpected download index; refusing ambiguous edit")
    new_index = index.replace(TABLE_HEADER, TABLE_HEADER + row)
    new_sums = sums_text.replace(f"{prior_digest}  {ALIAS}", f"{sha}  {ALIAS}")
    new_sums = new_sums.rstrip("\n") + f"\n{sha}  {versioned}\n"
    new_parsed = parse_sums(new_sums)
    require(all(new_parsed[k] == v for k, v in sums.items() if k != ALIAS), "Historical checksums changed")

    # All preconditions above precede writes. The publisher commits exactly these
    # five paths in a single non-force update; old versions and bundled IPA stay intact.
    with (directory / versioned).open("xb") as file:
        file.write(blob)
    (directory / ALIAS).write_bytes(blob)
    (directory / "README.md").write_text(new_index)
    (directory / SUMS).write_text(new_sums)
    (directory / MANIFEST).write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n")
    return manifest


def fetch(path, limit):
    request = urllib.request.Request(BASE_URL + path, headers={"User-Agent": "Highway-native-release-verification"})
    with urllib.request.urlopen(request, timeout=30) as response:
        data = response.read(limit + 1)
    require(len(data) <= limit, "Oversized public object")
    return data


def verify_public(manifest):
    """Verify the exact URL already linked from main, not a cache-busted alternate."""
    require_hex(manifest["source_sha"], 40)
    require_hex(manifest["sha256"], 64)
    require(manifest["versioned_file"] == f"Highway-Native-Lab-Practice-{manifest['source_sha']}-unsigned.ipa",
            "Invalid immutable version name")
    for attempt in range(24):
        try:
            checksum = manifest["sha256"]
            require(digest(fetch(ALIAS, MAX_IPA)) == checksum, "Public latest alias mismatch")
            require(digest(fetch(manifest["versioned_file"], MAX_IPA)) == checksum, "Public immutable IPA mismatch")
            sums = parse_sums(fetch(SUMS, 1024 * 1024).decode())
            require(sums.get(ALIAS) == sums.get(manifest["versioned_file"]) == checksum, "Public checksum mismatch")
            require(json.loads(fetch(MANIFEST, 64 * 1024)) == manifest, "Public release manifest mismatch")
            index = fetch("README.md", 1024 * 1024).decode()
            require(any(f"]({manifest['versioned_file']})" in row
                        and f"Native source `{manifest['source_sha']}`" in row
                        and f"]({manifest['ci']})" in row for row in index.splitlines()), "Public index mismatch")
            return
        except (ValueError, OSError) as exc:
            print(f"Public verification {attempt + 1}/24: {exc}", flush=True)
            if attempt == 23:
                raise
            time.sleep(15)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    stage = sub.add_parser("prepare")
    for name in ("directory", "artifact"):
        stage.add_argument("--" + name, type=Path, required=True)
    for name in ("source", "source-ref", "previous", "prior-digest", "producer-digest", "run-id", "attempt"):
        stage.add_argument("--" + name, required=True)
    public = sub.add_parser("verify-public")
    public.add_argument("manifest", type=Path)
    args = vars(parser.parse_args())
    if args.pop("command") == "prepare":
        print(json.dumps(prepare(**args), sort_keys=True))
    else:
        verify_public(json.loads(read_regular(args["manifest"], 64 * 1024)))
        print("Public latest alias, immutable IPA, checksums and release manifest verified")


if __name__ == "__main__":
    main()
