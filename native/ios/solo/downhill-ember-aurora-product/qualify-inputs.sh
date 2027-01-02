#!/usr/bin/env bash
set -euo pipefail
lane=native/ios/solo/downhill-ember-aurora-product
# Exact source-only dual parent, and exact old #82 actual host and actual Intel Metal; no Build69 IPA required.
for pair in 53281755426:f94d5e864c8f7a58cfd644943b546ace52573a73 53280421526:e485482ddcb153bd059ec31437873683d6684bd1 53281397957:a42b2c40d4bd25c36e2855d0bbe72d66a037689f;do
 data=$(gh api "repos/${GITHUB_REPOSITORY}/actions/runs/${pair%%:*}")
 [[ $(jq -r .head_sha <<<"$data") == "${pair#*:}" && $(jq -r .status <<<"$data") == completed && $(jq -r .conclusion <<<"$data") == success ]]
done
python3 -B - <<'PY'
import json,subprocess,os
repo=os.environ['GITHUB_REPOSITORY'];assert repo.lower()=='triple6xseven/highway'
for aid,run,rev,digest,name in [
 (18459432190,53281755426,'f94d5e864c8f7a58cfd644943b546ace52573a73','997308f12a52854ecbec4abad02806bc95c4a9840b733e45b4a994162666aa47','highway-native-ember-aurora-frozen-original-fixtures'),
 (18459740910,53281755426,'f94d5e864c8f7a58cfd644943b546ace52573a73','39cbed2b18751bbf20c72aa0d273de5f2fb15aca19c5c83753716f73501a3375','highway-native-ember-aurora-source-physics-qualification'),
 (18460010597,53281755426,'f94d5e864c8f7a58cfd644943b546ace52573a73','019174491baf27a36945a7cdad74cfc160b6f1b20ffc21ed1e3afe9925bac639','highway-native-ember-aurora-actual-metal-environment'),
 (18458717089,53280421526,'e485482ddcb153bd059ec31437873683d6684bd1','63b03a4bf35d7b2e3bbcf8e602872dfdec1d5fb2a5965f16b08108f9e64ba390','highway-native-build69-host-proof'),
 (18458906102,53280421526,'e485482ddcb153bd059ec31437873683d6684bd1','a9f074c0f278e0f8a1666c69bc6f5bb9c3bc78d721995655a882a19928900846','highway-native-orchard-build69-frozen-pair-pb'),
 (18458214193,53281397957,'a42b2c40d4bd25c36e2855d0bbe72d66a037689f','6ee474d6ebf464bd084087e99e35fefb5d0da43da84ff7e02ca8e518cb4cec0c','highway-native-build69-metal-proof')]:
 a=json.loads(subprocess.check_output(['gh','api',f'repos/{repo}/actions/artifacts/{aid}']));assert a['id']==aid and a['name']==name and a['expired'] is False and a['digest']=='sha256:'+digest and a['workflow_run']['id']==run and a['workflow_run']['head_sha']==rev,(aid,name)
print('EIGHT_ROUTE_EXACT_HISTORICAL_INPUT_ARTIFACTS_PASS')
PY
