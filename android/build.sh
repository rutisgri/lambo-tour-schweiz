#!/bin/sh
# Baut die APK ohne Gradle. Benötigt: aapt2, zipalign, apksigner, dalvik-exchange, JDK, android.jar (Ubuntu: aapt apksigner zipalign dalvik-exchange libandroid-23-java)
# Signatur: Umgebungsvariablen KEYSTORE und KEYPASS
set -e
cd "$(dirname "$0")/.."
JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
B=android/build; rm -rf "$B"; mkdir -p "$B/assets" "$B/cls" "$B/res"
npx esbuild src/main.js --bundle --minify --format=esm --target=chrome90 --splitting --entry-names=game --chunk-names=[name]-[hash] --outdir="$B/assets" --log-level=warning
cp style.css "$B/assets/"
V=$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' android/AndroidManifest.xml)
sed -i "s/<span id=\"ver\">[^<]*/<span id=\"ver\">Version $V/" index.html # Anzeige im Hauptmenü folgt dem Manifest
sed -e '/importmap/d' -e 's#src/main.js#game.js#' index.html > "$B/assets/index.html"
aapt2 compile --dir android/res -o "$B/res.zip"
aapt2 link -o "$B/a.apk" -I "$JAR" --manifest android/AndroidManifest.xml -A "$B/assets" "$B/res.zip"
javac -source 8 -target 8 -Xlint:-options -bootclasspath "$JAR" -d "$B/cls" $(find android/src -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/cls"
(cd "$B" && zip -qj a.apk classes.dex)
zipalign -f -p 4 "$B/a.apk" "$B/b.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass "env:KEYPASS" --out "$B/LamboTourSchweiz.apk" "$B/b.apk"
apksigner verify -v --min-sdk-version 26 "$B/LamboTourSchweiz.apk" | grep -E 'Verifies|v[123] scheme'
