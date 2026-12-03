import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../../src/engine/core/sha256';

describe('sha256Hex', () => {
  it('a NIST-féle ismert vektorok', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('a millió „a” karakter', () => {
    expect(sha256Hex('a'.repeat(1_000_000))).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    );
  });

  it('egyezik a Node crypto modullal: ékezetes és véletlen bemenetek, a blokkhatárok körül', () => {
    const samples = [
      'árvíztűrő tükörfúrógép',
      'ŐŰ😀',
      ...Array.from({ length: 140 }, (_, n) => 'x'.repeat(n)),
    ];
    for (let i = 0; i < 30; i++) samples.push(randomBytes(i * 7).toString('latin1'));
    for (const s of samples) {
      expect(sha256Hex(s)).toBe(createHash('sha256').update(s, 'utf8').digest('hex'));
    }
  });
});
