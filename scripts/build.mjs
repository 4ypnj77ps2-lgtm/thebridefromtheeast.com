// Builds the site into ./dist from the editable content in ./content, the
// design in ./site and the static files in ./public. Adeline edits ./content through Pages CMS (see .pages.yml);
// every save is a commit to main, and Cloudflare runs this script before it
// deploys (see "build" in wrangler.jsonc).
//
// Run by hand:  npm run build
//
// The script is forgiving on purpose: a missing or empty field is skipped
// rather than breaking the page. It only fails if a content file is not
// valid JSON, and then Cloudflare keeps the last good version live.

import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, cpSync, mkdirSync } from "node:fs";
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

// ---- Shared pieces (homepage and extra pages) ------------------------------

const SYMBOLS = "<svg width=\"0\" height=\"0\" style=\"position:absolute\" aria-hidden=\"true\"><defs><symbol id=\"syrcross\" viewBox=\"-50 -50 100 100\"><path d=\"M-7-34h14v27h27v14H7v27H-7V7h-27V-7h27z\" fill=\"currentColor\"/><g fill=\"currentColor\"><circle cx=\"0\" cy=\"-41\" r=\"6\"/><circle cx=\"-7\" cy=\"-36\" r=\"4.5\"/><circle cx=\"7\" cy=\"-36\" r=\"4.5\"/><circle cx=\"0\" cy=\"41\" r=\"6\"/><circle cx=\"-7\" cy=\"36\" r=\"4.5\"/><circle cx=\"7\" cy=\"36\" r=\"4.5\"/><circle cx=\"-41\" cy=\"0\" r=\"6\"/><circle cx=\"-36\" cy=\"-7\" r=\"4.5\"/><circle cx=\"-36\" cy=\"7\" r=\"4.5\"/><circle cx=\"41\" cy=\"0\" r=\"6\"/><circle cx=\"36\" cy=\"-7\" r=\"4.5\"/><circle cx=\"36\" cy=\"7\" r=\"4.5\"/></g></symbol></defs></svg>";

const contactEmail = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(str(settings.contact_email)) ? str(settings.contact_email) : "";

function head({ title, description, search = false }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${search ? `<meta name="claude:search" content="A one-page speaker website for a Theology of the Body educator and international speaker. Visitors read her biography and a personal reflection, see her talk themes, and send a speaking invitation through a form. Full-width hero of a historic landscape painting of a Lebanese valley with a large white serif name and outlined buttons, then calm white and rose sections.">\n` : ""}<meta name="description" content="${esc(description)}">
<link rel="icon" href="/img/favicon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;1,500&family=Karla:wght@400;600&display=swap">
<style>
${css}</style>
</head>
<body>`;
}

// links: [href, label, flag] where flag true = hidden on small screens, "pill" = burgundy button
function topbar(brandHref, links) {
  return `    <header class="top">
      <a class="brand" href="${esc(brandHref)}"><img src="/img/mark.jpg" alt="" width="60" height="60">${esc(name)}</a>
      <nav aria-label="Main">
${links.map(([u, l, f]) => `        <a${f === "pill" ? ' class="pill"' : f ? ' class="hide-sm"' : ""} href="${esc(u)}">${esc(l)}</a>`).join("\n")}
      </nav>
    </header>`;
}

function footer() {
  const links = pages.filter((pg) => pg.menu);
  return `<footer>
  <img class="logo" src="/img/logo.png" alt="The little bride from the East" width="521" height="700">
  <div class="wrap">
${links.length ? `    <nav class="foot-nav" aria-label="Pages">${links.map((pg) => `<a href="/${pg.slug}/">${esc(pg.menuLabel)}</a>`).join("")}</nav>\n` : ""}    <span>&copy; <span id="yr">${new Date().getFullYear()}</span>${str(settings.footer_text) ? " " + esc(settings.footer_text) : ""}</span>
    <a href="#top">Back to top</a>
  </div>
</footer>

<script>
${js}</script>`;
}

// ---- Extra pages: content/pages/*.json, one per page ----------------------
// The file name is the page's address: content/pages/my-talks.json -> /my-talks/

const RESERVED = new Set(["api", "img", "css", "js", "thanks", "index", "404"]);
const pagesDir = join(root, "content", "pages");
const pages = (existsSync(pagesDir) ? readdirSync(pagesDir) : [])
  .filter((f) => f.endsWith(".json"))
  .map((f) => {
    const slug = f.slice(0, -5).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    let data;
    try {
      data = JSON.parse(readFileSync(join(pagesDir, f), "utf8")) || {};
    } catch (err) {
      throw new Error(`content/pages/${f} is not valid JSON: ${err.message}`);
    }
    return { file: f, slug, data };
  })
  .filter((pg) => pg.slug && !RESERVED.has(pg.slug) && !pg.data.hidden && str(pg.data.title))
  .map((pg) => ({
    ...pg,
    title: str(pg.data.title),
    menu: !!pg.data.show_in_menu,
    menuLabel: str(pg.data.menu_label) || str(pg.data.title),
    order: Number(pg.data.menu_order) || 0,
  }))
  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

const menuLinks = (prefix) => pages.filter((pg) => pg.menu).map((pg) => [`/${pg.slug}/`, pg.menuLabel, true]);

// Rich text from the editor (HTML). Pages CMS already removes scripts, inline
// styles and iframes; this is a second, simple safety net.
function cleanHtml(v) {
  return str(v)
    .replace(/<\s*(script|style|iframe|object|embed|form|textarea|select)\b[\s\S]*?<\/\s*\1\s*>/gi, "")
    .replace(/<\/?\s*(script|style|iframe|object|embed|form|input|button|textarea|select|link|meta|base)\b[^>]*>/gi, "")
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+style\s*=\s*("[^"]*"|'[^']*')/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|data|vbscript):[^"']*\2/gi, '$1="#"');
}

const btnLink = (b) => {
  const kind = str(b.kind) || "link";
  if (kind === "email") {
    const to = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(str(b.email)) ? str(b.email) : contactEmail;
    return to ? { url: "mailto:" + to, label: str(b.label) || "Email Adeline", ext: false } : null;
  }
  if (kind === "calendly") {
    const u = href(b.link) || bookingLink;
    return u ? { url: u, label: str(b.label) || str(invite.booking_button) || "Book a call", ext: true } : null;
  }
  if (kind === "invite") return { url: "/#invite", label: str(b.label) || "Invite Adeline to speak", ext: false };
  const u = href(b.link) || (/^\/[\w\-\/#]*$/.test(str(b.link)) ? str(b.link) : "");
  return u && str(b.label) ? { url: u, label: str(b.label), ext: /^https?:/i.test(u) } : null;
};
const button = (bl, solid) =>
  bl ? `<a class="btn${solid ? " solid" : ""}" href="${esc(bl.url)}"${bl.ext ? ' target="_blank" rel="noopener"' : ""}>${esc(bl.label)}</a>` : "";

// One renderer per block type in .pages.yml (components). To add a new kind
// of block: add a component in .pages.yml and a function here with its name.
let tabCount = 0;
const BLOCKS = {
  text: (b) => `${h("h2", b.heading)}<div class="prose">${cleanHtml(b.body)}</div>`,

  cards: (b) => {
    const items = list(b.items).filter((c) => str(c?.title) || str(c?.text));
    if (!items.length) return "";
    const cols = ["2", "3", "4"].includes(str(b.columns)) ? str(b.columns) : "";
    return `${h("h2", b.heading)}${p(b.intro)}
      <div class="grid${cols ? " cols-" + cols : ""}">
${items.map((c) => {
  const bl = btnLink({ kind: "link", link: c.link, label: str(c.link_label) || "Read more" });
  return `        <div class="card">${str(c.image) ? `<img class="card-img" src="${esc(img(c.image))}" alt="" loading="lazy">` : ""}${h("h3", c.title)}${p(c.text)}${bl ? `<p class="card-link"><a href="${esc(bl.url)}">${esc(bl.label)}</a></p>` : ""}</div>`;
}).join("\n")}
      </div>`;
  },

  tabs: (b) => {
    const items = list(b.items).filter((t) => str(t?.label));
    if (!items.length) return "";
    const id = "tabs" + ++tabCount;
    return `${h("h2", b.heading)}
      <div class="tabs" data-tabs>
        <div class="tablist" role="tablist">
${items.map((t, i) => `          <button type="button" role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ""}>${esc(str(t.label))}</button>`).join("\n")}
        </div>
${items.map((t, i) => `        <div class="tabpanel prose" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}"${i ? " hidden" : ""}>${cleanHtml(t.body)}</div>`).join("\n")}
      </div>`;
  },

  image: (b) => {
    if (!str(b.image)) return "";
    return `<figure class="pic${str(b.size) === "wide" ? " wide" : ""}"><img src="${esc(img(b.image))}" alt="${esc(b.description)}" loading="lazy">${str(b.caption) ? `<figcaption>${esc(b.caption)}</figcaption>` : ""}</figure>`;
  },

  quote: (b) => {
    if (!str(b.text)) return "";
    return `<div class="reflect"><svg class="orn" aria-hidden="true"><use href="#syrcross"/></svg><blockquote><p>${esc(b.text)}</p></blockquote>${p(b.attribution, ' class="sig"')}</div>`;
  },

  button: (b) => {
    const bl = btnLink(b);
    if (!bl) return "";
    return `<div class="cta">${h("h2", b.heading)}${p(b.text)}<div class="btns">${button(bl, str(b.style) !== "outline")}</div></div>`;
  },
};

function renderBlock(b) {
  const fn = BLOCKS[str(b?._block)];
  const inner = fn ? fn(b) : "";
  if (!inner) return "";
  const bg = str(b.background);
  const cls = bg === "shaded" ? " alt parch" : bg === "burgundy" ? " welcome" : "";
  return `  <section class="band blk blk-${esc(b._block)}${cls}">
    <div class="wrap">
      ${inner}
    </div>
  </section>`;
}

function renderPage(pg) {
  const d = pg.data;
  tabCount = 0;
  const heroImg = img(d.header_image, img(top.hero_image, "/img/hero.jpg"));
  const nav = [["/#about", "About", true], ["/#speaking", "Speaking", true], ...menuLinks("/"), ["/#invite", "Invite her", "pill"]];
  const sections = list(d.sections).map(renderBlock).filter(Boolean).join("\n");
  const inviteBand = d.invite_banner === false ? "" : `
  <section class="band welcome">
    <div class="wrap">
      <div>
        <h2>Invite Adeline to your event</h2>
        <p>Conferences, retreats, parishes and universities, wherever you are in the world.</p>
      </div>
      <a class="btn" href="/#invite">Invite Adeline to speak</a>
    </div>
  </section>`;
  return `${head({ title: `${pg.title} | ${name}`, description: str(d.search_description) || str(d.intro) || str(settings.search_description) })}
${SYMBOLS}
<main id="top">
  <section class="hero sub">
    <img class="scene" src="${esc(heroImg)}" alt="" width="1800" height="1264" fetchpriority="high">
    <div class="shade"></div>
${topbar("/", nav)}
    <div class="hero-in" style="position:relative">
      <div class="archframe" aria-hidden="true"><svg viewBox="0 0 400 300" preserveAspectRatio="none"><path d="M10 300V140A190 130 0 0 1 390 140V300" fill="none" stroke="#e9d3a6" stroke-opacity=".7" stroke-width="1.5" vector-effect="non-scaling-stroke"/><path d="M22 300V142A178 120 0 0 1 378 142V300" fill="none" stroke="#e9d3a6" stroke-opacity=".35" stroke-width="1" vector-effect="non-scaling-stroke"/></svg></div>
      <svg class="orn" style="color:#e9d3a6;margin:0 auto 12px;width:40px;height:40px" aria-hidden="true"><use href="#syrcross"/></svg>
      ${p(d.kicker, ' class="kicker"')}
      <h1>${esc(pg.title)}</h1>
      ${p(d.intro, ' class="lead"')}
    </div>
  </section>
  <div class="frieze" aria-hidden="true"></div>
${sections}
${inviteBand}
</main>

${footer()}
</body>
</html>
`;
}

// Output goes to ./dist: a copy of ./public plus the built pages.
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });
cpSync(join(root, "public"), dist, { recursive: true });
function writeOut(rel, html) {
  const p = join(dist, rel);
  mkdirSync(dirname(p), { recursive: true });
  // Drop lines left empty by fields she left blank.
  writeFileSync(p, html.replace(/\n[ \t]*(?=\n)/g, ""));
}

const html = `${head({ title: str(settings.page_title) || name, description: str(settings.search_description), search: true })}
<!-- Built by scripts/build.mjs from ./content. Edit the content files (or use Pages CMS), not this file. -->
${SYMBOLS}
<main id="top">
  <section class="hero">
    <img class="scene" src="${esc(img(top.hero_image, "/img/hero.jpg"))}" alt="" width="1800" height="1264" fetchpriority="high">
    <div class="shade"></div>
${topbar("#top", [["#about", "About", true], ["#reflection", "Reflection", true], ["#speaking", "Speaking"], ...menuLinks(""), ["#invite", "Invite her", "pill"]])}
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

${footer()}
</body>
</html>
`;

writeOut("index.html", html);
console.log(`Built the homepage (${events.length} upcoming talk${events.length === 1 ? "" : "s"})`);

// ---- Extra pages ---------------------------------------------------------
for (const pg of pages) {
  writeOut(join(pg.slug, "index.html"), renderPage(pg));
  console.log(`Built /${pg.slug}/${pg.menu ? " (in the menu)" : ""}`);
}
