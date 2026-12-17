#!/bin/sh
# rigged GLB from rig.py -> the small file the game loads (1024 px webp textures, meshopt).  usage: tools/rig/pack.sh in.glb static/models/name.glb [texture size, default 1024]
# run from a folder that has @gltf-transform/cli installed (see tools/package.json)
set -e
npx gltf-transform resize "$1" /tmp/_p1.glb --width ${3:-1024} --height ${3:-1024} >/dev/null
npx gltf-transform webp /tmp/_p1.glb /tmp/_p2.glb --quality 82 >/dev/null
npx gltf-transform meshopt /tmp/_p2.glb "$2" >/dev/null
ls -la "$2" | awk '{print $5, $9}'
