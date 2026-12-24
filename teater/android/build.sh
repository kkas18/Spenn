#!/bin/bash
# Makes the app: android/build.sh <out.apk> [out.aab]. Wants dist/ built, the
# Android SDK in ANDROID_SDK_ROOT, and the signing key in KEYSTORE, KEY_ALIAS and
# KEY_PASS. No Gradle and no libraries: one activity, the page and the icon.
#
# The .apk is what one puts on a phone. The .aab is the same app as Google Play
# wants it. That takes BUNDLETOOL (github.com/google/bundletool, the jar), and
# next to it comes <out>.from-bundle.apk: what a phone gets from the shop.
set -euo pipefail
cd "$(dirname "$0")"
OUT=$(realpath -m "${1:-../build/spenn-teater.apk}"); AAB=${2:+$(realpath -m "$2")}; CODE=${VERSION_CODE:-1}
NAME=$(node -p "require('../package.json').version")
MIN=24; TARGET=36
SDK=${ANDROID_SDK_ROOT:-${ANDROID_HOME:?no Android SDK}}
TOOLS=$(ls -d "$SDK"/build-tools/3[5-9]* | sort -V | tail -1); JAR=$(ls -d "$SDK"/platforms/android-$TARGET*/android.jar | sort -V | head -1)
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
test -s ../dist/main.js || { echo "Build the page first: npm run build"; exit 1; }
mkdir -p "$T/assets" "$T/classes" "$(dirname "$OUT")"; cp -r ../dist "$T/assets/www"
rm -f "$T"/assets/www/{viewer,scenetest}.*

"$TOOLS/aapt2" compile --dir res -o "$T/res.zip"
link() { "$TOOLS/aapt2" link "$@" -I "$JAR" --manifest AndroidManifest.xml -A "$T/assets" --min-sdk-version $MIN --target-sdk-version $TARGET --version-code "$CODE" --version-name "$NAME" "$T/res.zip"; }
javac -encoding UTF-8 -source 11 -target 11 -Xlint:-options -classpath "$JAR" -d "$T/classes" $(find src -name '*.java')
"$TOOLS/d8" --release --min-api $MIN --lib "$JAR" --output "$T" $(find "$T/classes" -name '*.class')

link -o "$T/app.apk"
(cd "$T" && zip -q -j app.apk classes.dex)
"$TOOLS/zipalign" -f 4 "$T/app.apk" "$T/aligned.apk"
sign() { "$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" --ks-pass env:KEY_PASS --key-pass env:KEY_PASS --out "$2" "$1"; }
sign "$T/aligned.apk" "$OUT"
"$TOOLS/apksigner" verify --print-certs "$OUT" | head -3
ls -la "$OUT"
[ -n "$AAB" ] || exit 0

# The same once more, laid out as a module of a bundle.
mkdir -p "$(dirname "$AAB")"; rm -f "$AAB"
link --proto-format -o "$T/proto.apk"
mkdir -p "$T/base"; (cd "$T/base" && unzip -q ../proto.apk && mkdir manifest dex && mv AndroidManifest.xml manifest/ && cp ../classes.dex dex/ && zip -q -r -X -D ../base.zip .)
bundle() { java -jar "${BUNDLETOOL:?no bundletool}" "$@"; }
bundle build-bundle --modules="$T/base.zip" --output="$AAB"
jarsigner -keystore "$KEYSTORE" -storepass:env KEY_PASS -keypass:env KEY_PASS -digestalg SHA-256 -sigalg SHA256withRSA "$AAB" "$KEY_ALIAS" > "$T/signed.txt" || { cat "$T/signed.txt"; exit 1; }
jarsigner -verify "$AAB" | grep -q "jar verified" || { echo "The bundle is not signed"; exit 1; }
bundle validate --bundle="$AAB" | head -12

# What the shop would make of it, and that nothing was lost on the way.
bundle build-apks --bundle="$AAB" --output="$T/all.apks" --mode=universal --ks="$KEYSTORE" --ks-key-alias="$KEY_ALIAS" --ks-pass="pass:$KEY_PASS" --key-pass="pass:$KEY_PASS"
unzip -q -o "$T/all.apks" universal.apk -d "$T"
SHOP=${AAB%.aab}.from-bundle.apk; cp "$T/universal.apk" "$SHOP"
for a in "$OUT" "$SHOP"; do unzip -v "$a" 'assets/*' | awk '$NF ~ /^assets/ { print $NF, $1, $(NF - 1) }' | sort > "$T/$(basename "$a").txt"; done
diff "$T/$(basename "$OUT").txt" "$T/$(basename "$SHOP").txt" > /dev/null || { echo "The bundle does not hold the same as the app"; exit 1; }
echo "$(wc -l < "$T/$(basename "$SHOP").txt") files in both"
ls -la "$AAB" "$SHOP"
