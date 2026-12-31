#!/bin/bash
# サイトの書体を作る（すべて SIL OFL 1.1・自己ホスト）。文言（src/lib/copy.ts）を変えたら回して public/fonts をコミットする。
#   SCM Dot  … 太いドット書体。DotGothic16 の 16x16 の点を そのまま太らせた派生（名前を変えてある）。見出し・ボタン・表示
#   SCM Text … M PLUS Rounded 1c ExtraBold / Bold のサブセット。本文
#   --check  … いまの文言の字が 全部あるかだけ見る
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV="$ROOT/.cache/fontenv"
if [ ! -x "$ENV/bin/pyftsubset" ]; then
  python3 -m venv "$ENV"
  "$ENV/bin/pip" install --quiet fonttools brotli qrcode pillow
fi
exec "$ENV/bin/python" "$ROOT/scripts/make-fonts.py" "$@"
