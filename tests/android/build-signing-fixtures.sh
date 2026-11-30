#!/usr/bin/env bash
set -euo pipefail

keys=$(mktemp -d)
trap 'rm -rf "$keys"' EXIT
output="$PWD/android-signing-test"
mkdir -p "$output"
export KALANDPOLC_RELEASE_APP_ID=hu.kalandpolc.signingtest
export KALANDPOLC_RELEASE_STORE_PASSWORD=temporary-ci-password
export KALANDPOLC_RELEASE_KEY_PASSWORD="$KALANDPOLC_RELEASE_STORE_PASSWORD"
export KALANDPOLC_RELEASE_KEY_ALIAS=prototype-test
export KALANDPOLC_RELEASE_KEYSTORE KALANDPOLC_RELEASE_CERT_SHA256 KALANDPOLC_RELEASE_TAG
build_tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)

make_signer() {
  KALANDPOLC_RELEASE_KEYSTORE="$keys/$1.p12"
  keytool -genkeypair -storetype PKCS12 -keyalg RSA -keysize 2048 -validity 2     -keystore "$KALANDPOLC_RELEASE_KEYSTORE" -alias "$KALANDPOLC_RELEASE_KEY_ALIAS"     -storepass "$KALANDPOLC_RELEASE_STORE_PASSWORD" -dname "CN=Kalandpolc ephemeral CI $1"
  KALANDPOLC_RELEASE_CERT_SHA256=$(
    keytool -exportcert -keystore "$KALANDPOLC_RELEASE_KEYSTORE"       -alias "$KALANDPOLC_RELEASE_KEY_ALIAS" -storepass "$KALANDPOLC_RELEASE_STORE_PASSWORD"       | sha256sum | cut -d ' ' -f 1
  )
}

build_fixture() {
  KALANDPOLC_RELEASE_TAG="$1"
  local version
  version=$(node --import tsx tools/android-release.ts)
  local version_code version_name
  version_code=$(sed -n 's/^version_code=//p' <<< "$version")
  version_name=$(sed -n 's/^version_name=//p' <<< "$version")
  (
    cd android
    bash gradlew :app:assembleRelease "-PupdateRepository=$GITHUB_REPOSITORY" "-PreleaseAppId=$KALANDPOLC_RELEASE_APP_ID"       "-PreleaseVersionCode=$version_code" "-PreleaseVersionName=$version_name"
  )
  cp android/app/build/outputs/apk/release/app-release.apk "$output/$2.apk"
  node --import tsx tools/android-release.ts "$output/$2.apk" "$build_tools/apksigner"     "$build_tools/aapt" "$output/$2.json"
}

make_signer trusted
build_fixture v1.0.0 initial
build_fixture v1.0.1 upgraded
make_signer other
build_fixture v1.0.2 wrong-signer
