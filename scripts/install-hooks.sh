#!/usr/bin/env bash
# Installs this repo's git hooks. Run once per clone.
set -euo pipefail
root="$(git rev-parse --show-toplevel)"
git -C "$root" config core.hooksPath scripts/hooks
chmod +x "$root"/scripts/hooks/*
echo "Git hooks installed (core.hooksPath=scripts/hooks)."
