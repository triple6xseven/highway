#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);repo=$(realpath "$1");stage=$(realpath "$2");orchard=$(realpath "$3");pairs=$(realpath "$4");violet=$(realpath "$5");prior68=$(realpath "$6");out=$(realpath -m "$7")
[[ $(uname -s) == Linux && ! -e "$out" && "$out/" != "$stage/"* ]]
python3 -B "$here/materialize.py" --verify "$stage"
python3 -B "$here/verify-source.py" "$repo"
mkdir -p "$out"
git -C "$repo" fetch --no-tags --depth=1 origin 2bb35b1ea71b80acae63d5effbf8e616adc08274
lane="$repo/native/ios/solo"
node --max-old-space-size=4096 "$lane/downhill-mountain-trials-source/generate-original.mjs" "$repo" "$out/original-trials"
python3 -B "$lane/downhill-mountain-trials-source/verify-fixtures.py" "$out/original-trials"
node "$lane/downhill-attack-ghost-product/generate-grouped.mjs" "$repo" "$out/original-trials" "$out/old-grouped.bin"
bash "$lane/downhill-orchard-product/check-host.sh" "$stage" "$out/original-trials" "$orchard/trials" "$pairs/orchard-grouped" "$violet/pb.json" "$pairs/orchard-pb/practice-pb.json" "$pairs/orchard-pb/practice-pb-negatives.json" "$out/old-grouped.bin" "$out/old-host"
python3 -B "$here/verify-old-regressions.py" "$repo" "$out/old-host" "$prior68/HOST-RECEIPT.json" "$stage"
