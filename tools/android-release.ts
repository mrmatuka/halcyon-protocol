import { createHash, X509Certificate } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { stat, writeFile } from 'node:fs/promises';
import {
  androidReleaseMetadata,
  androidReleaseVersion,
  productionAppId,
  sha256Digest,
} from './lib/androidRelease';

const tag = process.env.KALANDPOLC_RELEASE_TAG ?? '';
const applicationId = productionAppId.parse(process.env.KALANDPOLC_RELEASE_APP_ID);
if (
  applicationId === 'hu.kalandpolc.prototype' ||
  applicationId.startsWith('hu.kalandpolc.prototype.')
) {
  throw new Error('Use an application ID reserved for the production release.');
}
const version = androidReleaseVersion(tag);
const certificateSha256 = sha256Digest.parse(process.env.KALANDPOLC_RELEASE_CERT_SHA256);
const [apk, apksigner, aapt, metadata] = process.argv.slice(2);
if (!apk) {
  console.log(`version_name=${version.versionName}\nversion_code=${version.versionCode}`);
} else {
  if (!apksigner || !aapt || !metadata)
    throw new Error('Expected APK, apksigner, aapt and metadata output.');
  const signing = execFileSync(apksigner, ['verify', '--print-certs-pem', apk], {
    encoding: 'utf8',
  });
  const signers = new Set(
    (signing.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? []).map(
      (pem) => new X509Certificate(pem).fingerprint256.replaceAll(':', '').toLowerCase(),
    ),
  );
  if (signers.size !== 1 || !signers.has(certificateSha256)) {
    throw new Error(
      'APK signing certificate differs from the configured fingerprint. Observed: ' +
        [...signers].join(', '),
    );
  }
  const badging = execFileSync(aapt, ['dump', 'badging', apk], { encoding: 'utf8' });
  const attributes = Object.fromEntries(
    [...badging.split('\n')[0].matchAll(/(\w+)='([^']*)'/g)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
  if (
    attributes.name !== applicationId ||
    attributes.versionName !== version.versionName ||
    attributes.versionCode !== String(version.versionCode) ||
    !/^sdkVersion:'33'$/m.test(badging)
  ) {
    throw new Error(
      'APK package, version or minimum API level differs from the release configuration.',
    );
  }
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(apk)) hash.update(chunk);
  const release = androidReleaseMetadata.parse({
    schema: 1,
    applicationId,
    ...version,
    minSdk: 33,
    asset: 'kalandpolc.apk',
    byteLength: (await stat(apk)).size,
    sha256: hash.digest('hex'),
    certificateSha256,
  });
  await writeFile(metadata, JSON.stringify(release, null, 2) + '\n');
}
