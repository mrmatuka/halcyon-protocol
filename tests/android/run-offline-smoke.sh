#!/usr/bin/env bash
set -euo pipefail

app_id=${1:-hu.kalandpolc.prototype}
main_activity=hu.kalandpolc.prototype.MainActivity
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm clear "$app_id"
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
trap 'adb forward --remove tcp:9222 >/dev/null 2>&1 || true; adb shell cmd connectivity airplane-mode disable' EXIT
export ANDROID_QA_DIR=android-qa
mkdir -p "$ANDROID_QA_DIR"
adb shell wm size > "$ANDROID_QA_DIR/device.txt"
adb shell wm density >> "$ANDROID_QA_DIR/device.txt"
adb shell getprop ro.build.version.sdk >> "$ANDROID_QA_DIR/device.txt"

launch_app() {
  adb shell am start -W -n "$app_id/$main_activity"
  for attempt in {1..30}; do
    app_pid=$(adb shell pidof "$app_id" | tr -d '\r' || true)
    sockets=$(adb shell cat /proc/net/unix)
    if [[ -n "$app_pid" && "$sockets" == *"webview_devtools_remote_${app_pid}"* ]]; then
      adb forward tcp:9222 "localabstract:webview_devtools_remote_${app_pid}"
      return
    fi
    sleep 1
  done
  echo "The Android WebView debugging socket did not start." >&2
  return 1
}

launch_app
node tests/android/offline-smoke.mjs
adb exec-out screencap -p > "$ANDROID_QA_DIR/rendszer-vissza-elott.png"
adb shell input keyevent KEYCODE_BACK
sleep 1
adb shell dumpsys activity activities | sed -n '/mResumedActivity/p; /topResumedActivity/p' > "$ANDROID_QA_DIR/foreground-after-back.txt"
grep -qF "$app_id/$main_activity" "$ANDROID_QA_DIR/foreground-after-back.txt"
adb exec-out screencap -p > "$ANDROID_QA_DIR/rendszer-vissza-utan.png"

adb shell am force-stop "$app_id"
launch_app
node tests/android/offline-smoke.mjs --resume
