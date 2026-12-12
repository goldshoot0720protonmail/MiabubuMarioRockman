#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*<Version>\(.*\)<\/Version>.*/\1/p' desktop/MiabubuArcade.csproj)
code=$(echo "$version" | awk -F. '{print $1*10000+$2*100+$3}')
mkdir -p build
tmp=$(mktemp -d "$PWD/build/mobile.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/Game"
python3 - "$tmp/Game" <<'PYTHON'
from pathlib import Path
import shutil, sys
for folder in ('.', 'assets', 'rockman', 'rockman2', 'ninja'):
    files = Path(folder).glob('*' if folder == '.' else '**/*')
    for src in files:
        if src.suffix in {'.js', '.html', '.css', '.png', '.svg', '.webmanifest'} and src.is_file():
            dest = Path(sys.argv[1]) / src
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dest)
PYTHON

case "$1" in
android)
  sdk="${ANDROID_HOME:?Set ANDROID_HOME}"
  export PATH="$sdk/build-tools/35.0.0:$PATH"
  jar="$sdk/platforms/android-35/android.jar"
  mkdir -p "$tmp/classes" "$tmp/res/drawable-nodpi"
  cp assets/icon-512.png "$tmp/res/drawable-nodpi/icon.png"
  javac --release 8 -classpath "$jar" -d "$tmp/classes" mobile/MainActivity.java
  d8 --lib "$jar" --min-api 26 --output "$tmp" "$tmp"/classes/com/miabubu/arcade/*.class
  aapt package -f -M mobile/AndroidManifest.xml -I "$jar" -S "$tmp/res" -A "$tmp/Game" \
    --version-code "$code" --version-name "$version" -F "$tmp/game.apk"
  (cd "$tmp" && zip -q game.apk classes.dex)
  zipalign -p 4 "$tmp/game.apk" "$tmp/aligned.apk"
  keytool -genkeypair -keystore "$tmp/test.jks" -storepass android -keypass android \
    -alias arcade -keyalg RSA -validity 10000 -dname "CN=Miabubu Test"
  apk=build/MiabubuArcade-Android-test.apk
  apksigner sign --ks "$tmp/test.jks" --ks-pass pass:android --out "$apk" "$tmp/aligned.apk"
  apksigner verify --verbose "$apk"
  ;;
ios)
  app="$tmp/Payload/MiabubuArcade.app"
  mkdir -p "$app"
  mv "$tmp/Game" "$app/Game"
  xcrun --sdk iphoneos swiftc -parse-as-library -O -target arm64-apple-ios15.0 \
    -sdk "$(xcrun --sdk iphoneos --show-sdk-path)" mobile/Arcade.swift -o "$app/MiabubuArcade"
  sips -z 120 120 assets/icon-512.png --out "$app/Icon.png" >/dev/null
  cat > "$app/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.miabubu.arcade</string>
<key>CFBundleName</key><string>MiabubuArcade</string>
<key>CFBundleDisplayName</key><string>喵布布遊戲機</string>
<key>CFBundleExecutable</key><string>MiabubuArcade</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleIconFiles</key><array><string>Icon.png</string></array>
<key>CFBundleShortVersionString</key><string>$version</string>
<key>CFBundleVersion</key><string>$code</string>
<key>MinimumOSVersion</key><string>15.0</string>
<key>UIDeviceFamily</key><array><integer>1</integer><integer>2</integer></array>
<key>UILaunchScreen</key><dict/>
<key>UISupportedInterfaceOrientations</key><array>
<string>UIInterfaceOrientationPortrait</string><string>UIInterfaceOrientationLandscapeLeft</string>
<string>UIInterfaceOrientationLandscapeRight</string></array>
</dict></plist>
PLIST
  plutil -lint "$app/Info.plist"
  ipa="$PWD/build/MiabubuArcade-iOS-unsigned.ipa"
  (cd "$tmp" && zip -qr game.ipa Payload)
  mv "$tmp/game.ipa" "$ipa"
  ;;
*) exit 2 ;;
esac
