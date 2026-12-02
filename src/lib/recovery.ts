/** True when a URL fragment is a Supabase password-recovery link (`type=recovery`). */
export function isRecoveryHash(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, '')).get('type') === 'recovery';
}

/** The emailed recovery code: digits only, at most 6. */
export function normalizeRecoveryCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}
