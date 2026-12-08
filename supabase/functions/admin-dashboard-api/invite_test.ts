import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { type InviteDeps, inviteEmail, inviteMerchant } from "./invite.ts";

function fake(over: Partial<InviteDeps> = {}) {
  const calls: string[] = [];
  const deps: InviteDeps = {
    findUserId: () => Promise.resolve(null),
    createUser: (email) => (calls.push(`createUser ${email}`), Promise.resolve("new-id")),
    merchantStatus: () => Promise.resolve(null),
    createStore: (id, name) => (calls.push(`createStore ${id} ${name}`), Promise.resolve()),
    sendEmail: (to) => (calls.push(`send ${to}`), Promise.resolve()),
    panelUrl: "https://panel.example",
    isPanelEmail: () => false,
    log: () => {},
    ...over,
  };
  return { deps, calls };
}

const input = { email: " Shop@X.com ", storeName: " Vet " };

Deno.test("inviteMerchant creates account, store and email for a new shop", async () => {
  const { deps, calls } = fake();
  assertEquals(await inviteMerchant(input, deps), { status: 200, body: { createdAccount: true, emailSent: true } });
  assertEquals(calls, ["createUser shop@x.com", "createStore new-id Vet", "send shop@x.com"]);
});

Deno.test("inviteMerchant reuses an existing account and only resends for an active store", async () => {
  const { deps, calls } = fake({
    findUserId: () => Promise.resolve("u1"),
    merchantStatus: () => Promise.resolve("active"),
  });
  assertEquals(await inviteMerchant(input, deps), { status: 200, body: { createdAccount: false, emailSent: true } });
  assertEquals(calls, ["send shop@x.com"]);
});

Deno.test("inviteMerchant refuses bad input, panel emails and suspended stores", async () => {
  const { deps, calls } = fake();
  assertEquals((await inviteMerchant({ email: "nope", storeName: "Vet" }, deps)).status, 400);
  assertEquals((await inviteMerchant({ email: "a@x.com", storeName: " " }, deps)).status, 400);
  assertEquals((await inviteMerchant(input, { ...deps, isPanelEmail: () => true })).status, 409);
  assertEquals(calls, []);
  const suspended = fake({ findUserId: () => Promise.resolve("u1"), merchantStatus: () => Promise.resolve("suspended") });
  assertEquals((await inviteMerchant(input, suspended.deps)).status, 409);
  assertEquals(suspended.calls, []);
});

Deno.test("inviteMerchant keeps the store when the email fails or is not configured", async () => {
  const failing = fake({ sendEmail: () => Promise.reject(new Error("resend down")) });
  assertEquals(await inviteMerchant(input, failing.deps), { status: 200, body: { createdAccount: true, emailSent: false } });
  const unset = fake({ sendEmail: undefined });
  assertEquals(await inviteMerchant(input, unset.deps), { status: 200, body: { createdAccount: true, emailSent: false } });
});

Deno.test("inviteEmail escapes the store name in the HTML", () => {
  const msg = inviteEmail('<a href="x">', "s@x.com", "https://panel.example");
  assertEquals(msg.html.includes("<a href"), false);
  assertStringIncludes(msg.text, "https://panel.example");
});
