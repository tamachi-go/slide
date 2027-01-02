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

ほかに [mise](https://mise.jdx.dev) が要ります。clone 後に実行するコマンドの並びは [README のはじめかた](../README.md#はじめかた) にあります

## Gitフック（誤字チェック・lint・整形・型チェック）

コミット時に [lefthook](https://github.com/evilmartians/lefthook) でステージしたファイルに以下をかけます（CI の [`cspell`](./ci.md#cspell)・[`prose`](./ci.md#prose)・[`actionlint`](./ci.md#actionlint)・[`lint`](./ci.md#lint) チェックと同じ内容）

- cSpell（誤字チェック）
- textlint（日本語の言い換えと文の長さ。`.md` のステージした行だけを見ます）
- actionlint（ワークフローの検査。`.github/workflows/` の YAML をステージしたときだけ、ワークフロー全体を見ます）
- oxlint・vize（lint。エラーか警告があるとコミットを止めます）
- vize（型チェック。`.ts`・`.vue`・`tsconfig.json` をステージしたときだけ全体を見ます）
- oxfmt（整形。整形した結果をそのままステージし直します）

lefthook・actionlint・shellcheck のバージョンは [mise](https://mise.jdx.dev) で `mise.toml` に固定しています。Node.js は mise も CI と同じ `.node-version` を読みます。Docker は不要です

clone 後に一度だけ、`mise install` で `mise.toml` のツールと Node.js（`.node-version` のバージョン）を入れ、`mise exec -- lefthook install` で Gitフックを設定します（[README のはじめかた](../README.md#はじめかた)）

cSpell は `mise run spell` で動き、pnpm の依存は使いません（[誤字対策](#誤字対策)）。pnpm の依存を使うフック（oxlint・vize・型チェック・oxfmt）は先に `mise run deps` を実行します。そのため、依存が変わった後で、ファイルを足す・変える最初のコミットでは pre-commit の中で `pnpm install --frozen-lockfile` が走ります。依存が変わった後とは、新しい clone・worktree や、Renovate の更新を取り込んだ後などです。`playwright-chromium` のブラウザ（数百 MB）はユーザーのキャッシュに置かれ、clone・worktree をまたいで共有されます。置き場所は macOS では `~/Library/Caches/ms-playwright` です。共有されるので、ダウンロードするのは通常、そのマシンで初めて入れるときと、`playwright-chromium` の更新でブラウザのバージョンが変わったときだけです。そのときにオフラインやダウンロードの失敗があると `[deps] ERROR` でコミットが止まり、`node_modules` を消しても直らないので、つながる所で `pnpm install` してからコミットし直してください。`PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 pnpm install` ならブラウザなしで入りますが、`check:*`・`export` の前に `pnpm exec playwright install chromium` で入れる必要があります。また、ほかの clone・worktree やほかのプロジェクトで playwright のインストーラが動くと、共有のブラウザが消えることがあります。消えたら、`pnpm exec playwright install chromium` で入れ直してください<br>
作業ツリーの `package.json` に依存を足して `pnpm-lock.yaml` を合わせていないと、関係のないファイルのコミットも `ERR_PNPM_OUTDATED_LOCKFILE` で止まります。先に `pnpm install` で lock を更新してください

## 依存関係のインストール

`pnpm install` で入れます。依存関係を更新するときも同じコマンドです

## lint・整形・型チェック

| ツール                                             | 対象                                                                                                      | 設定                                     |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| [oxlint](https://oxc.rs/docs/guide/usage/linter)   | `scripts/**/*.ts`・`utils/**/*.ts`・`vize-lint.config.ts` と `.vue` の `<script>`                         | `.oxlintrc.json`                         |
| [vize](https://vizejs.dev)（Patina）               | `.vue`（テンプレートと Vue 固有の書き方）                                                                 | `vize-lint.config.ts`                    |
| [oxfmt](https://oxc.rs/docs/guide/usage/formatter) | `.vue`・`.ts`・`.css`・JSON・YAML・Markdown など（`slides/` は Slidev 独自の記法なので対象外）            | `.oxfmtrc.json`                          |
| vize（Canon）                                      | `scripts/**/*.ts`・`utils/**/*.ts`・`vize-lint.config.ts`・`.vue`（テンプレート内の式も含む）の型チェック | `scripts/tsconfig.json`・`tsconfig.json` |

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

- Slidev が自動で読み込むコンポーネントに渡す props（型・必須の渡し忘れ）と、存在しないコンポーネント名。Slidev は型定義を出力しないためです。明示的に import すれば props も見られます
- `<style>` の `v-bind`
- `lang="ts"` のない `<script>`

`scripts/` は Node が型を取り除いて `node scripts/x.ts` のまま動かします。そのため、import に `.ts` を付け、実行時のコードを生む構文（enum・namespace・コンストラクタの引数プロパティ）は使いません。対応する設定は `scripts/tsconfig.json` の `allowImportingTsExtensions`・`erasableSyntaxOnly` です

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

手で確かめるときは Gitフック・CI と同じ `mise run spell` をリポジトリ直下で使います。cSpell のバージョンと調べ方は [tamachi-go/.github](https://github.com/tamachi-go/.github#cspell-のワークフローテンプレート) の `tools/_cspell` にあり、`tools/spell.sh` が `mise.toml` の `SPELL_SHA` に固定したコミットのものを取ってきて使います

```bash
mise run spell              # 追跡しているファイル全体
mise run spell -- <ファイル>  # ファイルを指定（リポジトリ直下からのパス）
```

引数なしのときは `git ls-files` の一覧（追跡しているファイル）だけを見ます。中身は作業ツリーから読むので、コミットしていない変更があると CI と結果が変わります。まだ `git add` していない新しいファイルは見ないので、ファイルを指定するか `git add` してから実行してください<br>
`mise run spell` は初回と `SPELL_SHA` が変わったときだけ、cSpell を取ってきてキャッシュ（`${XDG_CACHE_HOME:-$HOME/.cache}/tamachi-go/cspell`）に入れます（一度取ったバージョンはオフラインでも動きます）。途中で壊れて毎回失敗するときは、このディレクトリを消して実行し直してください。ファイルの選び方とその理由は tamachi-go/.github の [`tools/_cspell/spell.sh`](https://github.com/tamachi-go/.github/blob/main/tools/_cspell/spell.sh) のコメントにあります

## 日本語の検査

`mise run prose` は、Markdown の言い換えと 100 字を超える文を textlint で検査します。pnpm の依存は使いません<br>
引数なしでは、`main` から変更した行だけを見ます

使い方・ルール・誤検知したときの直し方は [tamachi-go/.github の docs/textlint.md](https://github.com/tamachi-go/.github/blob/main/docs/textlint.md) にあります

## ワークフローの検査

`mise run actionlint` は、`.github/workflows/` のワークフローを actionlint で検査します。`run:` のシェルスクリプトは、actionlint が shellcheck で検査します<br>
追跡しているファイルだけを見るので、新しいワークフローは `git add` してから実行してください
