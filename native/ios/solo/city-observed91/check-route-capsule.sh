#!/usr/bin/env bash
# Reconstruct all four exact original+observer source trajectories from
# compact RLE commands, without shipping 32.7MB generated traces.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
owner=$(realpath "${1:?original owner repository}"); modules=$(realpath "${2:?pinned Node node_modules}"); descriptor=$(realpath "${3:?observed91 descriptor}"); work=${4:?new workspace-backed directory}
[[ ! -e "$work" ]]; mkdir -p "$work"; work=$(realpath "$work")
[[ $(node --version) == v24.24.0 ]]
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:package-lock.json) == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
node -e 'if(require(process.argv[1]).version!=="0.187.0")process.exit(1)' "$modules/three/package.json"
python3 "$here/prepare-route-source.py" "$owner" "$work/source-pair"
ln -s "$modules" "$work/source-pair/node_modules"
node "$here/replay-route-capsule.mjs" "$work/source-pair" "$descriptor" "$here/Observed91RouteCommands.generated.json" "$work/tapes"
