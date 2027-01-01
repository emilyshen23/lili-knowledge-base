# Emily's library

A personal design library: references, portfolios, tools and notes. Anyone with the link can browse it view only; only the owner can make changes (see "Owner editing" below). Paste a link or a screenshot; it grabs a preview image and (optionally) Claude files it for you: title, summary, tags, discipline, platform, collection and folder.

## Deploy to Vercel (about 10 minutes)

1. **Put this folder on GitHub.** New repo → upload these files (or `git init`, commit, push).
2. **Import it in Vercel.** vercel.com → Add New → Project → pick the repo. Framework preset: **Other**. Leave build settings empty. Deploy (it'll show a "no database" message until step 3; that's expected).
3. **Add storage** (project → Storage tab):
   - Create → **Neon** (Postgres) → connect to this project. This sets `DATABASE_URL`.
   - Create → **Blob** → connect to this project. This sets `BLOB_READ_WRITE_TOKEN`.
4. **Add environment variables** (optional; project → Settings → Environment Variables):
   - `ANTHROPIC_API_KEY`: turns on Claude filing. console.anthropic.com → API keys.
   - `MICROLINK_API_KEY`: optional, only if you want more than ~50 portfolio screenshots a day.
5. **Redeploy** (Deployments → ⋯ → Redeploy) so the new variables load.
6. Open the site. Your starter library loads on the first visit, and previews fill in while the page is open.

## Owner and guests

Set an `EDIT_KEY` environment variable in Vercel (it's the owner password) and redeploy. Visitors then see a small
screen: **I'm the owner** asks for the password once per device (the browser remembers it), and **I'm a guest** gives
view-only access: browse, search and open links, nothing else. The server rejects any change without the password, and
wrong guesses are slowed down. "Log out" / "Owner log in" sit at the bottom of the sidebar. With no `EDIT_KEY` set
(e.g. `npm run local`), there's no screen and everything is editable.

## Using it

- **Home** shows your folders as cards with previews and subfolders, so you can go straight to what you need. **All items** is everything in one grid.
- **Inspo** (the toggle at the top left, or press **H**) shows only pictures. Click to heart them, switch pages with the arrow keys, then **Send to agent** (or **Enter**) copies their images, links and your comments for Claude or Codex. While you write the comment, everything you hearted comes to the centre marked A, B, C, so you can say "colours from A, layout from B"; the agent gets the same letters. References saved with a video play as they scroll into view.
- **Screenshots** is a visual library: paste (⌘V) or drop images on that page and each one saves instantly. With an Anthropic key, Claude tags them (pattern, style, colours, app, text in the image) so search finds them later.
- **⌘K** or paste anywhere: add links (one per line = one card each), screenshots, GIFs, screen recordings, or a whole doc (your build + QA workflow can go straight into a Workflow card).
- **Vetted / To review**: whether you've actually looked through something. New saves start as To review.
- **★ Try soon**: things to try out (DialKit is already there).
- **Folders**: + to make one, ··· to rename, nest, or delete. Drag cards onto a folder, or select several and use Move.
- **Collections** are made automatically from UI patterns (e.g. "Success screens").
- Portfolio folders show bigger cards with a live screenshot of the site. Use **New screenshot** in an item's panel to retake one.

## Running it on your computer

No install, database or Vercel account needed, just Node 20+:

```
npm run local
```

Then open http://localhost:3000. Your data saves to `.local/library.json` and uploads to `.local/files/` (both git-ignored). To turn on Claude filing, make a `.env.local` file next to `package.json` with `ANTHROPIC_API_KEY=sk-ant-...`, then restart.

To run against your real Vercel database instead: `npm install`, `npx vercel link`, `npx vercel env pull .env.local`, `npx vercel dev`.

## How it's built (for when you want to change things)

```
public/            the front end. No framework, no build step
  index.html       page structure
  app.css          all styling (colours and fonts are variables at the top)
  app.js           everything the page does: rendering, quick add, drawer, cursor
api/               one serverless function per file, each exports GET/POST/PATCH/DELETE
  session.js       what's configured (Claude, storage)
  items.js         list everything, create an item
  item.js          edit or delete one item
  folders.js       create, rename, nest, delete folders
  upload.js        save an image or video to Blob
  preview.js       share image or screenshot for a link
  enrich.js        Claude files an item
  seed.js          your starter library
lib/               shared server code (database, files, Claude prompt, page reading)
  seed-data.js     your resource + portfolio lists. Edit here before loading if you like
```

Data is two Postgres tables (`items`, `folders`), each row an id plus a JSON document, so adding a field doesn't need a migration.

## Known limits

- Uploads max out at 4.4 MB each (a Vercel function limit). Big images are shrunk automatically; trim long screen recordings.
- Free screenshots are ~50 a day. If you hit the limit, the rest load on a later visit.
- X/Twitter, TikTok and Instagram links don't get screenshots (they show a login wall); add your own screenshot to those.
- Ask, Health and All pages are placeholders for later.

## Motion

Motion here explains where you went, and the more often you see it the less of it there is.

- Unrelated places (sidebar tabs, Library / Inspo, pages in Inspo): a gentle fade.
- Into a folder or back out: a slight scale with the fade, growing in and settling out.
- Opening or closing anything over the page (items, dialogs, menus): one soft fade with a barely there scale. No slides, no morphing.
- Things in order (stepping through items in the side panel): a 10px nudge with a crossfade.
- One focus at a time: when a panel moves, what's inside it stays still.
- Sending references from Inspo is the one bigger moment, and it stays near the button.

## Connect it to Claude

`api/mcp.js` is a small read-only MCP server, so Claude can read what you last sent from Inspo.

1. In Claude, open Connectors, then **Add custom connector**.
2. Paste `https://<your site>/api/mcp` and choose **No sign-in**.
3. In any chat, ask for "my latest inspo". It gets your note, the links, and one numbered picture of the set.

Anyone who has that address can read your last 20 sends and their notes, the same way anyone can view the site. Notes about people are left out.

## Staying up to date

A tab left open checks `/api/version` when you come back to it, and every five minutes. If a newer
version is live it reloads, or offers a Refresh button if you have something open. Preview links are
fixed copies that never update, so they show a button to the live hub.
