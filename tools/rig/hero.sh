#!/bin/sh
# one generated hero from download to game file.  usage: tools/rig/hero.sh <src.glb> <name> <donor_raw.glb> [triangles] [landmarks by hand, see rig.py] [texture size]   (run from the repo root)
set -e
ROOT=$(pwd); python3 -I tools/rig/rig.py "$1" "$3" /tmp/_rig_$2.glb ${4:-16000} 0 "$5" 2>&1 | grep "landmarks\|rigged\|lifted\|swung\|Error\|Trace" || true
cd ${GLTF_TOOLS:-$ROOT/tools} && "$ROOT/tools/rig/pack.sh" /tmp/_rig_$2.glb "$ROOT/static/models/$2.glb" ${6:-1024} 2>&1 | tail -1
