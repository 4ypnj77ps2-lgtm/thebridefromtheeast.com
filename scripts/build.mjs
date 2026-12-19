// Builds public/index.html from the editable content in ./content and the
// design in ./site. Adeline edits ./content through Pages CMS (see .pages.yml);
// every save is a commit to main, and Cloudflare runs this script before it
// deploys (see "build" in wrangler.jsonc).
//
// Run by hand:  npm run build
//
// The script is forgiving on purpose: a missing or empty field is skipped
// rather than breaking the page. It only fails if a content file is not
// valid JSON, and then Cloudflare keeps the last good version live.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

function load(name) {
  const p = join(root, "content", name + ".json");
  if (!existsSync(p)) return {};
  try {
    const data = JSON.parse(readFileSync(p, "utf8"));
    return data && typeof data === "object" ? data : {};
  } catch (err) {
    throw new Error(`content/${name}.json is not valid JSON: ${err.message}`);
  }
}

const esc = (v) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
const str = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const list = (v) => (Array.isArray(v) ? v.filter((x) => x != null && x !== "") : []);
const texts = (v) => list(v).map(str).filter(Boolean);
// Image paths: only site-relative paths or https URLs.
const img = (v, fallback) => {
  const s = str(v);
  if (/^https:\/\//i.test(s)) return s;
  if (s) return "/" + s.replace(/^\/+/, "");
  return fallback;
};
// Links: only http(s) and mailto.
const href = (v) => {
  const s = str(v);
  if (!s) return "";
  if (/^(https?:|mailto:)/i.test(s)) return s;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return "https://" + s;
  return "";
};

const top = load("top");
const about = load("about");
const refl = load("reflection");
const speak = load("speaking");
const evts = load("events");
const invite = load("invite");
const settings = load("settings");

const name = str(top.name) || "Adeline Khouri";
const css = read("site/style.css");
const js = read("site/page.js");

// Upcoming talks: keep those from today on, soonest first. The page also hides
// any that pass between rebuilds (see site/page.js).
const today = new Date().toISOString().slice(0, 10);
const events = list(evts.events)
  .map((e) => ({
    date: str(e.date).slice(0, 10),
    title: str(e.title),
    place: str(e.place),
    link: href(e.link),
  }))
  .filter((e) => e.title && (!/^\d{4}-\d{2}-\d{2}$/.test(e.date) || e.date >= today))
  .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));

const fmtDate = (d) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  return new Date(d + "T12:00:00Z").toLocaleDateString("en-US", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
};

const p = (t, attrs = "") => (str(t) ? `<p${attrs}>${esc(t)}</p>` : "");
const h = (tag, t, attrs = "") => (str(t) ? `<${tag}${attrs}>${esc(t)}</${tag}>` : "");

const areas = texts(about.areas);
const roles = list(about.roles).filter((r) => str(r?.organization) || str(r?.role));
const themes = texts(refl.themes);
const talks = list(speak.talks).filter((t) => str(t?.title) || str(t?.description));
const closing = str(refl.closing);
const highlight = str(refl.closing_highlight);

const eventsHtml = events.length
  ? `
      <div class="events" id="upcoming">
        ${h("h3", str(evts.title) || "Upcoming talks")}
        ${p(evts.intro)}
        <ul class="roles">
${events
  .map(
    (e) =>
      `          <li${e.date ? ` data-date="${esc(e.date)}"` : ""}><b>${e.link ? `<a href="${esc(e.link)}">${esc(e.title)}</a>` : esc(e.title)}</b><span>${esc([fmtDate(e.date), e.place].filter(Boolean).join(" · "))}</span></li>`
  )
  .join("\n")}
        </ul>
      </div>`
  : "";

// Calendly (or any booking page): shown only once a link is filled in.
const bookingLink = /^https:\/\//i.test(href(invite.booking_link)) ? href(invite.booking_link) : "";
const bookingHtml = bookingLink
  ? `
        <div class="booking">
          ${p(invite.booking_text)}
          <a class="btn" href="${esc(bookingLink)}" target="_blank" rel="noopener">${esc(str(invite.booking_button) || "Book a call")}</a>
        </div>`
  : "";

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(str(settings.page_title) || name)}</title>
<meta name="claude:search" content="A one-page speaker website for a Theology of the Body educator and international speaker. Visitors read her biography and a personal reflection, see her talk themes, and send a speaking invitation through a form. Full-width hero of a historic landscape painting of a Lebanese valley with a large white serif name and outlined buttons, then calm white and rose sections.">
<meta name="description" content="${esc(settings.search_description)}">
<link rel="icon" href="img/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;1,500&family=Karla:wght@400;600&display=swap">
<style>
${css}</style>
</head>
<body>
<!-- Built by scripts/build.mjs from ./content. Edit the content files (or use Pages CMS), not this file. -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><symbol id="syrcross" viewBox="-50 -50 100 100"><path d="M-7-34h14v27h27v14H7v27H-7V7h-27V-7h27z" fill="currentColor"/><g fill="currentColor"><circle cx="0" cy="-41" r="6"/><circle cx="-7" cy="-36" r="4.5"/><circle cx="7" cy="-36" r="4.5"/><circle cx="0" cy="41" r="6"/><circle cx="-7" cy="36" r="4.5"/><circle cx="7" cy="36" r="4.5"/><circle cx="-41" cy="0" r="6"/><circle cx="-36" cy="-7" r="4.5"/><circle cx="-36" cy="7" r="4.5"/><circle cx="41" cy="0" r="6"/><circle cx="36" cy="-7" r="4.5"/><circle cx="36" cy="7" r="4.5"/></g></symbol></defs></svg>
<main id="top">
  <section class="hero">
    <img class="scene" src="${esc(img(top.hero_image, "/img/hero.jpg"))}" alt="" width="1800" height="1264" fetchpriority="high">
    <div class="shade"></div>
    <header class="top">
      <a class="brand" href="#top"><img src="img/mark.jpg" alt="" width="60" height="60">${esc(name)}</a>
      <nav aria-label="Main">
        <a class="hide-sm" href="#about">About</a>
        <a class="hide-sm" href="#reflection">Reflection</a>
        <a href="#speaking">Speaking</a>
        <a class="pill" href="#invite">Invite her</a>
      </nav>
    </header>
    <div class="hero-in" style="position:relative">
      <div class="archframe" aria-hidden="true"><svg viewBox="0 0 400 300" preserveAspectRatio="none"><path d="M10 300V140A190 130 0 0 1 390 140V300" fill="none" stroke="#e9d3a6" stroke-opacity=".7" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="M22 300V142A178 120 0 0 1 378 142V300" fill="none" stroke="#e9d3a6" stroke-opacity=".35" stroke-width="1" vector-effect="non-scaling-stroke"/></svg></div>
      <svg class="orn" style="color:#e9d3a6;margin:0 auto 12px;width:40px;height:40px" aria-hidden="true"><use href="#syrcross"/></svg>
      ${p(top.kicker, ' class="kicker"')}
      <h1>${esc(name)}</h1>
      ${p(top.lead, ' class="lead"')}
      <div class="btns">
        <a class="btn" href="#invite">Invite Adeline to speak</a>
        <a class="btn" href="#about">Read her story</a>
        <a class="btn" href="#reflection">From Lebanon, for the Church</a>
      </div>
    </div>
  </section>
  <div class="frieze" aria-hidden="true"></div>

  <section class="band welcome">
    <div class="wrap">
      <div>
        ${h("h2", top.welcome_title)}
        ${p(top.welcome_text)}
      </div>
      <a class="btn" href="#invite">${esc(str(top.welcome_button) || "Invite her to your event")}</a>
    </div>
  </section>

  <section class="band parch" id="about">
    <div class="wrap about">
      <figure class="portrait">
        <img src="${esc(img(about.photo, "/img/adeline.jpg"))}" alt="${esc(str(about.photo_description) || name)}" width="680" height="820">
      </figure>
      <div>
        <svg class="orn" aria-hidden="true"><use href="#syrcross"/></svg>
        ${p(about.label, ' class="label"')}
        ${h("h2", about.title)}
        ${texts(about.paragraphs).map((t) => p(t)).join("\n        ")}
${areas.length ? `        <ul class="vision" aria-label="Areas of her work">\n          ${areas.map((a) => `<li>${esc(a)}</li>`).join("")}\n        </ul>` : ""}
      </div>
${roles.length ? `      <ul class="roles">\n${roles.map((r) => `        <li><b>${esc(str(r.organization))}</b><span>${esc(str(r.role))}</span></li>`).join("\n")}\n      </ul>` : ""}
    </div>
  </section>

  <section class="band alt parch reflect" id="reflection">
    <div class="wrap">
      <svg class="orn" aria-hidden="true"><use href="#syrcross"/></svg>
        ${p(refl.label, ' class="label"')}
      <blockquote>
        ${p(refl.opening_line, ' class="big"')}
        ${texts(refl.paragraphs).map((t) => p(t)).join("\n        ")}
${themes.length ? `        <div class="words" aria-label="Themes">${themes.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
        ${closing || highlight ? `<p>${esc(closing)}${closing && highlight ? " " : ""}${highlight ? `<em>${esc(highlight)}</em>` : ""}</p>` : ""}
      </blockquote>
      ${p(refl.signature, ' class="sig"')}
    </div>
  </section>

  <section class="band" id="speaking">
    <div class="wrap">
      <svg class="orn" aria-hidden="true"><use href="#syrcross"/></svg>
        ${p(speak.label, ' class="label"')}
      ${h("h2", speak.title)}
      ${p(speak.intro)}
${talks.length ? `      <div class="grid">\n${talks.map((t) => `        <div class="card">${h("h3", t.title)}${p(t.description)}</div>`).join("\n")}\n      </div>` : ""}${eventsHtml}
      ${p(speak.note, ' class="note"')}
    </div>
  </section>

  <section class="band alt parch invite" id="invite">
    <div class="wrap">
      <div>
        <svg class="orn" aria-hidden="true"><use href="#syrcross"/></svg>
        ${p(invite.label, ' class="label"')}
        ${h("h2", str(invite.title) || "Invite Adeline to speak")}
        ${p(invite.intro)}${bookingHtml}
      </div>
      <form id="inq" method="post" action="/api/speaking-inquiry" novalidate>
        <p class="status" id="status" role="status" aria-live="polite" hidden></p>
        <div class="f"><label for="name">Your name <span class="req">*</span></label><input id="name" name="name" autocomplete="name" required maxlength="200"></div>
        <div class="f"><label for="email">Email <span class="req">*</span></label><input id="email" name="email" type="email" autocomplete="email" required maxlength="320"></div>
        <div class="f"><label for="organization">Organization <span class="req">*</span></label><input id="organization" name="organization" required maxlength="300"></div>
        <div class="f"><label for="event_type">Type of event</label><input id="event_type" name="event_type" placeholder="Conference, retreat, keynote" maxlength="200"></div>
        <div class="f"><label for="event_date">Date</label><input id="event_date" name="event_date" maxlength="100"></div>
        <div class="f"><label for="location">City and country</label><input id="location" name="location" maxlength="300"></div>
        <div class="f full"><label for="message">Tell us about your event <span class="req">*</span></label><textarea id="message" name="message" required maxlength="6000"></textarea></div>
        <div class="hp" aria-hidden="true"><label for="website">Leave this empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
        <div class="f full"><button class="btn solid" type="submit" id="send">Send invitation</button></div>
      </form>
    </div>
  </section>
</main>

<footer>
  <img class="logo" src="img/logo.png" alt="The little bride from the East" width="521" height="700">
  <div class="wrap">
    <span>&copy; <span id="yr">${new Date().getFullYear()}</span>${str(settings.footer_text) ? " " + esc(settings.footer_text) : ""}</span>
    <a href="#top">Back to top</a>
  </div>
</footer>

<script>
${js}</script>
</body>
</html>
`;

// Drop lines left empty by fields she left blank.
const out = html.replace(/\n[ \t]*(?=\n)/g, "");
writeFileSync(join(root, "public", "index.html"), out);
console.log(`Built public/index.html (${events.length} upcoming talk${events.length === 1 ? "" : "s"})`);
