#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
derived="$HOME/Library/Developer/Xcode/DerivedData/PohaUSB"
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
bundle="$POHA_BUNDLE_ID"
destination="Library/Application Support/.poha"
python3 scripts/prepare-poha.py
if [[ "${POHA_SKIP_BUILD:-0}" != 1 ]]; then
  bash scripts/build-iphone.sh "$device"
fi
xcrun devicectl device install app --device "$device" "$derived/Build/Products/Release-iphoneos/pwhh.app"
container=(--device "$device" --domain-type appDataContainer --domain-identifier "$bundle")
generator=$(cat .expo/poha-generator-path)
xcrun devicectl device copy to "${container[@]}" --source .expo/poha --destination "$destination"
xcrun devicectl device copy to "${container[@]}" --source "$generator" --destination "$destination/${generator##*/}"
xcrun devicectl device process launch --device "$device" "$bundle"
