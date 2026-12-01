#!/usr/bin/env bash
set -euo pipefail

app=hu.kalandpolc.signingtest
dir=android-signing-test
export ANDROID_QA_DIR=android-qa
mkdir -p "$ANDROID_QA_DIR"
source tests/android/emulator-webview.sh
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
trap 'adb forward --remove tcp:9222 >/dev/null 2>&1 || true; adb shell cmd connectivity airplane-mode disable' EXIT

adb install "$dir/initial.apk"
launch_webview "$app"
node tests/android/offline-smoke.mjs --upgrade-start
adb shell input keyevent KEYCODE_HOME
# A normal departure gives WebView time to persist the save before testing a
# separate process and replacing the binary.
sleep 6
adb shell am force-stop "$app"
launch_webview "$app"
node tests/android/offline-smoke.mjs --upgrade-baseline
adb install -r "$dir/upgraded.apk"
launch_webview "$app"
node tests/android/offline-smoke.mjs --upgrade-resume
adb shell cmd connectivity airplane-mode disable
adb shell dumpsys package "$app" | grep -F 'versionCode=1000001 '

expect_rejection() {
  local error
  if error=$(adb install -r "$2" 2>&1); then
    echo "Expected Android to reject $2." >&2
    exit 1
  fi
  grep -F "$1" <<< "$error"
}

expect_rejection INSTALL_FAILED_UPDATE_INCOMPATIBLE "$dir/wrong-signer.apk"
expect_rejection INSTALL_FAILED_VERSION_DOWNGRADE "$dir/initial.apk"
adb shell dumpsys package "$app" | grep -F 'versionCode=1000001 '

# A release build schedules its network work before notification permission is granted.
adb shell dumpsys package "$app" | grep -F 'android.permission.POST_NOTIFICATIONS: granted=false'
service="$app/androidx.work.impl.background.systemjob.SystemJobService"

wait_for_background_job() {
  local jobs
  for attempt in {1..20}; do
    jobs=$(adb shell dumpsys jobscheduler)
    if grep -F "$service" <<< "$jobs" >/dev/null; then
      return 0
    fi
    sleep 1
  done
  echo "Android did not schedule the Kalandpolc background job." >&2
  return 1
}

adb shell am start -n "$app/hu.kalandpolc.prototype.MainActivity"
wait_for_background_job
adb shell input keyevent KEYCODE_HOME
wait_for_background_job
adb shell am force-stop "$app"
adb shell am start -n "$app/hu.kalandpolc.prototype.MainActivity"
wait_for_background_job
