# Android book publication

The Android app reads the public catalog from the repository’s `book-catalog` branch. Android builds take the catalog base from `VITE_BOOK_CATALOG_URL`. Existing bundled titles keep their APK edition during this stage of the port. New titles can be downloaded on first open.

## Publish an edition

1. Validate the book with `node --import tsx tools/validate-adventure.ts adventures/<book-id>` and merge the source to `main`.
2. Run **Publish book catalog** on `main` in GitHub Actions with the folder name and minimum book engine version. The current engine version is 1.
3. Check the resulting `book-catalog` commit. The immutable package and cover become visible together with the catalog entry. An identical rerun keeps the public catalog unchanged.

A local publication rehearsal can write to a scratch directory with `node --import tsx tools/publish-book.ts <book-id> <scratch-dir> 1`.

## Prepare an APK snapshot

Select the published book IDs at the release source commit. Run `node --import tsx tools/prepare-android-books.ts --snapshot <book-id> ...` and commit `content/android-books.json` with that source. Compare the digests with the published catalog before creating the release tag. The initial prototype snapshot selects the four existing built-in books.

`npm run android:sync` verifies the snapshot and copies the selected editions to Capacitor. A digest mismatch stops the build so the release source can be corrected explicitly.

A downloaded edition is checked against its declared size and SHA-256 digest, parsed with the content validator and stored locally before it opens. Its game saves use its edition digest. The public catalog retains previous editions so they remain addressable in Continue.
