#!/bin/bash
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.nvm/versions/node/$(ls -1 $HOME/.nvm/versions/node 2>/dev/null | sort -V | tail -n 1)/bin:$PATH"
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "⚠️ Node.js를 찾지 못했습니다. · Node.js was not found."
  echo "터미널에서 'brew install node'를 실행하거나 https://nodejs.org 에서 설치해 주세요."
  echo "Run 'brew install node' in Terminal, or install it from https://nodejs.org"
  read -n 1 -s -r -p "아무 키나 누르면 창이 닫힙니다. · Press any key to close."
  exit 1
fi

echo "🎼 오픈카펠을 시작합니다. · Starting. (http://127.0.0.1:3890)"
(sleep 1 && open "http://127.0.0.1:3890") &
node server.js
