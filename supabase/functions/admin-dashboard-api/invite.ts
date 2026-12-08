// Invite a shop that may have no Palomero Plus account yet: create the login if needed,
// activate the store, then email the panel link. Dependencies are injected for tests.

export interface InviteEmail { subject: string; html: string; text: string }

export interface InviteDeps {
  findUserId(email: string): Promise<string | null>;
  /** Creates a confirmed account with no password; the shop sets one from the login page. */
  createUser(email: string): Promise<string>;
  merchantStatus(userId: string): Promise<string | null>;
  createStore(userId: string, storeName: string, email: string): Promise<void>;
  /** Absent when the mail secrets are not set. */
  sendEmail?: (to: string, msg: InviteEmail) => Promise<void>;
  panelUrl?: string;
  isPanelEmail(email: string): boolean;
  log(message: string, error: unknown): void;
}

export type InviteResult =
  | { status: 200; body: { createdAccount: boolean; emailSent: boolean } }
  | { status: 400 | 409; body: { error: string } };

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function inviteEmail(storeName: string, email: string, panelUrl: string): InviteEmail {
  const steps = [
    `Abre ${panelUrl}`,
    'Pulsa "Crear o restablecer contraseña" y escribe este correo: ' + email,
    'Crea tu contraseña con el correo que recibirás',
    'Entra, completa los datos de tu tienda y publica tus artículos',
  ];
  const intro = `Tu tienda "${storeName}" ya está activada en Palomero Plus. No necesitas instalar la app.`;
  return {
    subject: 'Tu tienda en Palomero Plus ya está lista',
    text: `${intro}\n\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    html: `<p>${escapeHtml(intro)}</p><ol>${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>`,
  };
}

export async function inviteMerchant(payload: unknown, deps: InviteDeps): Promise<InviteResult> {
  const input = (payload ?? {}) as { email?: unknown; storeName?: unknown };
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const storeName = typeof input.storeName === 'string' ? input.storeName.trim() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { status: 400, body: { error: 'Invalid email.' } };
  if (!storeName || storeName.length > 60) {
    return { status: 400, body: { error: 'Store name must be 1 to 60 characters.' } };
  }
  // The allowlist wins over the merchants table, so this account would never see the store.
  if (deps.isPanelEmail(email)) {
    return { status: 409, body: { error: 'That email is already a panel owner or viewer. Use another one.' } };
  }

  let userId = await deps.findUserId(email);
  const createdAccount = !userId;
  userId ??= await deps.createUser(email);

  const status = await deps.merchantStatus(userId);
  if (status && status !== 'active') {
    return { status: 409, body: { error: 'That store is suspended. Reactivate it from the list.' } };
  }
  // An active store is left untouched: inviting again only resends the email.
  if (!status) await deps.createStore(userId, storeName, email);

  let emailSent = false;
  if (deps.sendEmail && deps.panelUrl) {
    try {
      await deps.sendEmail(email, inviteEmail(storeName, email, deps.panelUrl));
      emailSent = true;
    } catch (e) {
      // The store already exists; the owner is told to pass the link on by hand.
      deps.log('[admin-dashboard-api] invite email failed', e);
    }
  }
  return { status: 200, body: { createdAccount, emailSent } };
}
