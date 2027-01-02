# slide

手順は [README.md](README.md) と docs/（[スライドの書き方](docs/writing-slides.md)・[開発の手引き](docs/development.md)・[はみ出し・見た目の確認](docs/checks.md)・[CI](docs/ci.md)）を参照。ここには Claude の進め方と、README・docs から読み取りにくい落とし穴をまとめる。

ユーザーへの返答・PR・コメントは日本語で書く。

## 概要

- tamachi.go の運営スライドを Slidev で書き、`main` へのマージで GitHub Pages に全回分を公開する
- スライドは `slides/YYYYMMDD.md`（開催日）。実行時の入口 `slides.md` は Git 管理外で、`pnpm run switch` が生成する。`slides.md` を直接編集・コミットしない

## 開発コマンド

コマンドの全体は `package.json` の `scripts`、lint・整形・型チェックは [開発の手引き](docs/development.md#lint整形型チェック)。lefthook・actionlint・shellcheck は `mise.toml`、Node.js は `.node-version` で固定し、`.node-version` は mise と CI の両方が読む。

- `pnpm run export -- <名前>` の引数は出力ファイル名にだけ使い、今の `slides.md` を書き出す。`build:all`・`check:*` の後の `slides.md` は最後のデッキを指すので、必ず先に `pnpm run switch -- <名前>` する（[PDF への書き出し](docs/writing-slides.md#pdf-への書き出し)）
- `build:all`・`check:overflow`・`check:visual` は `slides.md` と `dist/` を書き換える。`pnpm run dev` 中なら開いているデッキが切り替わる
- `check:visual` の差あり（終了コード 3）はエラーではないが、手元では `output/visual/`、CI では Summary と Artifact `slides-visual-diff` で意図した差か必ず確かめる。CI の `visual` も 3 では落ちず warning だけ出る（Renovate の PR（head が `renovate/` で始まる）だけは落ちて、自動でマージされない）。ほかの終了コードと見方は [落ちた・差が出たとき](docs/checks.md#落ちた差が出たとき)

## 構成

- `scripts/**/*.ts` の import には `.ts` を付け、実行時のコードを生む TS 構文（enum・namespace・コンストラクタの引数プロパティ）は使わない。`.vue` から `utils/` を import するときは拡張子を付けない（付けると TS5097）。詳しくは [lint・整形・型チェック](docs/development.md#lint整形型チェック)
- `.ts` を `components/` に置かない（Slidev がコンポーネントとして自動登録する）。共通の処理は `utils/` に置く
- 型チェックは vize が optional dependency として入れる TypeScript 7 で行う。`typescript` を直接の依存に入れると `slidev build` が壊れる（[理由](docs/development.md#lint整形型チェック)）
- `scripts/check-visual.ts` を変えるときは、比較元の一時 worktree と `node_modules` を共有しない（[`check:visual`](docs/checks.md#checkvisual)）

## 規約

- lint は oxlint と vize lint（Patina）、どちらも `--max-warnings 0`。oxfmt は `.md`（この CLAUDE.md・docs/）も整形し、`slides/` だけ対象外
- 色は `style.css` の CSS 変数で参照する。白だけの扱いは [配色](docs/development.md#配色)
- `public/` の画像をレイアウト・コンポーネントから参照するときは `assetUrl` を通す（[画像の参照](docs/development.md#画像の参照asseturl)）
- 画像を出すコンポーネントには必ず `alt` を渡す。props の渡し忘れは型チェックでは気づけない（[コンポーネントと画像](docs/writing-slides.md#コンポーネントと画像)）
- `ImageCenter` は `classes="h-360px"` などで高さを指定する
- svg の文字の大きさは属性でなく `style` で書く（[svg の文字の大きさ](docs/writing-slides.md#svg-の文字の大きさ)）
- `colorSchema: light` は `slides/*.md` に書いても効かない（[ダークモード](docs/writing-slides.md#ダークモードcolorschema)）
- 新しい固有名詞・技術用語で cspell に引っかかったら `project-words.txt` に追加する
- `.md` を変えたら、言い換えと文の長さを `mise run prose` で検査する（[日本語の検査](docs/development.md#日本語の検査)）

## 依存更新と CI

各ワークフローと依存更新の分担は [CI](docs/ci.md)。

- GitHub Actions は Dependabot、それ以外（npm・pnpm・Node.js・`mise.toml` のツール）は Renovate が更新する。例外として `jdx/mise-action` の `with: version`（mise 本体のバージョン）は Dependabot が上げないので Renovate が上げる（`uses:` のバージョンは Dependabot）。Dependabot の PR は自動でマージしないので人が見る
- Renovate のパッチの更新は、チェックがすべて通れば自動でマージされる（脆弱性修正と、マイナー以上が混ざったグループは除く）。見た目の差があると `visual` が落ちて止まる（`playwright-chromium`・Node.js の更新は比較の両側が同じバージョンなので差が出ず止まらない。[docs/ci.md](docs/ci.md#依存関係の更新)）
- `mise.toml` の `SPELL_SHA`・`PROSE_SHA` の Renovate の PR は曜日を選ばずに作られ、チェックがすべて通れば自動でマージされる。人が見るのは、自動でマージされずに残ったときだけ（GitHub Pages は作り直さない）
- workflow の `uses:` を変えたら `gh actions-lock` で `actions.lock` を作り直して一緒にコミットする。`minimumReleaseAge`・`permissions`（ビルドと agent skills の承認）の扱いも含め [依存関係の更新](docs/ci.md#依存関係の更新)
- `pnpm install` の最後に「Run "pnpm approve"」と出ても、`pnpm approve --all` などで承認しない。Claude は agent skills を承認しない（承認するかはユーザーが中身を読んで決める。[依存関係の更新](docs/ci.md#依存関係の更新)）
- PR の CI は `build`・`lint`・`cspell`・`prose`・`actionlint`・`Check this repository`・`overflow`・`visual`、`slides/` を変えたときは `export`（PDF）

## 進め方

- スライド・コード・CI の決まりは docs/ に書く。Claude の進め方と、docs から読み取りにくい落とし穴はここに書く
- PR は小さく分ける。ブランチ名は `type/snake_case`（例: `feat/go_connect_day_20261212`、`ci/cspell_timeout`）
  - `type` は `feat`・`fix`・`docs`・`test`・`refactor`・`chore`・`ci` のどれか（PR タイトルの `type` も同じ一覧）
  - `type/` の後ろは英字と数字の単語を `_` でつなぐ。英字と数字以外の記号（`.`・`-`・`/` など）は `_` にし、大文字は小文字にする。英字と数字が混ざった単語（`ds18b20` など）は 1 語のままでよい（例: `chore/cspell_action_v9_3_0`）
  - 依存を更新するボット（Renovate・Dependabot）が作るブランチは対象外。`visual` は `renovate/` で始まるブランチを特別に扱うので、Renovate 以外は `renovate/` で始まるブランチを作らない（[slide-check](docs/ci.md#slide-check)）
- squash merge のみ。PR タイトルがそのままコミットになるので `type: 日本語の要約` にする（例: `chore: vize（TypeScript 7）で型チェックを導入する`）
- PR 本文は日本語で「## 概要」「## 補足」の見出しで書く
- 作業は git worktree（`~/tamachi-go/slide-worktrees/<branch>`）で行い、メインのチェックアウトは `main` のままにしておく
- 実装と評価（レビュー）はサブエージェントに分担し、同じエージェントが自分の実装を評価しない
- push 後は CI を確認し、失敗したら同じ流れで直して再 push する
