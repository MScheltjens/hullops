#!/usr/bin/env bash
# Vercel's "Ignored Build Step" for an app in this monorepo: skips the build
# when nothing the app depends on changed since its last deployment.
#
#   bash ../../scripts/vercel-ignore-build.sh apps/office
#
# Vercel builds when this exits 1 and skips when it exits 0. Every push
# would otherwise rebuild both Vercel projects (web and office), even when
# only the API changed.
#
# It compares with VERCEL_GIT_PREVIOUS_SHA, the commit of the last
# successful deployment, not just HEAD^: a push can carry several commits,
# and the one that touched the app need not be the last. Without that SHA
# (a first deployment), or when git can't compare (a commit outside the
# shallow clone), it builds: when in doubt, build.
set -u

app_dir="${1:?usage: vercel-ignore-build.sh <app dir, e.g. apps/office>}"
cd "$(git rev-parse --show-toplevel)" || exit 1

# What a client app is built from: itself, the shared packages (which it
# compiles as source), the shared configs and the dependency versions.
paths=("$app_dir" packages configs pnpm-lock.yaml pnpm-workspace.yaml)

previous="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -z "$previous" ]; then
  echo "No previous deployment: building."
  exit 1
fi

git diff --quiet "$previous" HEAD -- "${paths[@]}"
status=$?
case $status in
  0) echo "No changes in ${paths[*]} since $previous: skipping the build." ; exit 0 ;;
  1) echo "Changes in ${paths[*]} since $previous: building." ; exit 1 ;;
  *) echo "Can't compare with $previous: building." ; exit 1 ;;
esac
