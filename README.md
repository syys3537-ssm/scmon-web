# サカモン SCMON 公式サイト

iOS アプリ「サカモン SCMON」（リポジトリ `../SCMON`）の紹介サイト。芯は 1 行:

> **スクロールすると、選手が育つサイト。**

ページそのものが遊べる。下へスクロールするとドット絵の選手がドリブルで進み、練習の選び方で 4 タイプのエースに進化し、PK を 5 本蹴り、
遊び方が残った選手カードを X に貼れる。受け取った人は挑戦状のページから 同じ 5 本で勝負できる。

- 日本語 `/`・英語 `/en/`。文言は `src/lib/copy.ts` の 1 か所（日本語が正）
- 共有のページ `/c/<boy|girl>-<speed|technique|power|balance>-<0〜5>/`（48 × 日英。noindex。OGP 画像つき）
- 計画・判断の記録・X に出す文の案は `docs/`（手元だけ。このリポジトリは公開なので追跡しない）

## 作り

- [Astro 5](https://astro.build) の静的出力。実行時の依存は astro だけ。素の CSS（HTML に埋め込み）と vanilla TypeScript・Canvas 2D
- 外部へのリクエスト・Cookie・解析・保存は無い（「X に投稿」を押したときだけ x.com を開く）
- 音は Web Audio の合成（既定は切）。アプリの音源は再配布になるので置かない
- 動きを減らす設定・JS なし・背の低い画面（横向きの携帯）では、固定のステージをやめて ふつうに縦に読めるページになる
- GitHub Pages + Actions（`main` への push で公開）

| ファイル | 役割 |
|---|---|
| `src/scripts/stage.ts` | 冒頭〜決勝のステージ（背景・主人公・ボール・ロゴの崩れ・進化・看板との同期） |
| `src/scripts/state.ts` | 育ちの記録と、タイプの決め方（主因 = 選んだ練習と場面。補正 = 触り方） |
| `src/scripts/pk.ts` / `card.ts` | PK 5 本 / 選手カードと OGP の絵 |
| `src/scripts/art.ts` / `sound.ts` / `main.ts` | 絵の読み込みと描画 / 音 / 全体の接続と共有 |
| `src/components/` | 節ごとの HTML |

## コマンド

Node 22.23.4 以上が要る（Astro 7。公開の GitHub Actions は 24）。

```bash
npm install
npm run dev          # http://localhost:4321/scmon-web/
npm run build        # 型検査 → dist/
npm run assets       # ../SCMON の素材を組み直す（Pillow）
npm run fonts        # 文言を変えたら必ず: 書体を作り直す
npm run fonts:check  # いまの文言の字が 書体に全部あるか
npm run ogp          # カードや見出しを変えたら: 共有の画像 50 枚（npm run dev を立ててから）
node scripts/make-trailer.cjs ja   # X に貼る縦の動画 → docs/trailer/（追跡しない。PW_PATH と npm run dev が要る。verify と同じ渡し方）
npx astro preview --port 4329 & npm run verify -- http://localhost:4329/scmon-web/   # 公開前の機械チェック
```

検査のブラウザは 手元の Playwright の画面なしのものだけを使う（`scripts/headless-browser.cjs`）。`BROWSER_PATH` に Arc を渡さない。

## 素材

`public/media/` は `scripts/prepare-assets.py` が `../SCMON` の原画から切り出しのまま組んだもの（描き直さない・色を変えない）。外しているのは 2 つだけ: けりの絵に描き込まれたボール（画面のボールは別に 1 個描く）と、背景の地面の線のうち場面のゴールと合わないもの。
書体は SIL OFL: 見出し「SCM Dot」は DotGothic16 を太らせた派生、本文は M PLUS Rounded 1c のサブセット（`public/fonts/` にライセンス全文）。

## 公開

`main` に push すると GitHub Actions が https://syys3537-ssm.github.io/scmon-web/ に公開する（Settings → Pages → Source は「GitHub Actions」）。

公開したあとに見る所: iPhone の Safari と X の中のブラウザで、スクロールの滑らかさ・アドレスバーが伸び縮みしたときの画面・音・［画像を保存］の共有シート・発熱。X にリンクを貼って画像が出るか。
