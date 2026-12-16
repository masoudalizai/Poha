#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
device="${1:-}"
if [[ -z "$device" ]]; then
  device=$(xcrun devicectl list devices --quiet --json-output - | python3 -c '
import json, sys
phones = [d["hardwareProperties"]["udid"] for d in json.load(sys.stdin)["result"]["devices"]
          if d["hardwareProperties"].get("deviceType") == "iPhone"
          and d["connectionProperties"].get("transportType") == "wired"]
if len(phones) != 1:
    sys.exit("Connect one unlocked iPhone by USB or pass its UDID after npm run iphone --")
print(phones[0])')
fi
export POHA_BUNDLE_ID="${POHA_BUNDLE_ID:-com.masoudalizai.poha}"
exec python3 scripts/deploy-iphone.py "$device"
