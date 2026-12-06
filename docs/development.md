# 開発の手引き

このリポジトリの仕組み（レイアウト・コンポーネント・スクリプト・設定）を触る人向けに、開発環境の準備と lint・整形・型チェック・ビルドをまとめています<br>
スライドの書き方は [スライドの書き方](./writing-slides.md)、CI は [CI](./ci.md) を参照してください

## 事前準備

pnpmで管理しているので入っていない場合は入れておいてください

```bash
npm install -g pnpm
pnpm -v
```

## Gitフック（誤字チェック・lint・整形・型チェック）

コミット時に [lefthook](https://github.com/evilmartians/lefthook) でステージしたファイルに以下をかけます（CIの [`cspell`](./ci.md#cspell)・[`lint`](./ci.md#lint) ワークフローと同じチェック）<br>

- cSpell（誤字チェック）
- oxlint・vize（lint。エラーか警告があるとコミットを止めます）
- vize（型チェック。`.ts`・`.vue`・`tsconfig.json` をステージしたときだけ全体を見ます）
- oxfmt（整形。整形した結果をそのままステージし直します）

lefthook のバージョンは [mise](https://mise.jdx.dev) で `mise.toml` に固定しています。Node.js は mise も CI と同じ `.node-version` を読みます。Docker は不要です

clone後に一度だけ以下を実行してください

```bash
mise install                   # lefthook・Node.js（.node-version の版）を入れる
mise exec -- lefthook install  # Gitフックを設定
```

## 依存関係のインストール

インストール以外も依存関係の更新が必要な場合も同様のコマンドでおｋです

```bash
pnpm install
```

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

oxlint・vize ともに `--max-warnings 0` で、警告が1件でもあれば落ちます。CI では [`lint`](./ci.md#lint) が同じコマンドを実行します

型チェックは vize が依存として入れる TypeScript 7（ネイティブ版）で行います。`typescript` は直接 devDependencies に入れていません。入れると hoist された TypeScript 7 を Vue のコンパイラが読み込み、外部ファイルの型を `defineProps` に使う `.vue` があると `slidev build` が壊れるためです

型チェックで見るのは tsconfig の `include` にあるパスと、そこから import されるファイルです（`setup/` や `*.config.ts` を足すときは tsconfig も直してください）。次のものは見ません

- Slidev が自動で読み込むコンポーネントに渡す props（型・必須の渡し忘れ）と、存在しないコンポーネント名（Slidev は型定義を出力しないため。明示的に import すれば props も見られます）
- `<style>` の `v-bind`
- `lang="ts"` のない `<script>`

## ビルド

```bash
pnpm run build           # 静的サイトとして出力
pnpm run build:all       # slides/ 配下の全イベントを dist/ にビルド（GitHub Pages と同じ）
```

PR では CI の [`build`](./ci.md#build) が `pnpm run build:all` を実行します

## 誤字対策

cSpellの辞書に登録する単語は、[project-words.txt](../project-words.txt) に追加してください
