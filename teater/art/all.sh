#!/bin/bash
# Builds the models in parallel, one Blender each.
cd "$(dirname "$0")"
names=${*:-$(python -c "import creatures as c, props as p, dishes as d, scene as s; print(*c.ALL, *p.ALL, *d.ALL, *s.ALL, 'tittel')")}
echo $names | tr ' ' '\n' | xargs -P "$(nproc)" -I{} python build.py {} 2>&1 | grep -E "tris|Error|error|assert|line [0-9]"
node pack.mjs $*
