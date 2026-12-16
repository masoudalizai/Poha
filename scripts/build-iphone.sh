#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
derived="$HOME/Library/Developer/Xcode/DerivedData/PohaUSB"
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
export POHA_TEAM="${POHA_TEAM:-$(security find-certificate -c 'Apple Development' -p | openssl x509 -noout -subject -nameopt multiline | awk '/organizationalUnitName/ {print $NF; exit}')}"
: "${POHA_TEAM:?Select a signing team in Xcode and set POHA_TEAM}"
# Keep generated dependencies, Pods and signing inputs outside iCloud Drive.
stage="$HOME/Library/Caches/PohaUSB/project"
mkdir -p "$stage"
for folder in src UI assets native scripts; do
  mkdir -p "$stage/$folder"
  rsync -rt --delete "$folder/" "$stage/$folder/"
done
cp app.json app.config.js tsconfig.json metro.config.js global.css postcss.config.mjs nativewind-env.d.ts "$stage/"
cp package.json package-lock.json "$stage/"
cd "$stage"
if ! cmp -s package-lock.json .installed-lock || [[ ! -d node_modules/llama.rn/ios/rnllama.xcframework ]]; then
  npm ci --prefer-offline --no-audit --no-fund
  cp package-lock.json .installed-lock
fi
npx expo prebuild --platform ios --no-install
pod install --project-directory=ios
GEM_HOME="$(brew --prefix cocoapods)/libexec" "$(brew --prefix ruby)/bin/ruby" scripts/attach-tutor.rb
xcodebuild -workspace ios/pwhh.xcworkspace -scheme pwhh -configuration Release \
  -destination "platform=iOS,id=$1" -allowProvisioningUpdates \
  -derivedDataPath "$derived" -jobs 6 build
