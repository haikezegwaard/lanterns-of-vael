#!/bin/sh
# Builds the static site into ./docs (GitHub Pages can serve that folder directly).
set -e
rm -rf docs && mkdir -p docs
cp -r static/* docs/
npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=docs/game.js "$@"
# Stamp this build into the page so browsers fetch the new script, styles and models instead of their cached copies
V=$(date +%Y%m%d%H%M%S)
sed -i.bak -e "s|href=\"style.css\"|href=\"style.css?v=$V\"|" -e "s|src=\"game.js\"|src=\"game.js?v=$V\"|" -e "s|<title>|<meta name=\"vael:v\" content=\"$V\">\n<title>|" docs/index.html && rm -f docs/index.html.bak
touch docs/.nojekyll
ls -la docs | awk '{print $5, $9}'
