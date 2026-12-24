#!/bin/bash
# Makes the app: android/build.sh <out.apk>. Wants dist/ built, the Android SDK
# in ANDROID_SDK_ROOT, and the signing key in KEYSTORE, KEY_ALIAS and KEY_PASS.
# No Gradle and no libraries: one activity, the page and the icon.
set -euo pipefail
cd "$(dirname "$0")"
OUT=$(realpath -m "${1:-../build/spenn-teater.apk}"); CODE=${VERSION_CODE:-1}
NAME=$(node -p "require('../package.json').version")
MIN=24; TARGET=35
SDK=${ANDROID_SDK_ROOT:-${ANDROID_HOME:?no Android SDK}}
TOOLS=$(ls -d "$SDK"/build-tools/3[5-9]* | sort -V | tail -1); JAR=$(ls -d "$SDK"/platforms/android-3[5-9]/android.jar | sort -V | head -1)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
test -s ../dist/main.js || { echo "Build the page first: npm run build"; exit 1; }
mkdir -p "$T/assets" "$T/classes" "$(dirname "$OUT")"; cp -r ../dist "$T/assets/www"
rm -f "$T"/assets/www/{viewer,scenetest}.*
"$TOOLS/aapt2" compile --dir res -o "$T/res.zip"
"$TOOLS/aapt2" link -o "$T/app.apk" -I "$JAR" --manifest AndroidManifest.xml -A "$T/assets" --min-sdk-version $MIN --target-sdk-version $TARGET --version-code "$CODE" --version-name "$NAME" "$T/res.zip"
javac -encoding UTF-8 -source 11 -target 11 -Xlint:-options -classpath "$JAR" -d "$T/classes" $(find src -name '*.java')
"$TOOLS/d8" --release --min-api $MIN --lib "$JAR" --output "$T" $(find "$T/classes" -name '*.class')
(cd "$T" && zip -q -j app.apk classes.dex)
"$TOOLS/zipalign" -f 4 "$T/app.apk" "$T/aligned.apk"
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass env:KEY_PASS --key-pass env:KEY_PASS --out "$OUT" "$T/aligned.apk"
"$TOOLS/apksigner" verify --print-certs "$OUT" | head -3
ls -la "$OUT"
