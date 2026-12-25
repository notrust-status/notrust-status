#!/bin/bash
# After a check: leaves its time and results, and the 99 checks before it, in last-check.txt.
# The file has a branch of its own with a single commit, replaced every time, so it does not
# make the repository grow.
set -euo pipefail
cd "$(dirname "$0")/.."
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
git fetch -q --depth 1 origin last-check
before=$(git show FETCH_HEAD:last-check.txt | { grep ' web:' || true; } | head -n 99)
lines='' check=$now
for f in history/*.yml; do
  slug=$(basename "$f" .yml) status=$(sed -n 's/^status: //p' "$f")
  lines+="$slug $status"$'\n' check+=" $slug:$status"
done
blob=$(printf '%s\n%s%s\n%s\n' "$now" "$lines" "$check" "$before" | git hash-object -w --stdin)
tree=$(printf '100644 blob %s\tlast-check.txt\n' "$blob" | git mktree)
commit=$(git -c user.name=NoTrust -c user.email=info@notrust.now commit-tree "$tree" -m "The last checks")
[ "${1:-}" = --dry-run ] && { git cat-file -p "$blob"; exit; }
git push -q --force origin "$commit:refs/heads/last-check"
