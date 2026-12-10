#!/bin/sh
# Publishes this folder to GitHub Pages using the GitHub CLI (gh) that is signed in on your own computer.
# First run: creates the public repository, pushes, switches Pages on for /docs. Later runs: commit + push.
# usage: ./deploy.sh ["commit message"]
set -e
cd "$(dirname "$0")"
NAME=lanterns-of-vael
command -v gh >/dev/null || { echo "GitHub CLI missing: brew install gh && gh auth login"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Not signed in: run  gh auth login  first"; exit 1; }
[ -d .git ] || git init -q -b main
git config http.postBuffer 157286400   # the models make the push larger than git's 1 MB default for one HTTPS request
git add -A
git diff --cached --quiet || git commit -q -m "${1:-Update}"
git remote get-url origin >/dev/null 2>&1 || gh repo create "$NAME" --public --source=. --remote=origin
git push -q -u origin main
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
gh api "repos/$REPO/pages" >/dev/null 2>&1 || gh api -X POST "repos/$REPO/pages" -f "source[branch]=main" -f "source[path]=/docs" >/dev/null \
  || echo "Could not switch Pages on - do it once by hand: repository Settings > Pages > Branch main, folder /docs"
REPO=$(gh repo view --json nameWithOwner -q .nameWithOwner)
echo "Game: https://${REPO%%/*}.github.io/${REPO##*/}/   (the first publish takes a minute or two)"
