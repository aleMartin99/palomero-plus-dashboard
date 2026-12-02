import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isRecoveryHash, normalizeRecoveryCode } from './recovery.ts';

describe('isRecoveryHash', () => {
  it('detects the recovery type with or without #', () => {
    assert.equal(isRecoveryHash('#access_token=abc&type=recovery'), true);
    assert.equal(isRecoveryHash('type=recovery&access_token=abc'), true);
  });
  it('rejects other types and lookalike params', () => {
    assert.equal(isRecoveryHash(''), false);
    assert.equal(isRecoveryHash('#type=signup'), false);
    assert.equal(isRecoveryHash('#subtype=recovery'), false);
    assert.equal(isRecoveryHash('#type=recovery2'), false);
  });
});

describe('normalizeRecoveryCode', () => {
  it('keeps only digits, max 6', () => {
    assert.equal(normalizeRecoveryCode(' 123 456 '), '123456');
    assert.equal(normalizeRecoveryCode('12a3-4'), '1234');
    assert.equal(normalizeRecoveryCode('12345678'), '123456');
  });
});
