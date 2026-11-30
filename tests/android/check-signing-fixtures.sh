#!/usr/bin/env bash
set -euo pipefail

app=hu.kalandpolc.signingtest
dir=android-signing-test
adb install "$dir/initial.apk"
adb install -r "$dir/upgraded.apk"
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
