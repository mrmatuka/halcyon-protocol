#!/usr/bin/env bash

launch_webview() {
  local app_id="$1" app_pid sockets
  adb shell am start -W -n "$app_id/hu.kalandpolc.prototype.MainActivity"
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
