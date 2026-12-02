#!/bin/sh
# Writes the commit this build was made from to .next/standalone/.build-ref, so
# /api/health can say what production runs. Precedence: LOKI_DEPLOY_REF (the
# deployer's own word), then git HEAD, then GITHUB_SHA — on Gitea Actions
# GITHUB_SHA is the runner's repo, not ours, so it is the last resort.
# Best effort: it never fails the build.
ref="${LOKI_DEPLOY_REF:-}"
[ -n "$ref" ] || ref="$(git rev-parse HEAD 2>/dev/null || true)"
[ -n "$ref" ] || ref="${GITHUB_SHA:-}"
if [ -n "$ref" ] && [ -d .next/standalone ]; then
  printf '%s\n' "$ref" > .next/standalone/.build-ref 2>/dev/null || true
fi
exit 0
