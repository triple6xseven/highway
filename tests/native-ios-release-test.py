#!/usr/bin/env python3
"""Hermetic release workflow checks; no credentials, uploads or native runtime."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

SPEC = importlib.util.spec_from_file_location(
    "native_release", Path(__file__).resolve().parents[1] / "scripts/publish-native-release.py"
)
R = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(R)


class FakeGitHub:
    def __init__(self):
        self.tags = {}
        self.rows = {}
        self.blobs = {}
        self.writes = []
        self.reads = []
        self.relations = {}

    def tag(self, tag):
        return self.tags.get(tag)

    def create_tag(self, tag, sha):
        assert tag not in self.tags
        self.tags[tag] = {"type": "commit", "sha": sha}
        self.writes.append(("tag", tag))

    def releases(self):
        return copy.deepcopy(list(self.rows.values()))

    def create_draft(self, body):
        rid = max(self.rows, default=0) + 1
        self.rows[rid] = {**body, "id": rid, "html_url": R.WEB + "/tag/untagged-fixture", "assets": []}
        self.writes.append(("draft", rid))
        return self.release(rid)

    def release(self, rid):
        return copy.deepcopy(self.rows[rid])

    def assets(self, rid):
        return copy.deepcopy(self.rows[rid]["assets"])

    def asset_bytes(self, aid):
        self.reads.append(aid)
        return self.blobs[aid]

    def upload(self, rid, file):
        assert self.rows[rid]["draft"]
        assert file.name not in [a["name"] for a in self.rows[rid]["assets"]]
        aid = max(self.blobs, default=0) + 1
        blob = self.blobs[aid] = file.read_bytes()
        self.rows[rid]["assets"].append({
            "id": aid, "name": file.name, "size": len(blob), "state": "uploaded",
            "digest": "sha256:" + R.digest(blob), "browser_download_url": "draft-url",
        })
        self.writes.append(("asset", rid, file.name))

    def compare(self, older, newer):
        return self.relations.get((older, newer), "diverged")

    def publish(self, rid, latest):
        row = self.rows[rid]
        assert row["draft"]
        assert {a["id"] for a in row["assets"]} <= set(self.reads), "Publish before actual asset readback"
        row["draft"] = False
        row["html_url"] = f"{R.WEB}/tag/{row['tag_name']}"
        for a in row["assets"]:
            a["browser_download_url"] = f"{R.WEB}/download/{row['tag_name']}/{a['name']}"
        self.writes.append(("publish", rid, latest))
        return self.release(rid)


class NativeReleaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.sha = "a" * 40
        self.prior = "b" * 40
        blob = b"synthetic qualified IPA bytes"
        self.manifest = {
            "source_sha": self.sha, "previous_source_sha": self.prior,
            "alias": R.ALIAS, "sha256": R.digest(blob), "bytes": len(blob),
            "versioned_file": f"Highway-Native-Lab-Practice-{self.sha}-unsigned.ipa",
            "qualification": R.QUALIFICATION, "bundle_id": "io.github.triple6xseven.highway.nativeprototype",
            "minimum_ios": "16.0", "signed": False,
            "build": {"HighwayNativeSourceRevision": self.sha, "CFBundleIconName": "AppIcon", "AppIconAssetsSHA256": "d" * 64},
            "ci": "https://github.com/triple6xseven/highway/actions/runs/123/attempts/1",
        }
        (self.dir / R.MANIFEST).write_text(json.dumps(self.manifest))
        (self.dir / R.ALIAS).write_bytes(blob)
        (self.dir / self.manifest["versioned_file"]).write_bytes(blob)
        self.manifest, self.files = R.release_files(self.dir, self.sha)
        self.tag, self.name, self.body = R.release_identity(self.manifest, self.files)
        self.github = FakeGitHub()
        self.public = mock.patch.object(R, "public_bytes", side_effect=self.fetch)
        self.public.start()
        self.addCleanup(self.public.stop)

    def fetch(self, url, limit):
        if url.startswith(R.RAW):
            return self.files[url.removeprefix(R.RAW)]
        for row in self.github.rows.values():
            if row["draft"]:
                continue
            for asset in row["assets"]:
                if asset["browser_download_url"] == url:
                    return self.github.blobs[asset["id"]]
        raise OSError("Not public")

    def publish(self):
        return R.publish_release(self.github, self.manifest, self.files, self.dir)

    def draft(self):
        self.github.create_tag(self.tag, self.sha)
        return self.github.create_draft({
            "tag_name": self.tag, "target_commitish": self.sha, "name": self.name,
            "body": self.body, "draft": True, "prerelease": False,
        })

    def test_exact_release_and_idempotent_public_retry(self):
        self.assertEqual(self.publish(), f"{R.WEB}/tag/{self.tag}")
        history = self.github.writes.copy()
        self.assertEqual(history[-1], ("publish", 1, True))
        self.assertEqual({a["name"] for a in self.github.assets(1)}, set(self.files))
        self.assertEqual(self.github.tags[self.tag]["sha"], self.sha)
        self.assertEqual(self.publish(), f"{R.WEB}/tag/{self.tag}")
        self.assertEqual(self.github.writes, history)

    def test_partial_draft_reuses_verified_asset_only(self):
        release = self.draft()
        self.github.upload(release["id"], self.dir / R.ALIAS)
        self.publish()
        uploads = [w for w in self.github.writes if w[0] == "asset"]
        self.assertEqual(len(uploads), 3)
        self.assertEqual(sum(w[-1] == R.ALIAS for w in uploads), 1)

    def test_wrong_tag_foreign_release_and_asset_never_overwritten(self):
        self.github.tags[self.tag] = {"type": "commit", "sha": self.prior}
        with self.assertRaisesRegex(ValueError, "tag does not point"):
            self.publish()
        self.assertEqual(self.github.writes, [])
        self.github.tags.clear()
        self.github.rows[1] = {
            "tag_name": self.tag, "name": "Foreign draft", "body": "not the same",
            "draft": True, "prerelease": False, "id": 1, "assets": [],
        }
        with self.assertRaisesRegex(ValueError, "not this exact"):
            self.publish()
        self.assertEqual(self.github.writes, [])  # do not even add tag for a foreign draft
        self.github.rows.clear()
        row = self.draft()
        (self.dir / R.ALIAS).write_bytes(b"wrong bytes")
        self.github.upload(row["id"], self.dir / R.ALIAS)
        baseline = copy.deepcopy(self.github.writes)
        with self.assertRaisesRegex(ValueError, "asset mismatch"):
            self.publish()
        self.assertEqual(self.github.writes, baseline)

    def test_readback_corruption_even_with_matching_metadata_blocks_publish(self):
        row = self.draft()
        self.github.upload(row["id"], self.dir / R.ALIAS)
        asset = self.github.rows[row["id"]]["assets"][0]
        self.github.blobs[asset["id"]] = b"wrong bytes, metadata unchanged"
        with self.assertRaisesRegex(ValueError, "asset mismatch"):
            self.publish()
        self.assertTrue(self.github.rows[row["id"]]["draft"])

    def test_late_unrelated_release_never_displaced(self):
        real_list = self.github.releases

        def late():
            # Insert unrelated release only after exact draft assets have been
            # written. The final list check must see it.
            if len(self.github.blobs) == 3:
                self.github.rows[99] = {"tag_name": "web-v2", "id": 99, "draft": False}
            return real_list()

        with mock.patch.object(self.github, "releases", side_effect=late):
            self.publish()
        self.assertEqual(self.github.writes[-1], ("publish", 1, False))
        self.assertEqual(self.github.rows[99], {"tag_name": "web-v2", "id": 99, "draft": False})

    def test_latest_guard_descendant_prior_and_unordered_native(self):
        tag = R.versioned_tag(self.prior)
        self.github.tags[tag] = {"type": "commit", "sha": self.prior}
        self.github.rows[99] = {"tag_name": tag, "id": 99, "draft": False}
        self.github.relations[(self.prior, self.sha)] = "ahead"
        self.assertTrue(R.safe_latest(self.github, self.manifest, self.tag))
        self.github.relations[(self.prior, self.sha)] = "behind"
        self.assertFalse(R.safe_latest(self.github, self.manifest, self.tag))
        self.github.relations[(self.prior, self.sha)] = "diverged"
        self.assertTrue(R.safe_latest(self.github, self.manifest, self.tag))
        self.github.rows[99]["tag_name"] = "native-ios-" + "c" * 40
        self.assertFalse(R.safe_latest(self.github, self.manifest, self.tag))

    def test_latest_guard_rechecks_competitor_during_source_compare(self):
        tag = R.versioned_tag(self.prior)
        self.github.tags[tag] = {"type": "commit", "sha": self.prior}
        self.github.rows[99] = {"tag_name": tag, "id": 99, "draft": False}

        def late_comparison(old, new):
            self.github.rows[100] = {"tag_name": "web-new", "id": 100, "draft": False}
            return "ahead"

        with mock.patch.object(self.github, "compare", side_effect=late_comparison):
            self.assertFalse(R.safe_latest(self.github, self.manifest, self.tag))

    def test_public_failure_retries_without_changing_published_release(self):
        with mock.patch.object(R, "verify_public_release", side_effect=ValueError("CDN wait")):
            with self.assertRaisesRegex(ValueError, "CDN wait"):
                self.publish()
        history = self.github.writes.copy()
        self.assertFalse(self.github.rows[1]["draft"])
        self.publish()
        self.assertEqual(self.github.writes, history)

    def test_alias_changes_before_draft_publication(self):
        original_read = self.fetch

        def late_alias(url, limit):
            if len(self.github.blobs) == 3 and url == R.RAW + R.MANIFEST:
                return b"new manifest"
            return original_read(url, limit)

        with mock.patch.object(R, "public_bytes", side_effect=late_alias):
            with self.assertRaisesRegex(ValueError, "manifest advanced"):
                self.publish()
        self.assertTrue(self.github.rows[1]["draft"])
        self.assertFalse(any(w[0] == "publish" for w in self.github.writes))

    def test_local_manifest_and_immutable_bytes_before_api(self):
        with self.assertRaisesRegex(ValueError, "scope or identity"):
            R.release_files(self.dir, self.prior)
        (self.dir / self.manifest["versioned_file"]).write_bytes(b"different")
        with self.assertRaisesRegex(ValueError, "IPA/manifest mismatch"):
            R.release_files(self.dir, self.sha)

    def test_release_refuses_missing_or_wrong_diagnostic_provenance(self):
        path = self.dir / R.MANIFEST
        original = json.loads(path.read_bytes())
        for build in ({}, {**original["build"], "HighwayNativeSourceRevision": self.prior},
                      {**original["build"], "CFBundleIconName": "Wrong"},
                      {**original["build"], "AppIconAssetsSHA256": "invalid"}):
            with self.subTest(build=build):
                path.write_text(json.dumps({**original, "build": build}))
                with self.assertRaisesRegex(ValueError, "scope or identity"):
                    R.release_files(self.dir, self.sha)
                self.assertEqual(self.github.writes, [])
        path.write_text(json.dumps(original))
        R.release_files(self.dir, self.sha)

    def test_published_release_missing_asset_is_not_repaired(self):
        self.publish()
        self.github.rows[1]["assets"].pop()
        history = self.github.writes.copy()
        with self.assertRaisesRegex(ValueError, "missing required asset"):
            self.publish()
        self.assertEqual(self.github.writes, history)

    def test_cli_upload_targets_release_id_and_not_tag(self):
        github = R.GitHub()
        with mock.patch.object(github, "run") as call:
            github.upload(42, self.dir / R.ALIAS)
            args = call.call_args.args[0]
            self.assertIn(f"https://uploads.github.com/{R.API}/releases/42/assets?name={R.ALIAS}", args)
            self.assertNotIn("--clobber", args)


if __name__ == "__main__":
    unittest.main()
