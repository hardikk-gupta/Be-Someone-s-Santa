# Be Someone's Santa

An interactive Christmas experience: Santa's flying sleigh, snow you can play with, layered fortune cards that can be personalized and shared, and a communal Christmas tree with named ornaments. Built with Three.js, Blender and Cloudflare D1.

## Run locally (Node.js 24+)

```sh
npm ci
npm run build
npm test
npm run dev
```

Open http://localhost:4173. The local server uses an **in-memory SQLite database** to exercise the gift and shared-tree APIs, so local test data disappears on restart. No credentials are required. The browser uses a lightweight 2D fallback if WebGL is unavailable.

## Structure

- `imported/website/` — the current complete web experience, including the glass UI, 3D scene, card styles, snow, ornament controls, shaders, textures, fonts and the GLB cast.
- `imported/blender/` — editable Blender scene, source generation scripts and renders.
- `src/api.js` — Worker HTTP API for gifts, tree ornaments, reports and rate limits.
- `drizzle/` — ordered D1 schema migrations (apply once, in sequence).
- `scripts/` — portable build, development server, validation, and API regression tests.
- `src/app.js`, `src/glass-card.js`, `src/index.html`, `src/style.css`, `assets/` — earlier implementation and source assets retained for reference.

## Deploy

The build generates an ES module Worker at `dist/server/index.js`, including all web assets. Provision your own Cloudflare D1 database, configure the Worker with a D1 binding named `DB`, and apply the SQL migrations in `drizzle/` in ascending order. Configure the actual deployment URL in the Open Graph metadata in `imported/website/index.html` for link previews.

For ChatGPT Sites, connect a Site to the source, set its project ID in `.openai/hosting.json`, and use the supplied build command. The active Site's ID, access configuration, credentials, database contents and production gift tokens are deliberately excluded. New hosting uses a new database unless you explicitly migrate data.

The bundled Three.js and font license files are retained. The editable model, textures, source and current UI are included.

## Vercel deployment

The repository now builds on a clean checkout with `npm run build`. The Vercel configuration serves the generated `dist/public` site and routes the API through a Node.js function. Gift links are rewritten to the experience.

For persistent gifts and ornaments, create a D1 database under your Cloudflare account and apply each SQL migration in `drizzle/` once, in filename order. Then configure these **server-side** environment variables in the Vercel project (not in Git or any browser-exposed file):

- CLOUDFLARE_ACCOUNT_ID
- CLOUDFLARE_D1_DATABASE_ID
- CLOUDFLARE_API_TOKEN (scoped to D1 Write for the relevant account)

See https://developers.cloudflare.com/d1/cli-commands/ and https://developers.cloudflare.com/api/d1/methods/query/. Without the environment variables, the visual experience still loads, but saving gifts and ornaments returns a clear database-unavailable error. A Vercel deployment is separate from the private ChatGPT Site's managed D1 database; its records do not automatically migrate.

### Shared ChatGPT Sites database

Instead of making a fresh D1 database, you can connect this Vercel frontend to the existing managed Site. Configure `SANTA_SITES_ORIGIN` and the existing Site service credential in Vercel as server-only sensitive environment variables. The backend forwards only the documented gift, tree, ornament and report endpoints to that fixed Site origin, keeps credentials out of client responses, preserves per-visitor cookies, and checks POST origins. This option takes precedence over the independent D1 REST configuration. The Site remains privately hosted; its public experience endpoints are exposed only through the selected Vercel frontend. Do not add these environment values to Git.
