#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
original_dir=$1;msl=$2;swift=$3
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
python3 "$here/prepare-candidate.py" "$msl" "$swift" "$original_dir/CityGroundContact.metalh" "$d/candidate"
"${SWIFTC:-swiftc}" -O -parse-as-library -swift-version 5 "$original_dir/CityGroundContact.swift" "$here/CityGroundAmbientReceiver.swift" "$here/HostChecks.swift" -o "$d/probe"
"$d/probe"
