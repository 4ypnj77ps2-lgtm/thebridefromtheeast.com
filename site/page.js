{
  const yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();
  // Hide talks whose date has passed since the page was last built.
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = document.getElementById("upcoming");
  if (upcoming) {
    upcoming.querySelectorAll("li[data-date]").forEach((li) => { if (li.dataset.date < today) li.remove(); });
    if (!upcoming.querySelector("li")) upcoming.remove();
  }
  // Tabs on extra pages: click or use the arrow keys.
  document.querySelectorAll("[data-tabs]").forEach((box) => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const select = (t) => tabs.forEach((x) => {
      const on = x === t;
      x.setAttribute("aria-selected", on);
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    });
    tabs.forEach((t, i) => {
      t.addEventListener("click", () => select(t));
      t.addEventListener("keydown", (ev) => {
        const d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
        if (!d) return;
        const n = tabs[(i + d + tabs.length) % tabs.length];
        select(n); n.focus(); ev.preventDefault();
      });
    });
  });
  const form = document.getElementById("inq");
  const status = document.getElementById("status");
  const btn = document.getElementById("send");
  const show = (msg, ok) => { status.hidden = false; status.textContent = msg; status.className = "status " + (ok ? "ok" : "bad"); };
  const clear = () => {
    form.querySelectorAll(".err").forEach((e) => e.remove());
    form.querySelectorAll("[aria-invalid]").forEach((e) => e.removeAttribute("aria-invalid"));
    status.hidden = true;
  };
  const mark = (errors) => {
    for (const [field, msg] of Object.entries(errors)) {
      const el = form.elements[field];
      if (!el) continue;
      el.setAttribute("aria-invalid", "true");
      const p = document.createElement("p");
      p.className = "err"; p.id = field + "-err"; p.textContent = msg;
      el.setAttribute("aria-describedby", p.id);
      el.insertAdjacentElement("afterend", p);
    }
  };
  if (form && new URLSearchParams(location.search).get("error")) show("Something went wrong. Please check the form and try again.", false);
  if (form) form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    clear();
    const local = {};
    for (const f of ["name", "email", "organization", "message"]) if (!form.elements[f].value.trim()) local[f] = "This field is required.";
    const em = form.elements.email.value.trim();
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) local.email = "Please enter a valid email address.";
    if (Object.keys(local).length) { mark(local); show("Please check the highlighted fields.", false); return; }
    btn.disabled = true;
    try {
      const res = await fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) { form.reset(); show("Thank you! Your invitation was sent, and we'll reply soon.", true); }
      else { mark(data.errors || {}); show((data.errors && data.errors._form) || "Please check the highlighted fields.", false); }
    } catch {
      show("This preview can't send messages yet. The form will work on the live site.", false);
    } finally { btn.disabled = false; status.scrollIntoView({ block: "nearest" }); }
  });
}

