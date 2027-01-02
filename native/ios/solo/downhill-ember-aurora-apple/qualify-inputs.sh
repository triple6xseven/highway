#!/usr/bin/env bash
set -euo pipefail
# Exact already-qualified #88 host, #83 native/real environment, #82 original six actual stock/ghost and #79 old fixture source.
for pair in 53286236953:4c6b1a04c1a13cef8e2179d723d900e117f16832 53281755426:f94d5e864c8f7a58cfd644943b546ace52573a73 53280421526:e485482ddcb153bd059ec31437873683d6684bd1 53281397957:a42b2c40d4bd25c36e2855d0bbe72d66a037689f 53271416793:3810e95128768cb9dd1596375a3c940cc8075756;do
 data=$(gh api "repos/${GITHUB_REPOSITORY}/actions/runs/${pair%%:*}")
 [[ $(jq -r .head_sha <<<"$data") == "${pair#*:}" && $(jq -r .status <<<"$data") == completed && $(jq -r .conclusion <<<"$data") == success ]]
done
python3 -B - <<'PY'
import json,subprocess,os
repo=os.environ['GITHUB_REPOSITORY'];assert repo.lower()=='triple6xseven/highway'
for aid,run,rev,digest,name in [
 (18461471925,53286236953,'4c6b1a04c1a13cef8e2179d723d900e117f16832','784a09c088a2d57ade74768c4457bfdfcc1d9381f7cd2ce45a1b29f1fec2707e','highway-native-eight-route-product-host-proof'),
 (18461491914,53286236953,'4c6b1a04c1a13cef8e2179d723d900e117f16832','f37106331a3aab2ec0e5590269d7af3bb282d2bfe4f2e469ec2457beecaf353b','highway-native-eight-route-original-practice-pb'),
 (18459432190,53281755426,'f94d5e864c8f7a58cfd644943b546ace52573a73','997308f12a52854ecbec4abad02806bc95c4a9840b733e45b4a994162666aa47','highway-native-ember-aurora-frozen-original-fixtures'),
 (18459740910,53281755426,'f94d5e864c8f7a58cfd644943b546ace52573a73','39cbed2b18751bbf20c72aa0d273de5f2fb15aca19c5c83753716f73501a3375','highway-native-ember-aurora-source-physics-qualification'),
 (18460010597,53281755426,'f94d5e864c8f7a58cfd644943b546ace52573a73','019174491baf27a36945a7cdad74cfc160b6f1b20ffc21ed1e3afe9925bac639','highway-native-ember-aurora-actual-metal-environment'),
 (18458906102,53280421526,'e485482ddcb153bd059ec31437873683d6684bd1','a9f074c0f278e0f8a1666c69bc6f5bb9c3bc78d721995655a882a19928900846','highway-native-orchard-build69-frozen-pair-pb'),
 (18458214193,53281397957,'a42b2c40d4bd25c36e2855d0bbe72d66a037689f','6ee474d6ebf464bd084087e99e35fefb5d0da43da84ff7e02ca8e518cb4cec0c','highway-native-build69-metal-proof'),
 (18455101673,53271416793,'3810e95128768cb9dd1596375a3c940cc8075756','5584ad9c7eb4413bf6b41d29a1a971fa020e4669ddc0b13b25fb2f720f4e76d4','highway-native-attack-ghost-host-proof')]:
 a=json.loads(subprocess.check_output(['gh','api',f'repos/{repo}/actions/artifacts/{aid}']));assert a['id']==aid and a['name']==name and a['expired'] is False and a['digest']=='sha256:'+digest and a['workflow_run']['id']==run and a['workflow_run']['head_sha']==rev,(aid,name)
print('EIGHT_ROUTE_APPLE_EXACT_PRIOR_ARTIFACTS_PASS')
PY
