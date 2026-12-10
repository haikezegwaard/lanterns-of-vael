#!/bin/sh
# Builds the static site into ./docs (GitHub Pages can serve that folder directly).
set -e
rm -rf docs && mkdir -p docs
cp -r static/* docs/
npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=docs/game.js "$@"
touch docs/.nojekyll
ls -la docs | awk '{print $5, $9}'
