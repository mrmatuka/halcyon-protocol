# Android book publication

The Android app reads the public catalog from the repository’s `book-catalog` branch. Android builds take the catalog base from `VITE_BOOK_CATALOG_URL`. A newer compatible edition can supersede a bundled edition after both appear in its publication history. New titles can be downloaded on first open.

## Publish an edition

1. Validate the book with `node --import tsx tools/validate-adventure.ts adventures/<book-id>` and merge the source to `main`.
2. Run **Publish book catalog** on `main` in GitHub Actions with the folder name and minimum book engine version. The publisher raises the minimum to what the book's chapter engines need: story-only books 1, `chapters.json` books with exploration 2, detective (`deduction`) books 3, time-loop (`town`) books 4. The app's engine version is 4. The author's `answers.json` and `walkthrough.json` never go into the package.
3. Check the resulting `book-catalog` commit. The immutable package and cover become visible together with the catalog entry. An identical rerun keeps the public catalog unchanged.

For the initial catalog, run **Publish book catalog** on `main` with **Publish the initial Android book catalog** enabled and the book directory empty. The job checks each package against `content/android-catalog-books.json` before updating the index, then pushes the entire snapshot in one commit. Repeating the run with the same snapshot keeps the catalog unchanged.

A local publication rehearsal can write to a scratch directory with `node --import tsx tools/publish-book.ts <book-id> <scratch-dir> 1`.

## Prepare an APK snapshot

Select the published book IDs at the release source commit. Run `node --import tsx tools/prepare-android-books.ts --snapshot <book-id> ...` and commit `content/android-books.json` with that source. Compare the digests with the published catalog before creating the release tag. The APK snapshot contains only Csendes Jel (Silent Signal). The other three starter titles ship through the catalog. The catalog also records the bundled edition of Silent Signal so future compatible editions can supersede it.

`npm run android:sync` verifies the snapshot and copies the selected editions to Capacitor. A digest mismatch stops the build so the release source can be corrected explicitly.

A downloaded edition is checked against its declared size and SHA-256 digest, parsed with the content validator and stored locally before it opens. Its game saves use its edition digest. The public catalog retains previous editions so they remain addressable in Continue. The app archives a bundled edition and its images on first open so Continue can reopen that edition after a later APK changes its snapshot. The APK copy remains playable if local storage rejects the archive.

## Signed GitHub APK

The Android release workflow accepts stable `vMAJOR.MINOR.PATCH` releases. The `android-production` environment needs `ANDROID_RELEASE_APP_ID` and `ANDROID_RELEASE_CERT_SHA256` variables. Its secrets are `ANDROID_RELEASE_STORE_B64`, `ANDROID_RELEASE_STORE_PASSWORD`, `ANDROID_RELEASE_KEY_ALIAS`, and `ANDROID_RELEASE_KEY_PASSWORD`. Keep the signing key and a recoverable, protected backup outside Git.

The workflow checks the signature, package and version before trying the APK on an Android 13 emulator. It attaches `kalandpolc.apk` first and `kalandpolc-android.json` last. The metadata describes the exact APK, including its SHA-256 digest and signing certificate. A publication with locked release assets requires a draft-first process before the release is public.

## Updating from the GitHub build

The production workflow sets the update repository at build time with `-PupdateRepository=OWNER/REPOSITORY`. The app checks the latest stable GitHub release when it opens. The update control is in Settings. It archives the editions referenced by bundled saves and checks the downloaded APK against the release metadata and the installed app’s ID and signer. Android handles the installation confirmation. A build without an update repository leaves the updater disabled.
