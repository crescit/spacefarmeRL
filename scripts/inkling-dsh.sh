#!/bin/bash
# Project-scoped request settings; never edits the shared DSH profile.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
binary="${DSH_HOME:-$HOME/.dsh-ml-infra}/runtime/node_modules/.bin/dsh"
if [[ "${1:-}" == headless ]]; then
  shift
  exec "$binary" --profile headless --patch "$root/docs/inkling.patch.yml" "$@"
fi
exec "$binary" "$@"
