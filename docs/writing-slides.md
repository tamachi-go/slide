# スライドの書き方

tamachi.go の運営スライドを書く人向けに、スライドの作成・切り替え、起動、レイアウト・コンポーネント・画像の使い方、PDF への書き出しをまとめています<br>
環境の準備は [README のはじめかた](../README.md#はじめかた) を参照してください

## スライドの作成・切り替え

スライドは `slides/<名前>.md` として1本ずつ管理し、実行時の入口となる `slides.md`（Git管理外）を `switch` コマンドで切り替えます。名前は開催日の `YYYYMMDD` にします

```bash
pnpm run gen -- 20261218      # slides/20261218.md を新規作成
pnpm run switch -- 20261218   # slides.md をそのファイルに切り替え
```

## 起動

```bash
pnpm run dev
```

`http://localhost:3030` で確認できます<br>
`switch` で指定したファイルを編集すると反映されます

文字・画像が切れていないかは `pnpm run check:overflow` で確かめられます（PR では CI でも動きます）。初回は playwright の Chromium を入れておきます（[入れ方と仕組み](./checks.md#共通の動き)）。詳しくは [はみ出し・見た目の確認](./checks.md) を参照してください

`main` にマージすると `https://tamachi-go.github.io/slide/slides/<名前>/` に公開されます（[deploy-pages](./ci.md#deploy-pagesgithub-pages-への公開)）

## レイアウト

`layouts/` に tamachi.go 用のレイアウトがあります<br>
frontmatter の `layout` に指定して使います（`pnpm run gen` で生成される雛形は最初から一通り使っています）

| layout       | 用途                                                         |
| ------------ | ------------------------------------------------------------ |
| `Cover`      | 表紙（イベント名・日時・会場）                               |
| `Section`    | 章区切り（見出しのみを想定、本文は載せない）                 |
| `End`        | 締めのスライド                                               |
| （指定なし） | 通常の本文スライド（`style.css` でブランドカラーを適用済み） |

通常レイアウトの本文サイズは `1.6rem` で、`tamachi.goとは` の本文に合わせています<br>
表を含むスライドは Slidev 標準の `1.1rem` です

配色はロゴから取ったティールを基調に `style.css` でまとめて定義しています（変数と用途は [開発の手引きの配色](./development.md#配色)）

### ハッシュタグ（hashtag）

`Cover` レイアウトの右上には X のハッシュタグとそのページを開く QR コードが、`Cover` レイアウト以外のスライドの右下にはハッシュタグが出ます。既定は `#tamachigo` で、別のタグにするときはデッキの最初のスライド（表紙）の frontmatter に `#` を付けずに書くと、両方が切り替わります

```md
---
theme: seriph
title: Go Connect Day
layout: Cover
hashtag: goconnectday
---
```

- 読むのは表示される最初のスライド（`hide`・`disabled` のスライドは数えない）の frontmatter だけです。`hide`・`disabled` のスライドや、それより後のスライドに書いても、何も言われずに `#tamachigo` のままになります（どのチェックでも落ちません）
- `hashtag: #goconnectday` のように引用符なしで `#` を付けると YAML のコメントになり、何も言われずに `#tamachigo` のままになります（どのチェックでも落ちません）。`hashtag:`（値なし）や `hashtag: ~` も同じです
- 表紙は `layout: Cover`（大文字始まり）で指定します。`cover` や `layout` の省略では seriph の表紙になり、表紙にハッシュタグも QR コードも出ません

新しいタグでは、QR コードを `public/images/common/hashtag_qr_<タグを小文字にしたもの>.png` に作り、タグを `project-words.txt` に足しておきます（[cSpell](./ci.md#cspell) に引っかかることがあります）<br>
QR コードが無いと [`check:overflow`](./checks.md#checkoverflow) で dist への 404（読み込めないもの）として報告されます。ファイル名を大文字で置くと、macOS の手元の `check:overflow` では気づけず、CI（Linux）と GitHub Pages で 404 になります<br>
`pnpm run export` は何も言わずに QR コードの無い PDF を作るので、新しいタグを使うときは書き出す前に `check:overflow` で確かめてください

```bash
pnpm run qr -- 'https://x.com/hashtag/<タグ>?src=hashtag_click&f=live' common/hashtag_qr_<タグを小文字にしたもの>.png
```

### ダークモード（colorSchema）

OS/ブラウザのダークモードに引っ張られないよう `switch` が生成する `slides.md` に `colorSchema: light` を固定で入れています（`src` で読み込む `slides/*.md` 側に書いても効かないので注意）

## コンポーネントと画像

画像は `public/images/<名前>/` に置き（全回で使うものは `public/images/common/`）、コンポーネントに `path="/images/<名前>/xxx.png"` で渡します<br>
`ImageCenter` は `classes` で高さを指定しないと画像の元の大きさで出て、スライドからはみ出します

```md
<ImageCenter classes="h-360px" path="/images/20261020/optim_logo.png" alt="株式会社オプティムのロゴ" />
```

スライドで画像を出すコンポーネント（`ImageCenter`・`SplitImage`・`RecentEvent`・`EnquetePr`）には `alt` を渡します。省略すると空の `alt`（装飾扱い）になり、読み上げで飛ばされます（型チェックでも気づけません）

| コンポーネント   | 用途                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `ImageCenter`    | 画像を中央に出す（`path`・`alt`・`classes`）                                                  |
| `SplitImage`     | 左にスロットの本文、右に画像を並べる（`path`・`alt`・`classes`。`classes` の既定は `w-full`） |
| `RecentEvent`    | 直近のイベントの日時と画像（`date`・`path`・`alt`。画像は高さ 280px）                         |
| `EnquetePr`      | アンケートの QR コードなどの画像（`path`・`alt`。画像は高さ 420px）                           |
| `AboutTamachiGo` | 「tamachi.goとは」の本文と地図（`note` で箇条書きを1つ足せる）                                |
| `NfcTagInfo`     | NFC コイン・ステッカーの紹介                                                                  |
| `WifiInfo`       | 会場の Wi-Fi の SSID とパスワード（`ssid`・`pass`。`compact` で1行の小さい表示）              |
| `XHashtag`       | X のロゴとハッシュタグ（`hashtag`。既定はデッキのハッシュタグ。`Cover` レイアウトが使う）     |

### QR コード

アンケートなどのページを開く QR コードは `pnpm run qr` で作ります。出力先は `public/images/` からの相対パスで、回ごとのものは `<名前>/`、全回で使うものは `common/` に置きます

```bash
pnpm run qr -- <URL> <名前>/enquete_qr.png  # public/images/<名前>/enquete_qr.png を生成
```

スライドでは `EnquetePr` や `ImageCenter`（`classes` で高さを指定）に `path` を渡し、`alt` には何が開く QR コードかを書きます

```md
<EnquetePr path="/images/<名前>/enquete_qr.png" alt="アンケートのページを開くQRコード" />
```

### svg の文字の大きさ

svg の `font-size` などの属性は、Slidev の既定の UnoCSS の attributify モードでユーティリティと解釈されます。たとえば `font-size="30"` は 120px になり、svg からはみ出して [`check:overflow`](./checks.md#checkoverflow) で報告されます。svg の文字の大きさは `style` で書いてください

## PDF への書き出し

```bash
pnpm run export -- <名前> # output/<名前>.pdf にエクスポート
```

書き出すのは `switch` で切り替えた `slides.md` のスライドです。`<名前>` は出力先のファイル名にだけ使うので、先に `pnpm run switch -- <名前>` で切り替えてください<br>
playwright の Chromium を使うので、初回は入れておきます（[入れ方](./checks.md#共通の動き)）

CI でも `slides/` を変えた PR で PDF を作ります（[export-pdf](./ci.md#export-pdf)）
