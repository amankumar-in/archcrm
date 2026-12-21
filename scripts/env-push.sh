#!/usr/bin/env bash
# Send one app's production settings from its env file to Coolify, then redeploy it.
#   scripts/env-push.sh api      # api/.env.production → archcrm-api
#   scripts/env-push.sh web | admin
# The env files on this Mac are the source of truth; Coolify only gets copies. Values are never printed.
set -euo pipefail
app="${1:?usage: env-push.sh api|web|admin}"
case "$app" in
  api) uuid=amxdh1mokxw5r3vipz7sgmy7 ;;
  web) uuid=zyiq5lyelawtattpjtr0kb64 ;;
  admin) uuid=2yzcsjw3zl6pycgcfbybu9ef ;;
  *) echo "unknown app $app" >&2; exit 1 ;;
esac
file="$(dirname "$0")/../$app/.env.production"
: "${COOLIFY_URL:?COOLIFY_URL missing (in ~/.config/secrets.env)}" "${COOLIFY_API_TOKEN:?COOLIFY_API_TOKEN missing}"
python3 - "$file" "$uuid" <<'PY'
import json, os, sys, urllib.request
path, uuid = sys.argv[1], sys.argv[2]
base, tok = os.environ['COOLIFY_URL'], os.environ['COOLIFY_API_TOKEN']
pairs = {}
for line in open(path):
    line = line.rstrip('\n')
    if not line or line.lstrip().startswith('#') or '=' not in line:
        continue
    k, v = line.split('=', 1)
    pairs[k.strip()] = v.replace('\\n', '\n')
data = [{'key': k, 'value': v, 'is_preview': False} for k, v in pairs.items()]
req = urllib.request.Request(f"{base}/api/v1/applications/{uuid}/envs/bulk", data=json.dumps({'data': data}).encode(), headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'}, method='PATCH')
print('updated', len(data), 'settings:', urllib.request.urlopen(req).status)
req = urllib.request.Request(f"{base}/api/v1/deploy?uuid={uuid}", headers={'Authorization': 'Bearer ' + tok}, method='POST')
print('redeploy:', urllib.request.urlopen(req).status)
PY
