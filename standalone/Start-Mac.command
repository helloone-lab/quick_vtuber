#!/bin/sh
cd "$(dirname "$0")" || exit 1
export OPEN_STUDIO=1
if [ -x ./runtime/node ]; then exec ./runtime/node server.cjs "$@"; fi
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if command -v node >/dev/null; then exec node server.cjs "$@"; fi
echo '请从 nodejs.org 安装 Node.js LTS 后重新打开。'
read -r answer
