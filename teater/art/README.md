# Models and pictures

The figures and the props are written as shapes in Python and turned into meshes by
Blender's Python module (`bpy`). The game then draws them flat, with ink lines and tufts
of fur (`../src/gfx/skin.ts`, `ink.ts`). The scenery, the curtain and the people in the
stalls are flat drawings written in the game itself (`../src/gfx/shapes.ts`, `sets.ts`,
`curtain.ts`, `guests.ts`). Nothing is drawn or modelled by hand, so anything can be
changed in the source and built again.

| File | What it holds |
| --- | --- |
| `sdf.py` | rounded shapes and how they melt together; the colour of every point, and which part has a line of its own |
| `cut.py` | cuts the mesh along the borders between two colours, so that every triangle has one colour, and lays the ink lines on them |
| `creatures.py` | the ten monsters, the puppeteer with his doll, and the one with the big shadow: bodies, bones, fur, faces |
| `props.py` | food, frying pan, umbrella, gong, slingshot and so on |
| `scene.py` | footlights, the crest, the moon, the audience and the title |
| `textures.py` | the sheet of splats |
| `icon.ts` | the app's icon, drawn by the game (`npm run icon`) |
| `pictures.ts` | the medals, the samples of the curtains and the posters of the day, drawn by the game (`npm run pictures`) |
| `cards.mjs` | the postcards from the places on the tour, taken in the game itself (`npm run cards`, after `npm run build`; needs ffmpeg) |
| `shop.mjs` | the pictures for Google Play, taken in the game itself (`node art/shop.mjs`, after `npm run build`; needs ffmpeg) |
| `build.py` | mesh, light (from a slightly rounder shape, for calm edges), occlusion, bone weights, and the GLB file |
| `pack.mjs` | makes the files smaller and adds a lighter set of triangles for weak phones |

```sh
pip install bpy numpy pillow        # Python 3.13
./all.sh                            # every model (or: ./all.sh lodden kong), then pack.mjs; needs npm ci in the folder above
python textures.py
```
