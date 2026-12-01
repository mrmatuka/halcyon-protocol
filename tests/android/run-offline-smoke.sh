#!/usr/bin/env bash
set -euo pipefail

app_id=${1:-hu.kalandpolc.prototype}
source tests/android/emulator-webview.sh
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm clear "$app_id"
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
trap 'adb forward --remove tcp:9222 >/dev/null 2>&1 || true; adb shell cmd connectivity airplane-mode disable; adb shell svc wifi enable' EXIT
export ANDROID_QA_DIR=android-qa
mkdir -p "$ANDROID_QA_DIR"
adb shell wm size > "$ANDROID_QA_DIR/device.txt"
adb shell wm density >> "$ANDROID_QA_DIR/device.txt"
adb shell getprop ro.build.version.sdk >> "$ANDROID_QA_DIR/device.txt"

launch_webview "$app_id"
node tests/android/offline-smoke.mjs
adb exec-out screencap -p > "$ANDROID_QA_DIR/rendszer-vissza-elott.png"
adb shell input keyevent KEYCODE_BACK
sleep 1
adb shell dumpsys activity activities | sed -n '/mResumedActivity/p; /topResumedActivity/p' > "$ANDROID_QA_DIR/foreground-after-back.txt"
grep -qF "$app_id/" "$ANDROID_QA_DIR/foreground-after-back.txt"
adb exec-out screencap -p > "$ANDROID_QA_DIR/rendszer-vissza-utan.png"

adb shell am force-stop "$app_id"
launch_webview "$app_id"
node tests/android/offline-smoke.mjs --resume

if [[ ${2:-} == --live-catalog ]]; then
  adb shell am force-stop "$app_id"
  adb shell cmd connectivity airplane-mode disable
  adb shell svc wifi enable
  adb shell svc data enable
  launch_webview "$app_id"
  node tests/android/offline-smoke.mjs --catalog-download

  adb shell input keyevent KEYCODE_HOME
  adb shell cmd connectivity airplane-mode enable
  adb shell svc wifi disable
  # Let WebView flush player data before simulating a cold restart.
  sleep 5
  adb shell am force-stop "$app_id"
  launch_webview "$app_id"
  node tests/android/offline-smoke.mjs --catalog-resume
fi
