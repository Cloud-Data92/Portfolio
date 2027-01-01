import test from "node:test";
import assert from "node:assert/strict";
import { handle } from "../worker/mail.mjs";
const origin = "https://portfolio.example";
const valid = {
  name: "Sample",
  email: "user@example.org",
  message: "Help with a report",
  token: "test",
  _gotcha: "",
};
const success = {
  success: true,
  hostname: "portfolio.example",
  action: "portfolio_contact",
};
function fixture() {
  const sent = [],
    checks = [];
  const limit = { limit: async () => ({ success: true }) };
  const env = {
    SITE_ORIGIN: origin,
    TURNSTILE_SECRET: "mock",
    MAIL_MODE: "send",
    SENDER: "contact@portfolio.example",
    RECIPIENT: "inbox@example.invalid",
    VISITOR: limit,
    INBOX: limit,
    EMAIL: {
      send: async (msg) => {
        sent.push(msg);
        return { messageId: "example" };
      },
    },
  };
  const call = async ({
    data = valid,
    method = "POST",
    path = "/api/contact",
    body,
    headers = {},
    verdict = success,
    verify,
  } = {}) => {
    const request = new Request(origin + path, {
      method,
      headers: {
        origin,
        "content-type": "application/json",
        "x-contact-mode": env.MAIL_MODE,
        "cf-connecting-ip": "192.0.2.1",
        ...headers,
      },
      body: ["GET", "HEAD"].includes(method)
        ? undefined
        : (body ?? JSON.stringify(data)),
      duplex: "half",
    });
    return handle(
      request,
      env,
      verify ||
        (async (url, params) => {
          checks.push([url, params]);
          return Response.json(verdict);
        }),
    );
  };
  return { sent, checks, env, call };
}
test("Only exact same-origin JSON POST is eligible. No permissive CORS", async () => {
  const { call, sent, checks } = fixture();
  for (const [options, code] of [
    [{ path: "/" }, 404],
    [{ path: "/api/contact?x=1" }, 404],
    [{ method: "GET" }, 405],
    [{ method: "OPTIONS" }, 405],
    [{ headers: { origin: "https://other.example" } }, 403],
    [{ headers: { origin: "null" } }, 403],
    [{ headers: { "sec-fetch-site": "cross-site" } }, 403],
    [{ headers: { "content-type": "text/plain" } }, 415],
    [{ headers: { "content-encoding": "gzip" } }, 415],
    [{ headers: { "content-length": "not-a-length" } }, 400],
    [{ headers: { "content-length": "12289" } }, 413],
  ]) {
    const r = await call(options);
    assert.equal(r.status, code);
    assert.equal(r.headers.get("access-control-allow-origin"), null);
  }
  assert.equal(sent.length + checks.length, 0);
});
test("Chunked body stops at the byte cap without reading the rest or verifying", async () => {
  const { call, checks } = fixture();
  let cancelled = false;
  const body = new ReadableStream({
    pull(c) {
      c.enqueue(new Uint8Array(4400));
    },
    cancel() {
      cancelled = true;
    },
  });
  assert.equal((await call({ body })).status, 413);
  assert.equal(cancelled, true);
  assert.equal(checks.length, 0);
  assert.equal(
    (await call({ body: JSON.stringify(valid).padEnd(12288, " ") })).status,
    202,
  );
});
test("Reject unreadable, unexpected or malformed fields before external calls", async () => {
  const { call, sent, checks } = fixture();
  for (const body of [
    "{",
    new Uint8Array([255]),
    "null",
    "[]",
    '{"__proto__":1}',
  ])
    assert.equal((await call({ body })).status, 400);
  for (const change of [
    { name: 1 },
    { message: [] },
    { email: "abc@" },
    { name: "  " },
    { token: "" },
    { token: "a".repeat(2049) },
    { _gotcha: "bot" },
    { cc: "bad" },
    { subject: "a\nb" },
    { organization: "a\rb" },
    { name: "x\u0000y" },
    { message: " " },
    { name: "a".repeat(101) },
    { email: "a".repeat(250) + "@example.org" },
    { organization: "a".repeat(121) },
    { subject: "b".repeat(151) },
    { message: "a".repeat(2001) },
  ]) {
    assert.equal((await call({ data: { ...valid, ...change } })).status, 400);
  }
  assert.equal(sent.length + checks.length, 0);
});
test("Per-visitor limit precedes verification. Inbox limit precedes delivery", async () => {
  const { call, checks, env, sent } = fixture();
  const deny = { limit: async () => ({ success: false }) };
  const orig = env.VISITOR;
  env.VISITOR = deny;
  const r = await call();
  assert.equal(r.status, 429);
  assert.equal(r.headers.get("retry-after"), "60");
  assert.equal(checks.length, 0);
  env.VISITOR = orig;
  env.INBOX = deny;
  assert.equal((await call()).status, 429);
  assert.equal(checks.length, 1);
  assert.equal(sent.length, 0);
});
test("Siteverify must succeed once with exact action and host", async () => {
  const { call, sent } = fixture();
  for (const change of [
    { success: false, "error-codes": ["timeout-or-duplicate"] },
    { hostname: "wrong.example" },
    { action: "other" },
    { success: "true" },
  ]) {
    assert.equal(
      (await call({ verdict: { ...success, ...change } })).status,
      403,
    );
  }
  for (const verify of [
    async () => new Response("", { status: 500 }),
    async () => {
      throw Error("offline");
    },
    async () => new Response("invalid"),
  ])
    assert.equal((await call({ verify })).status, 503);
  assert.equal(sent.length, 0);
});
test("Fixed envelope and subject. Visitor details are plain text only", async () => {
  const { call, sent, checks, env } = fixture();
  const r = await call({
    data: {
      ...valid,
      subject: "Invoice audit",
      message: "Example <tag>\nMore info",
    },
  });
  assert.equal(r.status, 202);
  assert.deepEqual(await r.json(), { result: "accepted" });
  const { text, ...envelope } = sent[0];
  assert.deepEqual(envelope, {
    to: env.RECIPIENT,
    from: env.SENDER,
    subject: "Portfolio inquiry",
  });
  assert.match(text, /Invoice audit/);
  assert.match(text, /‹tag›/);
  assert.doesNotMatch(text, /test|mock/);
  assert.equal(
    checks[0][0],
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
  );
  assert.equal(checks[0][1].body.get("response"), "test");
  assert.equal(checks[0][1].body.get("remoteip"), "192.0.2.1");
});
test("Dry run never sends. No secrets or raw provider errors returned on failure", async () => {
  const { call, sent, env } = fixture();
  env.MAIL_MODE = "dry-run";
  assert.deepEqual(await (await call()).json(), { result: "dry-run" });
  env.MAIL_MODE = "on";
  assert.equal((await call()).status, 503);
  assert.equal(sent.length, 0);
  env.MAIL_MODE = "send";
  env.EMAIL.send = async () => ({});
  assert.equal((await call()).status, 502);
  env.EMAIL.send = async () => {
    throw Error(valid.message);
  };
  const r = await call();
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { result: "unavailable" });
  delete env.TURNSTILE_SECRET;
  assert.equal((await call()).status, 503);
});

test("Stale test builds cannot send when delivery mode changes", async () => {
  const { sent, checks, call } = fixture();
  assert.equal(
    (await call({ headers: { "x-contact-mode": "dry-run" } })).status,
    409,
  );
  assert.equal(sent.length + checks.length, 0);
});

test("Reject malformed Unicode, spoofed headers and disguised over-limit data before verification", async () => {
  const {call, checks, sent} = fixture();
  for (const fields of [
    {name: "a\ud800"}, {subject: "\udfff"}, {email: "a\u200f@example.org"},
    {message: "\u061cspoof"}, {organization: "a\ufeffb"}, {name:"\u202etest"},
    {message:"test\u2028Bcc: fake"}, {subject:"a\r\nBcc: fake"},
  ]) assert.equal((await call({data:{...valid,...fields}})).status,400);
  assert.equal((await call({body: new Uint8Array([0xed,0xa0,0x80])})).status,400);
  assert.equal((await call({headers:{"content-length":"1"},body:"🟢".repeat(3073)})).status,413);
  assert.equal(checks.length+sent.length,0);
});
test("Normal Unicode, apostrophes and SQL-like strings remain inert message text", async () => {
  const {call,sent} = fixture();
  const message = "Résumé — O’Neill 📝\n' OR 1=1 --";
  assert.equal((await call({data:{...valid,message}})).status,202);
  assert.ok(sent[0].text.includes(message.replace("\n","\n  ")));
  assert.equal(sent[0].subject,"Portfolio inquiry");
  assert.equal(sent[0].html,undefined);
});
