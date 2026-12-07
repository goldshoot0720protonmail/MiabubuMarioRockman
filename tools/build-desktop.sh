#!/usr/bin/env bash
# 打包桌面 App。
#   tools/build-desktop.sh macos [arm64|x64]   → build/MiabubuArcade-macOS-<arch>.zip（內含 MiabubuArcade.app）
#   tools/build-desktop.sh windows             → build/MiabubuArcade-win-x64.zip
#   tools/build-desktop.sh all                 → macOS arm64、macOS x64、Windows 全部都做
# 產物會放進 build/（已列入 .gitignore）。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT="$ROOT/desktop/MiabubuArcade.csproj"
OUT="$ROOT/build"
VERSION="$(dotnet msbuild "$PROJECT" -nologo -getProperty:Version)"

build_macos() {
  local arch="${1:-arm64}"
  local rid="osx-${arch}"
  local publish="$OUT/macos-$arch/publish"
  local app="$OUT/macos-$arch/MiabubuArcade.app"

  echo "==> 發佈 macOS（${rid}）"
  rm -rf "$OUT/macos-$arch"
  dotnet publish "$PROJECT" -c Release -r "$rid" --self-contained true -o "$publish" -v q --nologo

  echo "==> 組裝 .app"
  mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
  cp -R "$publish/." "$app/Contents/MacOS/"

  # 圖示：從 512px 的應用圖示產生完整 iconset
  local iconset="$OUT/macos-$arch/AppIcon.iconset"
  mkdir -p "$iconset"
  for size in 16 32 128 256 512; do
    sips -z "$size" "$size" "$ROOT/assets/icon-512.png" --out "$iconset/icon_${size}x${size}.png" >/dev/null
    sips -z "$((size * 2))" "$((size * 2))" "$ROOT/assets/icon-512.png" --out "$iconset/icon_${size}x${size}@2x.png" >/dev/null
  done
  iconutil -c icns "$iconset" -o "$app/Contents/Resources/AppIcon.icns"

  cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Miabubu Arcade</string>
  <key>CFBundleDisplayName</key><string>喵布布遊戲機</string>
  <key>CFBundleExecutable</key><string>MiabubuArcade</string>
  <key>CFBundleIdentifier</key><string>com.miabubu.arcade</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$VERSION</string>
  <key>LSMinimumSystemVersion</key><string>11.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.games</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSPrincipalClass</key><string>NSApplication</string>
</dict>
</plist>
PLIST

  echo "==> 簽章（ad-hoc，本機可直接開啟）"
  codesign --force --deep --sign - "$app" >/dev/null 2>&1 || echo "（ad-hoc 簽章失敗，App 仍可在本機執行）"

  local zip="$OUT/MiabubuArcade-macOS-${arch}.zip"
  rm -f "$zip"
  ditto -c -k --sequesterRsrc --keepParent "$app" "$zip"
  echo "==> 完成：$zip"
}

build_windows() {
  local rid="win-x64"
  local publish="$OUT/windows/publish"

  echo "==> 發佈 Windows（${rid}）"
  rm -rf "$OUT/windows"
  dotnet publish "$PROJECT" -c Release -r "$rid" --self-contained true -o "$publish" -v q --nologo

  if [ ! -f "$publish/MiabubuArcade.exe" ]; then
    echo "!! 找不到 MiabubuArcade.exe，發佈可能失敗" >&2
    exit 1
  fi

  local zip="$OUT/MiabubuArcade-win-x64.zip"
  rm -f "$zip"
  (cd "$publish" && zip -q -r "$zip" .)
  echo "==> 完成：$zip"
}

case "${1:-all}" in
  macos) build_macos "${2:-arm64}" ;;
  windows) build_windows ;;
  all) build_macos arm64; build_macos x64; build_windows ;;
  *) echo "用法：tools/build-desktop.sh [macos [arm64|x64]|windows|all]" >&2; exit 2 ;;
esac
