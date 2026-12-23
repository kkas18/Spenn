#!/bin/bash
# Builds the models in parallel, one Blender each.
cd "$(dirname "$0")"
names=${*:-$(python -c "import creatures as c, props as p; print(*c.ALL, *p.ALL)" 2>/dev/null || python -c "import creatures as c; print(*c.ALL)")}
echo $names | tr ' ' '\n' | xargs -P "$(nproc)" -I{} python build.py {} 2>&1 | grep -E "tris|Error|error|assert"
