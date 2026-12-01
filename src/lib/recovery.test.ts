import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isRecoveryHash } from './recovery.ts';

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
