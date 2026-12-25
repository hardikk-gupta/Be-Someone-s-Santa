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
