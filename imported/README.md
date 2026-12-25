# Be Someone's Santa: full source

Plain HTML, CSS and JavaScript modules. No build step, no install. Three.js and the fonts are included.

## Run it
Opening `index.html` by double-clicking will not work, because browsers block modules from files. Start any small web server:

    cd website
    python3 -m http.server 8000

Then open http://localhost:8000

## Put it online
Upload the contents of `website/` to any static host (Vercel, Netlify, your own server) over HTTPS. Turn on gzip or brotli for `.txt` files: `models/cast.txt` is about 10 MB before compression.

Gift links use whatever address the site is running on. In `js/main.js`, `HOME` only applies while the page runs inside claude.ai. If you embed your own copy in a frame, set `HOME` to its address.

`index.html` has `og:image` set to `thumb.jpg`. WhatsApp and others need a full address there, so change it to `https://your-domain/thumb.jpg`.

## What you must add on your own host: the shared tree
Gift links work anywhere, because the whole gift is carried inside the link.
Ornaments do NOT save outside claude.ai. The site falls back to showing the ornament for that visit and says so.
To make the tree shared, replace the storage in `js/store.js`. Nothing else in the site touches it. Keep these behaviours:

| Function | Must do |
|---|---|
| `open(callback)` | Load all ornaments, set `mode` to `shared`, call back on every change |
| `hang(ornament, slots)` | Save to the first free branch in the list and return `{ slot, saved }`. Make `slot` unique in the database, so two people can't take one branch. Treat a repeated `key` as the same ornament |
| `report(key)` | Hide that name for everyone |
| `remove(slot)` | Delete an ornament, for you only |

Fields: `slot, key, shape, finish, color, name, at`. Check names and limit posting on the server too. The checks in the page can be bypassed.

## Files
    website/
      index.html, styles.css, thumb.jpg
      js/main.js       journey, forms, sharing
      js/world.js      3D scene, camera, sequences, input
      js/santa.js      Santa's body and performance: riding, walking, sitting, waving
      js/scenery.js    tree, forest, snow, gift, ornaments, name slips
      js/card.js       glass card
      js/cardart.js    the layers printed inside the card
      js/powder.js     playable snow
      js/data.js       fortunes, options, gift link format, name checks
      js/store.js      shared tree storage
      js/tex.js        texture loader
      js/flat.js       version for devices without 3D
      models/cast.txt  Santa, reindeer, sleigh (a GLB file, base64 encoded)
      tex/             textures
      vendor/          Three.js 0.170 (MIT), Caprasimo and Hanken Grotesk (SIL OFL)
    blender/
      santa-reindeer-sleigh.blend   editable models (export the .glb from this)
      santa_cast.py    builds the characters
      foliage.py       builds and renders spruces, cabin, mountain
      fabric.py        cloth, leather, bark and snow textures
      pack.py          renders to web textures
      compress.mjs     shrinks the GLB
      renders/         full-size renders (lossless WebP)

## Changing the models
Edit the `.blend` and export it as `santa-reindeer-sleigh.glb`, keeping every object name (first command below, which keeps the painted shading). Meshes with `Skin` in the name bend with the joints, using the rules at the top of `js/santa.js`, so keep their rest pose (arms 48 degrees out). Then:

    blender -b santa-reindeer-sleigh.blend --python-expr "import bpy; bpy.ops.export_scene.gltf(filepath='santa-reindeer-sleigh.glb', export_format='GLB', export_apply=True, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)"
    node compress.mjs santa-reindeer-sleigh.glb small.glb
    base64 -w0 small.glb > ../website/models/cast.txt      (macOS: base64 -i small.glb -o ../website/models/cast.txt)

## Changing the words
Fortunes are in `js/data.js`. Only add to the end of the list: sent gift links remember a position in it.
