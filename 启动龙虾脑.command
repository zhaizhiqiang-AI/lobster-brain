#!/bin/zsh
cd "${0:A:h}"
export PATH="$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
set -e
if ! command -v node >/dev/null; then echo "请安装 Node.js 22 或更新版本"; exit 1; fi
[[ -d node_modules/playwright-core && -d node_modules/qrcode ]] || npm ci --no-audit --no-fund
if [[ ! -x meeting || Meeting.swift -nt meeting ]]; then
 swiftc Meeting.swift -o meeting
fi
if [[ ! -x credential || Credential.swift -nt credential ]]; then
 swiftc Credential.swift -o credential
fi
node server.js
