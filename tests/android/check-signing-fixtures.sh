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
