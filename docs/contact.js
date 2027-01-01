// Static preview only. No email recipient, remote scripts or network requests.
const fields = [
  ["name", "Name", "text", "name", 100],
  ["email", "Work email", "email", "email", 254],
  ["organization", "Organization", "text", "organization", 120, true],
  ["subject", "Subject", "text", "off", 150, true],
  ["message", "Message", "textarea", "off", 2000],
];
export function fieldError(name, value, invalidEmail = false) {
  const text = value.trim();
  if (name === "name" && !text) return "Enter your name.";
  if (
    name === "email" &&
    (invalidEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text))
  )
    return "Enter an email address such as name@example.com.";
  if (name === "message" && !text) return "Please enter a message.";
  return "";
}
export function initContact(container, prepareDelivery) {
  if (!prepareDelivery) return;
  container.innerHTML = `<form method="post" novalidate aria-label="Professional contact">
 ${fields
   .map(([id, title, type, auto, len, optional]) => {
     const attrs = `id="ask-${id}" name="${id}" autocomplete="${auto}" maxlength="${len}" aria-describedby="err-${id}" ${optional ? "" : "required"}`;
     return `<div class="field ${id}"><label for="ask-${id}">${title}${optional ? " <span>(optional)</span>" : ""}</label>
 ${type === "textarea" ? `<textarea rows="4" ${attrs}></textarea>` : `<input type="${type}" ${attrs}>`}
 <small id="err-${id}"></small></div>`;
   })
   .join("")}
 <input name="_gotcha" type="text" tabindex="-1" hidden autocomplete="off">
 <p class="form-note">Email delivery is off. Check your draft, then copy it into LinkedIn. Leave out sensitive information.</p>
 <div class="links"><button type="submit" class="btn">Check draft <span>→</span></button>
 <button type="button" hidden class="copy-draft">Copy draft</button></div>
 <p role="status" aria-live="polite"></p>
 </form>`;
  const form = container.querySelector("form");
  const status = form.querySelector('[role="status"]');
  const copy = form.querySelector(".copy-draft");
  const send = prepareDelivery?.(form, status, copy);
  function check(el) {
    const error = fieldError(el.name, el.value, el.validity.typeMismatch);
    el.setAttribute("aria-invalid", String(Boolean(error)));
    form.querySelector("#err-" + el.name).textContent = error;
    return !error;
  }
  form.addEventListener("input", ({ target }) => {
    if (target.getAttribute("aria-invalid") === "true") check(target);
    status.textContent = "";
    copy.hidden = true;
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const invalid = fields
      .map(([key]) => form.elements.namedItem(key))
      .filter((el) => !check(el));

    if (invalid.length) {
      status.textContent = "Check the highlighted fields. Nothing was sent.";
      invalid[0].focus();
      return;
    }
    if (form.elements._gotcha.value) {
      status.textContent = "Unable to submit. Please use LinkedIn.";
      return;
    }

    copy.hidden = false;
    if (send) return send();
    status.textContent = "Draft ready. Nothing was sent.";
  });
  copy.onclick = async () => {
    const draft = fields
      .map(([key, label]) => [label, form.elements.namedItem(key).value.trim()])
      .filter(([, v]) => v)
      .map(([label, v]) => label + "\n" + v)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(draft);
      status.textContent = "Draft copied. Paste it into LinkedIn to send it.";
    } catch {
      status.textContent =
        "Copy unavailable. Select your text and copy it manually.";
    }
  };
}
