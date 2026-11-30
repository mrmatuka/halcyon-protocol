import { expect, it } from 'vitest';
import { androidReleaseVersion } from '../../tools/lib/androidRelease';

it('maps stable release tags to increasing and non-colliding Android version codes', () => {
  expect(androidReleaseVersion('v1.2.3')).toEqual({ versionName: '1.2.3', versionCode: 1002003 });
  expect(androidReleaseVersion('v1.999.999').versionCode).toBeLessThan(
    androidReleaseVersion('v2.0.0').versionCode,
  );
  for (const tag of ['v0.0.0', 'v1.2.3-rc.1', 'v01.2.3', 'v1.1000.0', 'v1.0.1000', 'v2101.0.0']) {
    expect(() => androidReleaseVersion(tag)).toThrow();
  }
});
