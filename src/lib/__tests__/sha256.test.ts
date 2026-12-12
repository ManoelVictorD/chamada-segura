import { describe, expect, it } from 'vitest';
import { igualSeguro, sha256Hex } from '../sha256';

describe('sha256Hex — vetores oficiais NIST/FIPS 180-4', () => {
  it('string vazia', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
  it('"abc"', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('mensagem de 56 bytes (fronteira do padding)', () => {
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });
  it('um milhão de "a" (múltiplos blocos)', () => {
    expect(sha256Hex('a'.repeat(1_000_000))).toBe(
      'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0',
    );
  });
  it('UTF-8 acentuado é determinístico e distinto do ASCII', () => {
    expect(sha256Hex('frequência')).toBe(sha256Hex('frequência'));
    expect(sha256Hex('frequência')).not.toBe(sha256Hex('frequencia'));
  });
  it('sempre 64 hex minúsculos', () => {
    expect(sha256Hex('chamada-segura')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('igualSeguro', () => {
  it('iguais retorna true', () => expect(igualSeguro('CS-ABC123-X', 'CS-ABC123-X')).toBe(true));
  it('diferentes retorna false', () => expect(igualSeguro('CS-ABC123-X', 'CS-ABC123-Y')).toBe(false));
  it('tamanhos diferentes retorna false', () => expect(igualSeguro('abc', 'abcd')).toBe(false));
  it('vazias retorna true', () => expect(igualSeguro('', '')).toBe(true));
});
