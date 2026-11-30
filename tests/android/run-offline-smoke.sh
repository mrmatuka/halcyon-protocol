#!/usr/bin/env bash
set -euo pipefail

app_id=hu.kalandpolc.prototype
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm clear "$app_id"
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
trap 'adb forward --remove tcp:9222 >/dev/null 2>&1 || true; adb shell cmd connectivity airplane-mode disable' EXIT
adb shell am start -W -n "$app_id/.MainActivity"

for attempt in {1..30}; do
  app_pid=$(adb shell pidof "$app_id" | tr -d '\r')
  if adb shell cat /proc/net/unix | grep -q "webview_devtools_remote_${app_pid}$"; then
    adb forward tcp:9222 "localabstract:webview_devtools_remote_${app_pid}"
    node tests/android/offline-smoke.mjs
    exit
  fi
  sleep 1
done
echo "The Android WebView debugging socket did not start." >&2
exit 1
