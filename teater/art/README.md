# Models and pictures

Everything the theatre is made of is written as shapes in Python and turned
into meshes by Blender's Python module (`bpy`). Nothing is drawn or modelled by
hand, so anything can be changed in the source and built again.

| File | What it holds |
| --- | --- |
| `sdf.py` | rounded shapes and how they melt together |
| `creatures.py` | the ten monsters: bodies, bones, fur, faces |
| `props.py` | food, frying pan, umbrella, gong, slingshot and so on |
| `scene.py` | footlights, the crest, the moon, the audience and the title |
| `textures.py` | the floor and the sheet of splats |
| `build.py` | mesh, occlusion, bone weights, and the GLB file |
| `pack.mjs` | makes the files smaller and adds a lighter set of triangles for weak phones |

```sh
pip install bpy numpy pillow        # Python 3.13
./all.sh                            # every model (or: ./all.sh lodden kong), then pack.mjs; needs npm ci in the folder above
python textures.py
```
