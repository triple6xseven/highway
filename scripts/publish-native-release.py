#!/usr/bin/env python3
"""Publish verified native IPA assets, without editing any existing public release."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import tempfile
import time
import urllib.request

REPO = "triple6xseven/highway"
API = f"repos/{REPO}"
WEB = f"https://github.com/{REPO}/releases"
RAW = f"https://raw.githubusercontent.com/{REPO}/ios-downloads/downloads/ios/"
ALIAS = "Highway-Native-Lab-ZXC-latest-unsigned.ipa"
MANIFEST = "native-latest.json"
SUMS = "SHA256SUMS.txt"
MAX_IPA = 95 * 1024 * 1024
QUALIFICATION = "reverse-crest-diagnostics-appicon-host-metal-device-arm64-and-simulator-restricted-practice-ui"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def read(path, limit):
    require(stat.S_ISREG(path.lstat().st_mode) and path.stat().st_size <= limit, "Unexpected release file")
    return path.read_bytes()


def public_bytes(url, limit):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Highway-native-release"}), timeout=30) as response:
        blob = response.read(limit + 1)
    require(len(blob) <= limit, "Oversized public release asset")
    return blob


class GitHub:
    """Scoped GITHUB_TOKEN in GH_TOKEN, supplied by the existing trusted publish job."""

    @staticmethod
    def run(args, body=None):
        # Never pass token as an argument or print API response/HTTP debug data.
        env = os.environ.copy()
        env.pop("GH_DEBUG", None)
        env["GH_PROMPT_DISABLED"] = "1"
        result = subprocess.run(["gh", *args], input=body, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, env=env, timeout=180)
        if result.returncode:
            status = re.search(rb"HTTP [0-9]{3}", result.stderr)
            suffix = status.group().decode() if status else f"exit {result.returncode}"
            raise RuntimeError(f"GitHub {args[0]} failed ({suffix}); inspect release state before retrying")
        return result.stdout

    def api(self, path, method="GET", body=None, raw=False, pages=False):
        args = ["api", "--hostname", "github.com", "--method", method, f"{API}/{path}"]
        if raw:
            args += ["-H", "Accept: application/octet-stream"]
        if pages:
            args += ["--paginate", "--slurp"]
        if body is not None:
            args += ["--input", "-"]
        data = self.run(args, json.dumps(body).encode() if body is not None else None)
        return data if raw else json.loads(data)

    def releases(self):
        return [r for page in self.api("releases?per_page=100", pages=True) for r in page]

    def tag(self, tag):
        matches = [r for r in self.api(f"git/matching-refs/tags/{tag}") if r["ref"] == f"refs/tags/{tag}"]
        require(len(matches) <= 1, "Ambiguous tag ref")
        return matches[0]["object"] if matches else None

    def create_tag(self, tag, sha):
        self.api("git/refs", "POST", {"ref": f"refs/tags/{tag}", "sha": sha})

    def create_draft(self, body):
        return self.api("releases", "POST", body)

    def release(self, release_id):
        return self.api(f"releases/{release_id}")

    def assets(self, release_id):
        return [a for page in self.api(f"releases/{release_id}/assets?per_page=100", pages=True) for a in page]

    def asset_bytes(self, asset_id):
        return self.api(f"releases/assets/{asset_id}", raw=True)

    def upload(self, release_id, file):
        require(type(release_id) is int and file.name in (ALIAS, MANIFEST, SUMS), "Invalid asset destination")
        # Upload to the verified numeric release ID, not whichever release
        # happens to resolve by tag during a concurrent change. No clobber.
        self.run(["api", "--hostname", "github.com", "--method", "POST",
                  f"https://uploads.github.com/{API}/releases/{release_id}/assets?name={file.name}",
                  "-H", "Content-Type: application/octet-stream", "--input", str(file)])

    def compare(self, older, newer):
        return self.api(f"compare/{older}...{newer}?per_page=1")["status"]

    def publish(self, release_id, latest):
        return self.api(f"releases/{release_id}", "PATCH",
                        {"draft": False, "make_latest": "true" if latest else "false"})


def versioned_tag(sha):
    require(isinstance(sha, str) and re.fullmatch(r"[a-f0-9]{40}", sha), "Invalid native source SHA")
    return "native-ios-" + sha


def check_tag(github, tag, sha, create=False):
    obj = github.tag(tag)
    if obj is None and create:
        github.create_tag(tag, sha)
        obj = github.tag(tag)
    # This workflow creates lightweight commit refs; unknown/annotated tags
    # are not rewritten. A different target is a hard stop, not a force-tag.
    require(obj is not None and obj["type"] == "commit" and obj["sha"] == sha,
            "Existing native release tag does not point to exact source")


def current_alias(manifest, files):
    require(public_bytes(RAW + MANIFEST, 64 * 1024) == files[MANIFEST],
            "Public native manifest advanced; refusing release publication")
    require(digest(public_bytes(RAW + ALIAS, MAX_IPA)) == manifest["sha256"],
            "Public native IPA advanced; refusing release publication")


def release_files(directory, expected_sha):
    manifest_blob = read(directory / MANIFEST, 64 * 1024)
    manifest = json.loads(manifest_blob)
    sha = manifest["source_sha"]
    versioned_tag(sha)
    versioned_tag(manifest["previous_source_sha"])
    require(sha == expected_sha and manifest["alias"] == ALIAS
            and manifest["qualification"] == QUALIFICATION
            and manifest.get("build", {}).get("HighwayNativeSourceRevision") == sha
            and manifest.get("build", {}).get("CFBundleIconName") == "AppIcon"
            and re.fullmatch(r"[0-9a-f]{64}", manifest.get("build", {}).get("AppIconAssetsSHA256", "")) is not None
            and manifest["bundle_id"] == "io.github.triple6xseven.highway.nativeprototype"
            and manifest["minimum_ios"] == "16.0" and manifest["signed"] is False,
            "Release manifest source, scope or identity mismatch")
    require(manifest["versioned_file"] == f"Highway-Native-Lab-Practice-{sha}-unsigned.ipa",
            "Unexpected immutable IPA name")
    require(re.fullmatch(r"https://github\.com/triple6xseven/highway/actions/runs/[0-9]+/attempts/[0-9]+", manifest["ci"]),
            "Unexpected qualification receipt")
    ipa = read(directory / ALIAS, MAX_IPA)
    require(digest(ipa) == manifest["sha256"] and len(ipa) == manifest["bytes"]
            and read(directory / manifest["versioned_file"], MAX_IPA) == ipa, "Qualified IPA/manifest mismatch")
    sums = f"{digest(ipa)}  {ALIAS}\n{digest(manifest_blob)}  {MANIFEST}\n".encode()
    return manifest, {ALIAS: ipa, MANIFEST: manifest_blob, SUMS: sums}


def release_identity(manifest, files):
    sha = manifest["source_sha"]
    tag = versioned_tag(sha)
    body = (
        f"Unsigned restricted Native Lab, source `{sha}`.\n\n"
        f"Qualification: {manifest['ci']}\n\n"
        f"IPA SHA-256: `{manifest['sha256']}`\n\n"
        f"Manifest SHA-256: `{digest(files[MANIFEST])}`\n\n"
        "iOS 16+, arm64, personal signing required. Reverse/crest parity, actual host Metal, "
        "arm64 build, compiled native AppIcon, bounded local diagnostics and actual Release simulator practice controls qualified. "
        "Physical iPhone launch, performance and endpoint clearance are not verified. "
        "Not the full bundled game or online parity.\n"
    )
    return tag, f"Highway Native Lab — unsigned practice ({sha[:12]})", body


def check_release(release, tag, name, body):
    require(release["tag_name"] == tag and release["name"] == name
            and release["body"] == body and release["prerelease"] is False
            and type(release["id"]) is int and type(release["draft"]) is bool
            and (release["draft"] or release["html_url"] == f"{WEB}/tag/{tag}"),
            "Existing release is not this exact publication receipt; refusing to edit")


def verify_assets(github, release, tag, files, allow_missing):
    assets = github.assets(release["id"])
    mapped = {a["name"]: a for a in assets}
    require(len(mapped) == len(assets) and set(mapped) <= set(files), "Unexpected or duplicate release asset")
    for name, asset in mapped.items():
        blob = files[name]
        require(type(asset["id"]) is int and asset["state"] == "uploaded"
                and asset["size"] == len(blob)
                and asset.get("digest") in (None, "sha256:" + digest(blob))
                and (release["draft"] or asset["browser_download_url"] == f"{WEB}/download/{tag}/{name}")
                and github.asset_bytes(asset["id"]) == blob,
                "Existing release asset mismatch; no clobber or deletion")
    missing = set(files) - set(mapped)
    require(allow_missing or not missing, "Published release missing required asset")
    return missing


def safe_latest(github, manifest, tag):
    # GitHub's Latest label is repository-wide. Never displace an unrelated
    # release (including a concurrent draft) or a newer/unordered native source.
    releases = github.releases()
    for release in releases:
        other = release["tag_name"]
        if other == tag:
            continue
        match = re.fullmatch(r"native-ios-([a-f0-9]{40})", other)
        if not match or release["draft"]:
            return False
        sha = match.group(1)
        obj = github.tag(other)
        if not obj or obj.get("type") != "commit" or obj.get("sha") != sha:
            return False
        relation = github.compare(sha, manifest["source_sha"])
        if relation != "ahead" and not (relation == "diverged" and sha == manifest["previous_source_sha"]):
            return False
    # Comparisons may take time. If an independent release arrived during
    # them, conservatively decline the repository-wide latest label.
    def identities(rows):
        return sorted((r["id"], r["tag_name"], r["draft"]) for r in rows)
    return identities(github.releases()) == identities(releases)


def verify_public_release(tag, files):
    for attempt in range(12):
        try:
            for name, blob in files.items():
                require(public_bytes(f"{WEB}/download/{tag}/{name}", len(blob)) == blob,
                        "Canonical public release asset mismatch")
            return
        except (ValueError, OSError):
            if attempt == 11:
                raise
            time.sleep(10)


def publish_release(github, manifest, files, workspace):
    tag, name, body = release_identity(manifest, files)
    sha = manifest["source_sha"]
    current_alias(manifest, files)
    candidates = [r for r in github.releases() if r["tag_name"] == tag]
    require(len(candidates) <= 1, "Multiple releases for native tag")
    if candidates:
        release = candidates[0]
        check_release(release, tag, name, body)
        check_tag(github, tag, sha)
    else:
        check_tag(github, tag, sha, create=True)
        require(not any(r["tag_name"] == tag for r in github.releases()), "Release added concurrently")
        release = github.create_draft({
            "tag_name": tag, "target_commitish": sha, "name": name, "body": body,
            "draft": True, "prerelease": False, "make_latest": "false",
        })
    check_release(release, tag, name, body)
    missing = verify_assets(github, release, tag, files, allow_missing=release["draft"])
    if release["draft"]:
        for asset_name in sorted(missing):
            current = github.release(release["id"])
            check_release(current, tag, name, body)
            require(current["draft"], "Release changed concurrently")
            file = workspace / asset_name
            file.write_bytes(files[asset_name])
            github.upload(release["id"], file)
        # No public release or latest change until all uploaded bytes have been
        # read back. Re-read the exact receipt and tag before the single publish.
        verified = github.release(release["id"])
        check_release(verified, tag, name, body)
        require(verified["draft"], "Release changed concurrently")
        verify_assets(github, verified, tag, files, allow_missing=False)
        check_tag(github, tag, sha)
        current_alias(manifest, files)
        # Re-read release list immediately before changing only our own draft.
        # GitHub offers no global Latest compare-and-swap; independent external
        # releases are never patched, and a detected competing release is non-latest.
        latest = safe_latest(github, manifest, tag)
        last = github.release(release["id"])
        check_release(last, tag, name, body)
        require(last["draft"], "Release changed concurrently")
        # Inspect the latest release list again after the last draft identity
        # read, preventing an observed late competitor being marked over.
        if latest:
            latest = safe_latest(github, manifest, tag)
        release = github.publish(release["id"], latest)
    # A previous attempt can have published successfully before the CDN read.
    # Existing public releases are only verified, never altered or re-promoted.
    check_release(release, tag, name, body)
    require(release["draft"] is False, "Release still draft")
    verify_assets(github, release, tag, files, allow_missing=False)
    check_tag(github, tag, sha)
    verify_public_release(tag, files)
    return release["html_url"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--source", required=True)
    args = parser.parse_args()
    manifest, files = release_files(args.directory, args.source)
    with tempfile.TemporaryDirectory(prefix="highway-native-release-") as tmp:
        url = publish_release(GitHub(), manifest, files, Path(tmp))
    print(f"Verified public native iOS release: {url}")
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            summary.write(f"\n[Download the verified native iPhone IPA in GitHub Releases]({url})\n")


if __name__ == "__main__":
    main()
