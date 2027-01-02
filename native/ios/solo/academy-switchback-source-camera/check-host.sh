#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);stage=$(realpath "$1");repo=$(realpath "$2");oracle=$(realpath "$3");out=$(realpath -m "$4")
[[ $(uname -s) == Linux && ! -e "$out" ]];mkdir "$out"
python3 -B "$here/materialize.py" --verify "$stage"
# Exact original source-only witness and old real Stage proof compiled into
# one host executable; entry wrappers only change argument selection.
prior="$repo/native/ios/solo/academy-switchback-private-stage/check-host.sh"
printf '%s  %s\n' 365b6a27866aea3ac9f29d709f0f0547f920bf0d90f77975c5dffcf735dec33c "$repo/native/ios/platform/input/binding/tests/ZxcSportTouchBindingChecks.swift" 08d0247d12925a85dc87e3c9035d3bbfbfb24c7ab48ede837b147ab7260b0756 "$repo/native/ios/platform/stage/tests/NativeStageCoordinatorChecks.swift" | sha256sum -c -
sed '/^@main$/d' "$repo/native/ios/platform/input/binding/tests/ZxcSportTouchBindingChecks.swift" > "$out/ExistingBindingChecks.swift"
sed '/^@main$/d' "$repo/native/ios/platform/stage/tests/NativeStageCoordinatorChecks.swift" > "$out/ExistingStageChecks.swift"
sed 's/^@main struct AcademySourceCameraChecks/struct AcademySourceCameraChecks/' "$here/AcademySourceCameraChecks.swift" > "$out/CameraChecks.swift"
sed 's/^@main @MainActor enum/@MainActor enum/; s/CommandLine.arguments\[1\]/CommandLine.arguments[2]/' "$here/AcademyStageSourceCameraHostChecks.swift" > "$out/StageChecks.swift"
cat > "$out/Combined.swift" <<'SWIFT'
@main @MainActor enum Combined {
    static func main()throws {try AcademySourceCameraChecks.main();try AcademyStageHostChecks.main()}
}
SWIFT
names_line=$(sed -n '/^names=(/p' "$prior");eval "$names_line"
flags_line=$(sed -n '/^flags=(/p' "$prior");eval "$flags_line"
files=();for n in "${names[@]}";do files+=("$stage/$n.swift");done
"${SWIFTC:-swiftc}" --version | tee "$out/compiler.txt"
"${SWIFTC:-swiftc}" -O -whole-module-optimization "${flags[@]}" -D HIGHWAY_NATIVE_ACADEMY_SOURCE_CAMERA -module-cache-path "$out/cache" "${files[@]}" "$stage/NativeAcademySourceCamera.swift" "$out/CameraChecks.swift" "$out/StageChecks.swift" "$out/Combined.swift" "$out/ExistingBindingChecks.swift" "$out/ExistingStageChecks.swift" -o "$out/check"
"$out/check" "$oracle" "$out/store" | tee "$out/actual-results.log"
