// No database, template engine, request logging or user-controlled mail headers.
const maxBytes = 12 * 1024;
const limits = {
  name: 100,
  email: 254,
  organization: 120,
  subject: 150,
  message: 2000,
  token: 2048,
  _gotcha: 0,
};
const verifyURL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
class Invalid extends Error {
  constructor(code) {
    super();
    this.code = code;
  }
}
function response(status, result = "unavailable") {
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (status === 405) headers.Allow = "POST";
  if (status === 429) headers["Retry-After"] = "60";
  return Response.json({ result }, { status, headers });
}
async function readBody(body) {
  if (!body) throw new Invalid(400);
  const reader = body.getReader();
  const bytes = new Uint8Array(maxBytes);
  let size = 0,
    expired = false;
  const timer = setTimeout(() => {
    expired = true;
    reader.cancel().catch(() => {});
  }, 5000);
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (expired) throw new Invalid(408);
      if (done) break;
      if (value.byteLength > maxBytes - size) {
        reader.cancel().catch(() => {});
        throw new Invalid(413);
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)),
    );
  } catch (e) {
    throw e instanceof Invalid ? e : new Invalid(400);
  } finally {
    clearTimeout(timer);
    reader.releaseLock();
  }
}
function valid(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  if (Object.keys(input).some((k) => !Object.hasOwn(limits, k))) return false;
  for (const [k, n] of Object.entries(limits)) {
    const value = input[k];
    if (
      value === undefined &&
      ["organization", "subject", "_gotcha"].includes(k)
    )
      continue;
    if (typeof value !== "string" || value.length > n) return false;
    if (
      /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/u.test(
        value,
      )
    )
      return false;
    // JSON escapes can encode unpaired surrogates even in a valid UTF-8 body.
    if (/[\p{Cs}\u061c\u200e\u200f\u2060\ufeff]/u.test(value)) return false;
    if (k !== "message" && /[\n\t]/.test(value)) return false;
  }
  return (
    !!input.name.trim() &&
    !!input.message.trim() &&
    !!input.token.trim() &&
    !/\s/.test(input.token) &&
    /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(input.email)
  );
}
function plain(input) {
  // Plain text only. Indent every untrusted line and neutralize angle brackets.
  return [
    "Visitor message · verify claims independently",
    ...["name", "email", "organization", "subject", "message"]
      .filter((k) => input[k])
      .map(
        (k) =>
          k +
          "\n  " +
          input[k]
            .trim()
            .replaceAll("<", "‹")
            .replaceAll(">", "›")
            .replaceAll("\n", "\n  "),
      ),
  ].join("\n\n");
}
export async function handle(request, env, verify = fetch) {
  try {
    const url = new URL(request.url),
      headers = request.headers;
    if (url.pathname !== "/api/contact" || url.search) return response(404);
    if (request.method !== "POST") return response(405);
    if (
      url.protocol !== "https:" ||
      url.origin !== env.SITE_ORIGIN ||
      headers.get("origin") !== env.SITE_ORIGIN ||
      (headers.has("sec-fetch-site") &&
        headers.get("sec-fetch-site") !== "same-origin")
    )
      return response(403);
    if (
      headers.has("content-encoding") ||
      !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(
        headers.get("content-type") || "",
      )
    )
      return response(415);
    const length = headers.get("content-length");
    if (length !== null && !/^\d+$/.test(length)) return response(400);
    if (Number(length) > maxBytes) return response(413);
    const ip = headers.get("cf-connecting-ip");
    if (
      !ip ||
      !env.TURNSTILE_SECRET ||
      !["dry-run", "send"].includes(env.MAIL_MODE)
    )
      return response(503);
    // A cached test form must never send after the server switches to production.
    if (headers.get("x-contact-mode") !== env.MAIL_MODE) return response(409);
    if ((await env.VISITOR.limit({ key: ip })).success !== true)
      return response(429);
    const input = await readBody(request.body);
    if (!valid(input)) return response(400);
    const check = await verify(verifyURL, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: input.token,
        remoteip: ip,
      }),
    });
    if (!check.ok) return response(503);
    const verdict = await check.json();
    if (
      verdict.success !== true ||
      verdict.hostname !== url.hostname ||
      verdict.action !== "portfolio_contact"
    )
      return response(403);
    if ((await env.INBOX.limit({ key: "portfolio" })).success !== true)
      return response(429);
    if (env.MAIL_MODE === "dry-run") return response(200, "dry-run");
    if (!env.RECIPIENT || !env.SENDER) return response(503);
    const receipt = await env.EMAIL.send({
      to: env.RECIPIENT,
      from: env.SENDER,
      subject: "Portfolio inquiry",
      text: plain(input),
    });
    return receipt?.messageId ? response(202, "accepted") : response(502);
  } catch (e) {
    return response(e instanceof Invalid ? e.code : 503);
  }
}
export default { fetch: (request, env) => handle(request, env) };
