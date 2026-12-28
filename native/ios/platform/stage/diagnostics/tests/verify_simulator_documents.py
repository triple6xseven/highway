#!/usr/bin/env python3
"""Independent, read-only gate for the actual synthetic Simulator export.

Pass the data and installed app containers discovered with simctl, not a
real user's device/container. Only read Documents/Highway-Native-Logs.json,
the installed app Info.plist and the bounded aggregate receipt log. Never
read private Application Support, unrelated saves, or print raw reports.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import plistlib
import re
import stat

BUNDLE = "io.github.triple6xseven.highway.nativeprototype"
NAME = "Highway-Native-Logs.json"
LIMIT = 257 * 1024
PHYSICS = "2bb35b1ea71b80acae63d5effbf8e616adc08274"
REPORT = set("""schemaVersion sourceRevision physicsReferenceRevision elapsedMs activeMs stopped
callbackGap ownerWork frameCounts inputCounts eventCounts scheduledTicks attemptedTicks committedTicks
peakObservedContacts recentEvents evictedEvents resources evictedResources maxPhysicalFootprintBytes
maxResidentBytes maxMetalAllocatedBytes resourceSamples""".split())
TIMING = set("samples over50Ms over100Ms over1024Ms maxMs p50UpperMs p95UpperMs p99UpperMs".split())
FRAME = set("baseline idle waiting advanced ignored interrupted terminal schedulerGap".split())
INPUT = set("""primarySequence beginGranted beginNoReceipt move ended cancelled lostCapture
allEnded layoutInvalidated staleOrIneligible surfaceInterrupted""".split())
EVENT = set("""captureStarted captureStopped schedulerStarted schedulerStopped
foreground background focusGained focusLost stageVisible stageHidden
recordedSelected practiceSelected practicePaused practiceRunning recordedPlaying recordedPaused recordedComplete
resumeAccepted resumeRefused restartAccepted restartRefused layoutCertified layoutRefused ownerUnavailable
clockInvalid clockReversed clockInterrupted schedulerGap stoppedReverse stoppedTakeoff stoppedComponent stoppedCommand stoppedPose
unavailableMetal invalidScene preparationFailed cleanupBlocked liveRendererFailed frozenRendererFailed memoryWarning
thermalNominal thermalFair thermalSerious thermalCritical thermalUnknown""".split())
RESOURCE = set("physicalFootprintBytes residentBytes metalAllocatedBytes thermal".split())
MARKER = re.compile(r"NATIVE_DIAGNOSTIC_(?:DOCUMENT_VERIFIED|UI_RECEIPT) ordinal=([12]) reports=(\d+) stopped=(\d+) bytes=(\d+) sha256=([0-9a-f]{64})(?![0-9a-f])")


def need(condition, why):
    if not condition:
        raise ValueError(why)


def read_regular(path, limit):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_CLOEXEC | os.O_NONBLOCK)
    with os.fdopen(fd, "rb") as stream:
        opened = os.fstat(stream.fileno())
        need(stat.S_ISREG(opened.st_mode) and 0 < opened.st_size <= limit, "bounded regular input")
        data = stream.read(limit + 1)
        current = path.lstat()
        need(len(data) == opened.st_size <= limit and
             (current.st_dev, current.st_ino, current.st_size) ==
             (opened.st_dev, opened.st_ino, opened.st_size), "exact reopened input")
    return data


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        need(key not in result, "duplicate JSON field")
        result[key] = value
    return result


def invalid_constant(_):
    raise ValueError("nonfinite JSON value")


def keys(value, expected):
    need(type(value) is dict and set(value) == expected, "typed schema/unknown field")


def uint(value):
    return type(value) is int and 0 <= value < 2**64


def counts(values, allowed):
    keys(values, allowed)
    need(all(uint(v) for v in values.values()), "bounded integer diagnostic counters")


def validate_report(report, stamp):
    keys(report, REPORT)
    need(type(report["schemaVersion"]) is int and report["schemaVersion"] == 1 and report["stopped"] is True,
         "two actual stopped typed captures")
    need(report["sourceRevision"] == stamp and report["physicsReferenceRevision"] == PHYSICS,
         "installed app source stamp / historical physics reference")
    for field in ("elapsedMs", "activeMs", "scheduledTicks", "attemptedTicks", "committedTicks",
                  "peakObservedContacts", "evictedEvents", "evictedResources", "resourceSamples"):
        need(uint(report[field]), "unsigned report bound")
    need(report["activeMs"] <= report["elapsedMs"] <= 86400000 and
         report["committedTicks"] <= report["attemptedTicks"] <= report["scheduledTicks"] and
         report["peakObservedContacts"] <= 8, "timing/physics/contact bounds")
    counts(report["frameCounts"], FRAME)
    counts(report["inputCounts"], INPUT)
    counts(report["eventCounts"], EVENT)
    need(report["eventCounts"]["captureStarted"] == report["eventCounts"]["captureStopped"] == 1,
         "genuine start and stop counts")
    for field in ("callbackGap", "ownerWork"):
        summary = report[field]
        keys(summary, TIMING)
        for key in ("samples", "over50Ms", "over100Ms", "over1024Ms"):
            need(uint(summary[key]), "actual timing counter")
        need(summary["over1024Ms"] <= summary["over100Ms"] <= summary["over50Ms"] <= summary["samples"],
             "timing threshold counts")
        for key in ("maxMs", "p50UpperMs", "p95UpperMs", "p99UpperMs"):
            v = summary[key]
            need(v is None or (type(v) in (float, int) and math.isfinite(v) and v >= 0), "null or bounded finite timing")
    for field in ("maxPhysicalFootprintBytes", "maxResidentBytes", "maxMetalAllocatedBytes"):
        need(report[field] is None or uint(report[field]), "nullable sampled resource")
    events, resources = report["recentEvents"], report["resources"]
    need(type(events) is list and len(events) <= 96 and type(resources) is list and len(resources) <= 64,
         "bounded recent diagnostic rows")
    for row in events:
        keys(row, {"atMs", "kind"})
        need(uint(row["atMs"]) and row["atMs"] <= report["elapsedMs"] and row["kind"] in EVENT,
             "typed event row")
    for row in resources:
        keys(row, {"atMs", "reading"})
        need(uint(row["atMs"]) and row["atMs"] <= report["elapsedMs"], "resource row time")
        keys(row["reading"], RESOURCE)
        for key in RESOURCE - {"thermal"}:
            need(row["reading"][key] is None or uint(row["reading"][key]), "nullable resource bytes")
        need(row["reading"]["thermal"] in (None, "nominal", "fair", "serious", "critical"), "fixed thermal category")


def verify(data_container, app_bundle, receipt_log, source):
    need(re.fullmatch(r"[0-9a-f]{40}", source), "exact reviewed workflow source")
    info = plistlib.loads(read_regular(app_bundle / "Info.plist", 1024 * 1024))
    need(info.get("CFBundleIdentifier") == BUNDLE and info.get("CFBundleSupportedPlatforms") == ["iPhoneSimulator"],
         "actual installed Simulator app, not physical-device container")
    need(info.get("UIFileSharingEnabled") is True and info.get("LSSupportsOpeningDocumentsInPlace") is True,
         "actual installed restricted practice Files flags")
    stamp = info.get("HighwayNativeSourceRevision")
    need(stamp is None or stamp == source, "actual simulator stamp must agree with exact workflow checkout")
    documents = data_container / "Documents"
    need(not documents.is_symlink() and documents.is_dir(), "actual simulator Documents")
    need(sorted(entry.name for entry in documents.iterdir()) == [NAME], "only deliberate exported JSON in clean simulator Documents")
    data = read_regular(documents / NAME, LIMIT)
    archive = json.loads(data, object_pairs_hook=unique_object, parse_constant=invalid_constant)
    keys(archive, {"schemaVersion", "reports"})
    need(type(archive["schemaVersion"]) is int and archive["schemaVersion"] == 1 and
         type(archive["reports"]) is list and len(archive["reports"]) == 2, "two actual archive reports")
    for report in archive["reports"]:
        validate_report(report, stamp)
    markers = dict()
    for ordinal, reports, stopped, count, sha in MARKER.findall(read_regular(receipt_log, 4*1024*1024).decode("utf-8")):
        ordinal = int(ordinal)
        receipt = (int(reports), int(stopped), int(count), sha)
        need(ordinal not in markers or markers[ordinal] == receipt, "conflicting actual export receipts")
        markers[ordinal] = receipt
    need(set(markers) == {1, 2}, "two real export receipt markers")
    first, second = markers[1], markers[2]
    need(1 <= first[1] <= first[0] <= 2 and 0 < first[2] <= LIMIT and first[3] != second[3],
         "distinct first actual verified archive")
    digest = hashlib.sha256(data).hexdigest()
    need(second == (2, 2, len(data), digest), "exact actual Documents bytes and verified receipt SHA-256")
    return digest, len(data), stamp


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("data_container", type=Path)
    parser.add_argument("installed_app", type=Path)
    parser.add_argument("aggregate_receipt_log", type=Path)
    parser.add_argument("--source", required=True)
    args = parser.parse_args()
    digest, count, stamp = verify(args.data_container, args.installed_app, args.aggregate_receipt_log, args.source)
    # No raw report contents, user/private paths or private journals.
    print(f"NATIVE_SIMULATOR_DOCUMENTS_VERIFIED reports=2 stopped=2 bytes={count} sha256={digest} "
          f"workflow_source={args.source} embedded_source={stamp or 'unstamped-simulator'}")
