#!/usr/bin/env bash
# Refuses to go on unless every configured remote is sahiljangra12/vital-parallax, and no CNAME file is present.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
want="sahiljangra12/vital-parallax"
if [ -n "${GITHUB_REPOSITORY:-}" ] && [ "$GITHUB_REPOSITORY" != "$want" ]; then echo "guard: running in $GITHUB_REPOSITORY, expected $want" >&2; exit 1; fi
urls=$(git remote -v | awk '{print $2}' | sort -u)
[ -n "$urls" ] || { echo "guard: no remote" >&2; exit 1; }
while read -r u; do
  slug=$(printf '%s' "$u" | sed -E 's#^(https://([^@/]*@)?github\.com/|git@github\.com:)##; s#\.git$##; s#/$##')
  [ "$slug" = "$want" ] || { echo "guard: remote $slug is not $want" >&2; exit 1; }
done <<< "$urls"
if git ls-files | grep -qiE '(^|/)CNAME$' || [ -e dist/CNAME ] || [ -e public/CNAME ]; then echo "guard: CNAME file is not allowed" >&2; exit 1; fi
echo "guard: ok ($want)"
