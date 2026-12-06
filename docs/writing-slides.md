# スライドの書き方

tamachi.go の運営スライドを書く人向けに、スライドの作成・切り替え、レイアウト・コンポーネントの使い方、起動、PDF への書き出しをまとめています<br>
環境の準備は [README のはじめかた](../README.md#はじめかた) を参照してください

## スライドの作成・切り替え

スライドは `slides/<名前>.md` として1本ずつ管理し、実行時の入口となる `slides.md`（Git管理外）を `switch` コマンドで切り替えます。名前は開催日の `YYYYMMDD` にします

```bash
pnpm run gen -- 20261218      # slides/20261218.md を新規作成
pnpm run switch -- 20261218   # slides.md をそのファイルに切り替え
```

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

### 配色

配色は `style.css` の `:root` に CSS 変数として定義しています。色を変えるときはここだけ直し、レイアウト・コンポーネントでは `var(--tamachi-teal)` のように参照します（UnoCSS のクラスでは `text-[color:var(--tamachi-teal-dark)]`）

| 変数                  | 色        | 用途                                                                                                                        |
| --------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| `--tamachi-teal`      | `#00bfcf` | ロゴ（`public/images/common/square.png`）の色。見出しの下線・`Section` の背景・`Cover`／`End` の斜めの帯                    |
| `--tamachi-teal-dark` | `#008ca6` | ロゴの色。小見出し・リンク・`Cover`／`End` の補足文・表紙のハッシュタグ・`WifiInfo` の `compact` 表示・`Section` の左端の線 |
| `--tamachi-ink`       | `#00232a` | 見出しと右下のハッシュタグの文字色                                                                                          |
| `--tamachi-teal-pale` | `#d6f6fa` | `Section` のティール背景に載せる補足文                                                                                      |

### ダークモード（colorSchema）

OS/ブラウザのダークモードに引っ張られないよう `switch` が生成する `slides.md` に `colorSchema: light` を固定で入れています（`src` で読み込む `slides/*.md` 側に書いても効かないので注意）

## コンポーネントと画像

スライドで画像を出すコンポーネント（`ImageCenter`・`SplitImage`・`RecentEvent`・`EnquetePr`）には `alt` を渡します。省略すると空の `alt`（装飾扱い）になり、読み上げで飛ばされます（型チェックでも気づけません）

`public/` の画像をレイアウト・コンポーネントから参照するときは `utils/asset-url.ts` の `assetUrl('/images/...')` を import して使います（GitHub Pages では `/slide/slides/<名前>/` 配下に置かれるため、ビルド時の `BASE_URL` を前に付けます）。`utils/` を `components/` に置かないのは、Slidev が `components/` の `.ts` もコンポーネントとして自動登録するためです

### QR コード

アンケートなどのページを開く QR コードは `pnpm run qr` で作ります。出力先は `public/images/` からの相対パスで、スライドの画像と同じ `public/images/<名前>/` に置きます

```bash
pnpm run qr -- <URL> <名前>/enquete_qr.png  # public/images/<名前>/enquete_qr.png を生成
```

スライドでは `ImageCenter`・`EnquetePr` などに `path` を渡し、`alt` には何が開く QR コードかを書きます

```md
<EnquetePr path="/images/<名前>/enquete_qr.png" alt="アンケートのページを開くQRコード" />
```

### svg の文字の大きさ

svg の `font-size` などの属性は、Slidev の既定の UnoCSS の attributify モードでユーティリティと解釈されます（`font-size="30"` が 120px になり、svg からはみ出して [`check:overflow`](./checks.md#checkoverflow) で報告される）。svg の文字の大きさは `style` で書いてください

## 起動

```bash
pnpm run dev
```

`http://localhost:3030` で確認できます<br>
`switch` で指定したファイルを編集すると反映されます

文字・画像が切れていないかは `pnpm run check:overflow` で確かめられます（PR では CI でも動きます）。詳しくは [はみ出し・見た目の確認](./checks.md) を参照してください

## PDF への書き出し

```bash
pnpm run export -- <名前> # output/<名前>.pdf にエクスポート
```

書き出すのは `switch` で切り替えた `slides.md` のスライドです。`<名前>` は出力先のファイル名にだけ使うので、先に `pnpm run switch -- <名前>` で切り替えてください

CI でも `slides/` を変えた PR で PDF を作ります（[export-pdf](./ci.md#export-pdf)）
