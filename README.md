# bridefromtheeast.com

The website for The Bride from the East: Theology of the Body through Eastern Christian spirituality.

Everything runs on Cloudflare: the pages are static files served by **Cloudflare Workers (static assets)**, and the forms post to a small Worker that saves each submission in a **Cloudflare D1** database.

## Editing the words and photos (no code)

All of Adeline's text and photos live in small files in `content/`, and `scripts/build.mjs` turns them into the finished site in `dist/` (a copy of `public/` plus the built pages) on every deploy. The design (`site/style.css`, `site/page.js` and the layout in `scripts/build.mjs`) stays the same whatever she types.

Adeline edits the content with **[Pages CMS](https://app.pagescms.org)**: she signs in with her GitHub account, opens this repository, and gets plain forms (Top of the page, About Adeline, Reflection, Speaking topics, Upcoming talks, Invitation form, Search and footer). Photos upload to `public/img`. Saving commits to `main`, and Cloudflare redeploys about a minute later. The editor screens are defined in `.pages.yml`.

She can also add **extra pages** (`content/pages/*.json`, one file per page, the file name is the web address). Each page has a header picture, a title and a stack of sections she picks from: text, cards (2 to 4 side by side), tabs, picture, quote and button (Email Adeline, Book a call, invitation form or any link). Pages marked "Show in the menu" appear in the top menu on computers and in the footer. To add a new kind of section, add a component in `.pages.yml`, list it under the page's `sections` blocks, and add a function with the same name to `BLOCKS` in `scripts/build.mjs`.

`dist/` is generated and not stored in git, so don't edit it. If a content file ever has a mistake the build can't read, the deploy fails and the previous version of the site stays live.

## What's here

```
content/                Adeline's words and photo paths (edited in Pages CMS)
content/pages/          Extra pages, one JSON file each
site/style.css          All styles
site/page.js            Year in footer, hides past talks, sends the invitation form
scripts/build.mjs       Builds dist/ (homepage + extra pages) from content/ + site/ + public/
.pages.yml              Pages CMS editor screens
public/                 Static files served as-is (images, 404, thanks page)
src/index.js            Worker: POST /api/speaking-inquiry (and other form routes)
src/forms.js            Which fields each form accepts, required fields, max lengths
migrations/             D1 tables
wrangler.jsonc          Cloudflare config (build command, assets, D1, custom domain)
```

## How it deploys

The site lives in its own Cloudflare account ("Bride from the East"), separate from any other sites. The Worker `bridefromtheeast` is connected to this GitHub repo (Workers Builds), so **every push to `main` deploys the site automatically**.

The D1 database is created automatically on the first deploy (see `wrangler.jsonc`), and the Worker creates its tables from `migrations/0001_create_submissions.sql` the first time a form is sent. To change tables later, add a new numbered `.sql` file in `migrations/` and run `npm run db:migrate:remote`.

### Custom domain

`bridefromtheeast.com` is registered in the same Cloudflare account as the Worker. The `routes` block in `wrangler.jsonc` attaches it on every deploy, and Cloudflare creates the DNS records and SSL certificates for `bridefromtheeast.com` and `www.bridefromtheeast.com`. If the domain has old DNS records for `@` or `www` (for example from a parking page), delete them in **DNS → Records** first.

To send `www` to the bare domain instead of serving both: **Rules → Redirect Rules → Create rule** using the "Redirect from WWW to root" template.

### Deploying by hand

You need [Node.js](https://nodejs.org) 20 or newer.

```sh
npm install
npx wrangler login     # opens a browser to sign in to Cloudflare
npm run deploy
```

## Run it locally

```sh
npm run db:migrate:local     # first time only
npm run dev                  # builds the page, then http://localhost:8787
```

Local form submissions go to a local copy of the database in `.wrangler/`, not the live one.

## Reading form submissions

Until email notifications are added, submissions live only in D1. To see them:

- **Dashboard:** Storage & Databases → D1 → the `bridefromtheeast-…` database → **Console**, then run e.g.
  `SELECT * FROM class_signups ORDER BY created_at DESC;`
- **Command line:**
  ```sh
  npx wrangler d1 execute DB --remote --command "SELECT * FROM speaking_inquiries ORDER BY created_at DESC"
  ```
- To export the waitlist: `npx wrangler d1 export DB --remote --table class_signups --output waitlist.sql`, or copy results from the dashboard console.

Each table has a `status` column (e.g. `waitlist`, `registered`; `new`, `contacted`, `booked`) you can update as you follow up.

## Giving the site owner admin access

The site is for a friend, and she should end up owning it. Two parts:

1. **Cloudflare (domain, hosting, database):** in the Cloudflare dashboard, **Manage Account → Members → Invite**, enter her email, and give her the **Administrator** role (or **Super Administrator** if she should be able to manage billing and members). Longer term, the cleanest setup is for the domain and Worker to live in *her* Cloudflare account with Rachel invited as a member; domains can be moved between accounts with Cloudflare's account-to-account domain transfer.
2. **GitHub (code):** repo **Settings → Collaborators → Add people**, or transfer the repo to her account under **Settings → General → Danger Zone → Transfer ownership**.

## To do

- [ ] **Copy**: Adeline reviews her text in Pages CMS.
- [ ] **Email notifications**: see the `TODO` in `src/index.js`. Options: Cloudflare Email Routing's `send_email` binding (free, sends to a verified address) or a provider like Resend or Postmark.
- [ ] **Payments**: undecided whether the class takes payment. If yes, Stripe Checkout fits well: add a `/api/checkout` route and a migration adding payment columns to `class_signups`.
- [ ] **Spam**: forms have a hidden honeypot field. If spam gets through, add [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/).
- [ ] **Analytics**: turn on Cloudflare Web Analytics (free, no cookie banner needed) in the dashboard.
