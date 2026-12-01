/** True when a URL fragment is a Supabase password-recovery link (`type=recovery`). */
export function isRecoveryHash(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, '')).get('type') === 'recovery';
}
