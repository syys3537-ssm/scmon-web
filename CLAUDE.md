# scmon-web — サカモン SCMON 公式サイト

構成とコマンドは [README.md](README.md)、計画と判断は `docs/PLAN.md`（手元だけ・追跡しない）。アプリの決まりは `../SCMON/CLAUDE.md` と `../SCMON/docs/`（このサイトからは読むだけ）。

- **main への push は公開**。毎回 持ち主の指示を得る
- リポジトリは誰でも読める。未公開の版の話・持ち主の名前やメールを 書かない（コミットの作者は このリポジトリだけ GitHub の匿名アドレス）
- 文言は `src/lib/copy.ts` だけ。日本語を直したら英語も直し、`npm run fonts` → `npm run fonts:check`
- キャラクターは原画の切り出しだけ。描かない・色を変えない。`../SCMON/art/private/` は使わない
- アプリの画面の記号（Apple の SF Symbols）は サイトに置かない（Apple 製品向けアプリの開発だけの許可）。要る絵は SCMON の画像生成の手順で作る
- 書かないこと: 正しい / まちがい・負けや放置を責める言い方・上達の約束・「子ども向け」・実在の大会やクラブ・公開前の版の機能
- 依存・外部へのリクエスト・Cookie・解析・保存を足さない。アプリの音源を置かない
- 絵の上の小さい字は 濃紺の札（`.out2`）、大きい字は ふちどり（`.out`）。ぼかし・ガラス調は使わない
- 直したら `npm run build` と `npm run verify`（合否は「OK: 問題なし」の行）。`BROWSER_PATH` に Arc を渡さない
- アプリの新しい版が公開されたら見直す所: `copy.ts` の数（姿 14・大会 6・相手 30・仲間 8・パック 3・レジェンドリーグの段 10 と ごほうび 5。いまは 1.6.0）、`prepare-assets.py` の `crest_ids`、`public/media/shot-*.webp`、`store.note` の iOS の版
