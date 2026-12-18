#!/usr/bin/env bash
# Commits tools/explicacoes/opus/ to release after one lane of the Opus job (.github/workflows/explicacoes-opus.yml). $1 = which lane, for the message.
set -u
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git add -A tools/explicacoes/opus
if git diff --cached --quiet; then
  echo 'Nothing new from Opus.'
  exit 0
fi
git diff --cached --stat | tail -1
git commit -q -m "explicacoes: Opus ${1:-run} $(date -u +%Y-%m-%d) $(date -u +%H:%M)"
url="https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"
for i in 1 2 3; do
  git pull -q --rebase --autostash "$url" release && git push -q "$url" HEAD:release && { echo "Pushed: $(git log --oneline -1)"; exit 0; }
  echo "Push attempt $i failed (release moved); trying again."; sleep 10
done
exit 1
