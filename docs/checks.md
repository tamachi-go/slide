# はみ出し・見た目の確認

スライドの文字・画像が切れていないか（`check:overflow`）と、比較元から見た目が変わっていないか（`check:visual`）を確かめるスクリプトについてまとめています<br>
CI での動かし方は [CI の slide-check](./ci.md#slide-check) を参照してください

```bash
pnpm run check:overflow                       # 切れている文字・画像があれば一覧を出して失敗
pnpm run check:visual                         # origin/main と見た目を比べる
pnpm run check:visual -- <ブランチ・コミット> # 比較元を指定する
```

## 落ちた・差が出たとき

- `check:overflow`（CI の `overflow`）が落ちた: 出力に出たデッキ・スライドの文字や画像を減らすか小さくします。`truncate` などでわざと切っているものも報告されるので、切らずに収まる書き方にします
- `check:visual`（CI の `visual`）で差が出た: CI ならジョブの Summary と Artifact `slides-visual-diff`、手元なら `output/visual/` で、比較元・今・差分の画像を見比べます。意図した変更による差なら問題ありません
- `check:overflow` の終了コード: はみ出し・読み込めないもの（dist への 4xx・表示できない画像）・スライドが 0 枚のデッキがあるときと、`slides/` にデッキがないときは 1 です。`build:all` が失敗したときは、その終了コードになります。1 は `build:all` の失敗のこともあるので、出力にはみ出しの一覧が出ているかを見ます
- `check:visual` の終了コード: 差なし 0・差あり 3・比べられなかった 2 です（詳しくは [`check:visual`](#checkvisual)）

## 共通の動き

どちらも `build:all` でビルドした `dist/` を手元で配信し、playwright の Chromium で全デッキの全スライドを1枚ずつ開きます。`build:all` を通すので `slides.md` と `dist/` が書き換わります（`pnpm run dev` 中なら開いているデッキが切り替わります）。スライドを開くときの表示は `slidev export` と同じ `print=true`・980x552・2倍です。初回は `pnpm exec playwright install chromium` が要ります。`pnpm run export` の PDF への書き出しも同じ Chromium を使います

## `check:overflow`

文字（行ごとの箱）と画像（`img`・`svg`・`video`・`canvas`・`iframe` など）が、次のどちらかで切られていたら報告し、終了コード 1 で終わります

- スライドの枠
- 中身を切る祖先（`overflow` が `visible` 以外、`contain: paint`・`strict`・`content`、`content-visibility` が `visible` 以外、外側の `svg`）

同じものに切られている文字は、いちばん近いブロック（表のセルや数式の内部ではなく、その外の表や段落）ごとに1件にまとめます。dist への 4xx・表示できない画像と、スライドが 0 枚のデッキ（JS が読み込めないなど）も失敗にします

- 見ないもの
  - 背景だけの要素（`Cover`・`End` の `.stripe` など）
  - `opacity: 0`・`visibility: hidden` の要素
  - `position: absolute`・`fixed` で、切る向きの幅か高さが 1px 以下の箱の中の文字と画像。文字の例は、`sr-only` や KaTeX の MathML のような読み上げ用のものです。absolute でない `height: 0` などで本文が消えたものは報告します
- `position: absolute`・`fixed` の要素は、その要素を位置づける箱より内側の祖先には切られないものとして扱います
- `zoom` や `<Transform :scale>` で拡大・縮小した箱も倍率どおりに見ます
- 見逃すもの
  - CSS の背景画像（`background-image`）
  - 疑似要素（`::before`・`::after`）の `content`
  - `clip-path`・`mask`・`clip` で切られたもの
  - 要素どうしの重なり
  - クリック（`v-click`）の途中の状態。最後のクリックまで進めた状態だけを見るので、`v-click.hide` などで途中だけ出る要素は見ません
- 回転した要素は回転後の外接矩形で見るので、枠の際では誤検出することがあります
- svg の `font-size` などの属性ははみ出しとして報告されやすいので、文字の大きさは `style` で書いてください（[svg の文字の大きさ](./writing-slides.md#svg-の文字の大きさ)）
- わざと切っているもの（`truncate`・`line-clamp`、コードブロックの `maxHeight`）も報告します。`src` が空の画像や、外部 URL で読み込めなかった画像も失敗になります
- macOS と Linux（CI）で確かめています。Windows は対象外です

## `check:visual`

- 差のあるスライドは `output/visual/<デッキ>/` に `<番号>-base.png`（比較元）・`-current.png`（今）・`-diff.png`（赤: チャネルの差が 16 超、橙: 16 以下）を残します。デッキやスライドの増減も差として扱い、片方にしかない画像を残します。`output/visual/` は毎回はじめに消します
- 終了コード: 差なし 0、差あり 3、比べられなかった（ref がない・install やビルドの失敗・スライドが 0 枚・中断・一時の worktree を消せなかったときなど）2。今の作業ツリーに読み込めない画像などがあるときも、差分の画像を残したうえで 2 です。1 は Node が捕まえる前に落ちたとき（import の失敗など）なので、差ありとは区別します
- 揺れの許容: 以前の `slidev export --format png` を撮り直すと、表紙の X ロゴ（32x32 px）の中の 279 px がチャネルの差 最大 5/255 で揺れました。この撮り方では5回撮り直して揺れは0でしたが、実測より余裕を持たせて「差のあるピクセルが 32x32 = 1024 px 以下」かつ「チャネルの差が最大 16 以下」なら同じとみなします。色を少し変えたとき（差は 12 でも数千〜数万 px）はピクセル数で、文字を変えたとき（数百 px でも差は 255）は差の大きさで拾えます。差が 16 以下で 1024 px 以下の変更は見逃します

比較元を一時の worktree（`git worktree add --detach`）に取り出し、比較元の lockfile で `pnpm install --frozen-lockfile` してからビルドします。`scripts/check-visual.ts` を変えるときも、比較元の worktree と `node_modules` を共有しない（シンボリックリンクにもしない）でください。依存を上げる PR では比較元と今でバージョンが違うためです。撮影は両方とも今の作業ツリーの playwright で行います。失敗・中断（Ctrl+C・SIGTERM・SIGHUP）しても、子プロセスを止めて worktree を消してから終わります。`kill -9` などで消せなかった一時の worktree は、次に動かしたときに消すコマンド付きで警告を出すので、手で消してください（自動では消しません）。`kill -9` で node だけを止めると、そのとき動いていたビルドの pnpm は終わるまで動き続けます
