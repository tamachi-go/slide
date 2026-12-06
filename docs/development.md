# 開発の手引き

開発環境の準備、Gitフック、lint・整形・型チェック・ビルドと、レイアウト・コンポーネントを触るときの決まりをまとめています<br>
Gitフックと CI のチェック（誤字・整形など）はスライドを書くだけの人にもかかるので、コミットや PR で止まったときもここを見てください<br>
スライドの書き方は [スライドの書き方](./writing-slides.md)、はみ出し・見た目の確認は [はみ出し・見た目の確認](./checks.md)、CI は [CI](./ci.md) を参照してください

## 事前準備

pnpm で管理しているので入っていない場合は入れておいてください

```bash
npm install -g pnpm
pnpm -v
```

ほかに [mise](https://mise.jdx.dev) が要ります。clone 後に流すコマンドの並びは [README のはじめかた](../README.md#はじめかた) にあります

## Gitフック（誤字チェック・lint・整形・型チェック）

コミット時に [lefthook](https://github.com/evilmartians/lefthook) でステージしたファイルに以下をかけます（CI の [`cspell`](./ci.md#cspell)・[`lint`](./ci.md#lint) チェックと同じ内容）

- cSpell（誤字チェック）
- oxlint・vize（lint。エラーか警告があるとコミットを止めます）
- vize（型チェック。`.ts`・`.vue`・`tsconfig.json` をステージしたときだけ全体を見ます）
- oxfmt（整形。整形した結果をそのままステージし直します）

lefthook のバージョンは [mise](https://mise.jdx.dev) で `mise.toml` に固定しています。Node.js は mise も CI と同じ `.node-version` を読みます。Docker は不要です

clone 後に一度だけ、`mise install` で lefthook と Node.js（`.node-version` の版）を入れ、`mise exec -- lefthook install` で Gitフックを設定します（[README のはじめかた](../README.md#はじめかた)）

## 依存関係のインストール

`pnpm install` で入れます。依存関係を更新するときも同じコマンドです

## lint・整形・型チェック

| ツール                                             | 対象                                                                                                   | 設定                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| [oxlint](https://oxc.rs/docs/guide/usage/linter)   | `scripts/**/*.ts`・`utils/**/*.ts`・`*.mjs` と `.vue` の `<script>`                                    | `.oxlintrc.json`                         |
| [vize](https://vizejs.dev)（Patina）               | `.vue`（テンプレートと Vue 固有の書き方）                                                              | `vize-lint.config.mjs`                   |
| [oxfmt](https://oxc.rs/docs/guide/usage/formatter) | `.vue`・`.ts`・`.mjs`・`.css`・JSON・YAML・Markdown など（`slides/` は Slidev 独自の記法なので対象外） | `.oxfmtrc.json`                          |
| vize（Canon）                                      | `scripts/**/*.ts`・`utils/**/*.ts`・`.vue`（テンプレート内の式も含む）の型チェック                     | `scripts/tsconfig.json`・`tsconfig.json` |

```bash
pnpm run lint       # oxlint と vize で lint
pnpm run lint:fix   # 自動で直せるものを直す
pnpm run fmt        # oxfmt で整形
pnpm run fmt:check  # 整形済みか確認だけする（CI と同じ）
pnpm run typecheck  # vize で型チェック
```

oxlint・vize ともに `--max-warnings 0` で、警告が1件でもあれば落ちます。CI の [`lint`](./ci.md#lint) も同じコマンドを実行します

型チェックは vize が依存として入れる TypeScript 7（ネイティブ版）で行います。`typescript` は直接 devDependencies に入れていません。入れると hoist された TypeScript 7 を Vue のコンパイラが読み込み、外部ファイルの型を `defineProps` に使う `.vue` があると `slidev build` が壊れるためです

`.vue` から `utils/` を import するときは拡張子を付けません（`../utils/asset-url`）。`tsconfig.json` は `.ts` 付きの import を許していないので、付けると型チェックが TS5097 で落ちます

型チェックで見るのは tsconfig の `include` にあるパスと、そこから import されるファイルです（`setup/` や `*.config.ts` を足すときは tsconfig も直してください）。次のものは見ません

- Slidev が自動で読み込むコンポーネントに渡す props（型・必須の渡し忘れ）と、存在しないコンポーネント名（Slidev は型定義を出力しないため。明示的に import すれば props も見られます）
- `<style>` の `v-bind`
- `lang="ts"` のない `<script>`

`scripts/` は Node が型を取り除いて `node scripts/x.ts` のまま動かすので、import に `.ts` を付け、実行時のコードを生む構文（enum・namespace・コンストラクタの引数プロパティ）は使いません（`scripts/tsconfig.json` の `allowImportingTsExtensions`・`erasableSyntaxOnly`）

## 配色

配色は `style.css` の `:root` に CSS 変数として定義しています。色を変えるときはここだけ直し、レイアウト・コンポーネントでは `var(--tamachi-teal)` のように参照します（UnoCSS のクラスでは `text-[color:var(--tamachi-teal-dark)]`）<br>
白（`#ffffff`）だけは変数にせず、`Cover`・`End` の背景と `Section` の見出しの文字色に直書きしています。白を使うときも同じく `#ffffff` と書きます

| 変数                  | 色        | 用途                                                                                                                        |
| --------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| `--tamachi-teal`      | `#00bfcf` | ロゴ（`public/images/common/square.png`）の色。見出しの下線・`Section` の背景・`Cover`／`End` の斜めの帯                    |
| `--tamachi-teal-dark` | `#008ca6` | ロゴの色。小見出し・リンク・`Cover`／`End` の補足文・表紙のハッシュタグ・`WifiInfo` の `compact` 表示・`Section` の左端の線 |
| `--tamachi-ink`       | `#00232a` | 見出しと右下のハッシュタグの文字色                                                                                          |
| `--tamachi-teal-pale` | `#d6f6fa` | `Section` のティール背景に載せる補足文                                                                                      |

## 画像の参照（assetUrl）

`public/` の画像をレイアウト・コンポーネントから参照するときは `utils/asset-url.ts` の `assetUrl('/images/...')` を import して使います（GitHub Pages では `/slide/slides/<名前>/` 配下に置かれるため、ビルド時の `BASE_URL` を前に付けます）。`utils/` を `components/` に置かないのは、Slidev が `components/` の `.ts` もコンポーネントとして自動登録するためです

## ビルド

```bash
pnpm run build           # 静的サイトとして出力
pnpm run build:all       # slides/ 配下の全イベントを dist/ にビルド（GitHub Pages と同じ）
```

PR では CI の [`build`](./ci.md#build) が `pnpm run build:all` を実行します

## 誤字対策

cSpellの辞書に登録する単語は、[project-words.txt](../project-words.txt) に追加してください

手で確かめるときは Gitフックと同じコマンドを使います

```bash
mise exec -- npx --yes cspell@10.4.0 --config ./cspell.config.yaml --no-must-find-files <ファイル>
```
