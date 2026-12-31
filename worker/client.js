// Included only in an explicitly prepared Cloudflare build. The public site key
// is scoped to the approved hostname. Neither recipient nor secrets belong here.
export function enableDelivery(form, status, copy, siteKey, origin, mode) {
  if (location.origin !== origin) return null;
  const submit = form.querySelector("[type=submit]");
  const note = form.querySelector(".form-note");
  const challenge = document.createElement("div");
  challenge.style.gridColumn = "1/-1";
  note.after(challenge);
  const dry = mode === "dry-run";
  note.textContent = dry
    ? "Test mode. Cloudflare checks your input and discards it without email. Use fictional details only."
    : "Cloudflare checks for spam and sends your details to Matthew by email. Leave out confidential information.";
  submit.textContent = dry ? "Check test request" : "Send message";
  let token = "",
    widget,
    pending = false;
  function unavailable() {
    token = "";
    status.textContent = "Verification unavailable. Please use LinkedIn.";
  }
  function load() {
    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onerror = unavailable;
    script.onload = () => {
      try {
        widget = window.turnstile.render(challenge, {
          sitekey: siteKey,
          action: "portfolio_contact",
          size: window.innerWidth < 370 ? "compact" : "flexible",
          "response-field": false,
          callback: (value) => {
            token = value;
          },
          "expired-callback": () => {
            token = "";
          },
          "error-callback": unavailable,
        });
      } catch {
        unavailable();
      }
    };
    document.head.append(script);
  }
  form.addEventListener("focusin", load, { once: true });
  return async function send() {
    if (pending) return;
    if (!token) {
      status.textContent = "Complete the spam check first or use LinkedIn.";
      return;
    }
    const payload = JSON.stringify({
      ...Object.fromEntries(new FormData(form)),
      token,
    });
    if (new TextEncoder().encode(payload).length > 12288) {
      status.textContent =
        "Please shorten your message. The request exceeds 12 KB.";
      return;
    }
    pending = true;
    submit.disabled = true;
    status.textContent = dry ? "Checking…" : "Submitting…";
    const fields = [...form.querySelectorAll("input:not([hidden]), textarea")];
    fields.forEach((el) => (el.readOnly = true));
    try {
      const response = await fetch(new URL("api/contact", import.meta.url), {
        method: "POST",
        body: payload,
        credentials: "omit",
        mode: "same-origin",
        redirect: "error",
        headers: { "Content-Type": "application/json", "X-Contact-Mode": mode },
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 429) {
        status.textContent =
          "Too many requests. Wait a minute or use LinkedIn.";
        return;
      }
      if (response.status === 400 || response.status === 413) {
        status.textContent = "Check your contact details and message length.";
        return;
      }
      if (response.status === 403) {
        status.textContent = "Verification failed. Please try the check again.";
        return;
      }
      const { result } = await response.json();
      if (response.status === 200 && result === "dry-run") {
        status.textContent = "Test checked. Nothing was sent.";
        return;
      }
      if (response.status !== 202 || result !== "accepted" || dry)
        throw new Error();
      status.textContent =
        "Accepted by the email service. Inbox delivery is unconfirmed.";
      form.reset();
      copy.hidden = true;
    } catch {
      status.textContent =
        "Submission unconfirmed. Keep a copy and contact me on LinkedIn.";
    } finally {
      fields.forEach((el) => (el.readOnly = false));
      pending = false;
      submit.disabled = false;
      token = "";
      if (widget !== undefined) window.turnstile.reset(widget);
    }
  };
}
