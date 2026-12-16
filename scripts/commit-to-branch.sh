#!/bin/bash
# Copyright (c) 2026 Arie Fisher | SPDX-License-Identifier: MIT
# Commits a file or a folder to a branch that never merges, such as the
# dashboard history, from a runner, with the workflow token.
#
# Usage, with TOKEN and GITHUB_REPOSITORY set:
#   commit-to-branch.sh BRANCH MESSAGE SOURCE DEST
#     Copies SOURCE, a file or a folder, to the path DEST in BRANCH, creating
#     the branch when it does not exist, commits the copy as
#     github-actions[bot] with MESSAGE, and pushes it. A push made with the
#     workflow token starts no other workflow.
set -eo pipefail

branch=$1 message=$2 source=$(realpath "$3") dest=$4
work=$(mktemp -d)
git init -q "$work"
git -C "$work" config user.name 'github-actions[bot]'
git -C "$work" config user.email '41898282+github-actions[bot]@users.noreply.github.com'
git -C "$work" remote add origin "https://x-access-token:$TOKEN@github.com/$GITHUB_REPOSITORY.git"
# Parallel runs push seconds apart; five tries with a growing wait span about
# 30 seconds.
for try in 1 2 3 4 5; do
  if git -C "$work" fetch -q --depth 1 origin "$branch" 2>/dev/null; then
    git -C "$work" checkout -q -B "$branch" FETCH_HEAD
  else
    # A fresh name on each try: an orphan branch from an earlier try already
    # exists locally.
    git -C "$work" checkout -q --orphan "new-$try"
  fi
  if [ -d "$source" ]; then
    mkdir -p "$work/$dest"
    cp -R "$source/." "$work/$dest/"
  else
    mkdir -p "$(dirname "$work/$dest")"
    cp "$source" "$work/$dest"
  fi
  git -C "$work" add -- "$dest"
  git -C "$work" commit -q -m "$message"
  git -C "$work" push -q origin "HEAD:$branch" && exit 0
  sleep $((try * 3))
done
echo "Push failed after five tries" >&2
exit 1
