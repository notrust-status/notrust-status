#!/bin/sh
# Publishes page/ as it is in the last commit: the gh-pages branch is that folder and nothing else.
set -e
cd "$(dirname "$0")/.."
git push origin "$(git commit-tree HEAD:page -m "Publish page/ from $(git rev-parse --short HEAD)" $(git ls-remote origin refs/heads/gh-pages | cut -f1 | sed 's/^/-p /')):refs/heads/gh-pages"
