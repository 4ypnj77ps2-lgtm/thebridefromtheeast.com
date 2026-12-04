import { FORMS, validate } from "./forms.js";
import schema from "../migrations/0001_create_submissions.sql";

// Routes handled by the Worker. Everything else is a static file from ./public.
//   POST /api/class-signup
//   POST /api/speaking-inquiry
//   POST /api/contact
//
// Forms work with or without JavaScript:
//   - public/js/forms.js submits with fetch and asks for JSON back.
//   - A plain HTML submit gets a 303 redirect to /thanks/ (or back with ?error=1).

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/api\/([a-z-]+)\/?$/);

    if (!match || !FORMS[match[1]]) {
      return json({ ok: false, error: "Not found" }, 404);
    }
    if (request.method !== "POST") {
      return json({ ok: false, error: "Method not allowed" }, 405, { Allow: "POST" });
    }

    const formName = match[1];
    const wantsJson = (request.headers.get("Accept") || "").includes("application/json");

    let input;
    try {
      input = await readBody(request);
    } catch {
      return respondError(wantsJson, url, formName, 400, { _form: "Could not read the form." });
    }

    // Honeypot: real people never fill in the hidden "website" field.
    // Pretend it worked so bots don't learn anything.
    if (input.website) {
      return respondOk(wantsJson, url, formName);
    }

    const result = validate(formName, input);
    if (result.errors) {
      return respondError(wantsJson, url, formName, 422, result.errors);
    }

    const { table } = FORMS[formName];
    const cols = Object.keys(result.values);
    const meta = {
      user_agent: (request.headers.get("User-Agent") || "").slice(0, 500),
      ip_country: request.cf?.country || null,
    };
    const allCols = [...cols, "user_agent", "ip_country"];
    const sql = `INSERT INTO ${table} (${allCols.join(", ")}) VALUES (${allCols.map(() => "?").join(", ")})`;
    const params = [...cols.map((c) => result.values[c]), meta.user_agent, meta.ip_country];

    try {
      await ensureSchema(env.DB);
      await env.DB.prepare(sql).bind(...params).run();
    } catch (err) {
      console.error("D1 insert failed", formName, err);
      return respondError(wantsJson, url, formName, 500, {
        _form: "Something went wrong saving your message. Please try again or email us directly.",
      });
    }

    // TODO: email notification to the site owner (e.g. Cloudflare Email Routing
    // "send_email" binding, or a provider like Resend/Postmark). Use
    // ctx.waitUntil(...) so the visitor doesn't wait on the email.

    return respondOk(wantsJson, url, formName);
  },
};

// The database is created automatically on first deploy, empty. Create the
// tables the first time a form is sent (each statement is IF NOT EXISTS, so
// this is safe to repeat). Runs once per Worker instance.
let schemaReady;
function ensureSchema(db) {
  schemaReady ??= db
    .batch(
      schema
        .replace(/--.*$/gm, "")
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => db.prepare(s)),
    )
    .catch((err) => {
      schemaReady = undefined;
      throw err;
    });
  return schemaReady;
}

async function readBody(request) {
  const type = request.headers.get("Content-Type") || "";
  if (type.includes("application/json")) {
    const data = await request.json();
    return data && typeof data === "object" ? data : {};
  }
  const form = await request.formData();
  const out = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") out[k] = v;
  return out;
}

function respondOk(wantsJson, url, formName) {
  if (wantsJson) return json({ ok: true });
  return Response.redirect(new URL(`/thanks/?form=${formName}`, url.origin).toString(), 303);
}

function respondError(wantsJson, url, formName, status, errors) {
  if (wantsJson) return json({ ok: false, errors }, status);
  const back = { "class-signup": "/class/", "speaking-inquiry": "/speaking/", contact: "/contact/" }[formName];
  return Response.redirect(new URL(`${back}?error=1#form`, url.origin).toString(), 303);
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}
