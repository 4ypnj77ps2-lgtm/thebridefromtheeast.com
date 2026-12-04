// Progressive enhancement for forms marked with data-ajax.
// Without JavaScript the form still posts normally and the Worker redirects.
(function () {
  document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  const thanks = document.querySelector("[data-thanks]");
  if (thanks) {
    const form = new URLSearchParams(location.search).get("form");
    const messages = {
      "class-signup": "You're on the list. We'll be in touch soon with next steps.",
      "speaking-inquiry": "Thank you for your inquiry. We'll reply soon.",
      contact: "Thank you for your message. We'll reply soon.",
    };
    if (messages[form]) thanks.textContent = messages[form];
  }

  // Plain (no-JS) submissions that failed come back with ?error=1
  if (new URLSearchParams(location.search).get("error")) {
    const status = document.querySelector(".form-status");
    if (status) showStatus(status, "Something went wrong. Please check the form and try again.", true);
  }

  document.querySelectorAll("form[data-ajax]").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const status = form.querySelector(".form-status");
      const button = form.querySelector('button[type="submit"]');
      clearErrors(form);
      button.disabled = true;

      try {
        const res = await fetch(form.action, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: new FormData(form),
        });
        const data = await res.json().catch(() => ({}));

        if (res.ok && data.ok) {
          const name = form.action.split("/api/")[1];
          location.href = "/thanks/?form=" + encodeURIComponent(name);
          return;
        }
        const errors = data.errors || {};
        for (const [field, msg] of Object.entries(errors)) {
          const input = form.elements[field];
          if (!input) continue;
          input.setAttribute("aria-invalid", "true");
          const p = document.createElement("p");
          p.className = "field-error";
          p.id = field + "-error";
          p.textContent = msg;
          input.setAttribute("aria-describedby", p.id);
          input.insertAdjacentElement("afterend", p);
        }
        showStatus(status, errors._form || "Please check the highlighted fields.", true);
      } catch {
        showStatus(status, "We couldn't send your message. Please check your connection and try again.", true);
      } finally {
        button.disabled = false;
      }
    });
  });

  function showStatus(el, msg, isError) {
    el.hidden = false;
    el.textContent = msg;
    el.className = "form-status " + (isError ? "is-error" : "is-success");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function clearErrors(form) {
    form.querySelectorAll(".field-error").forEach((el) => el.remove());
    form.querySelectorAll("[aria-invalid]").forEach((el) => {
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
    });
    const status = form.querySelector(".form-status");
    if (status) status.hidden = true;
  }
})();
