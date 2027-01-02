# CI

GitHub Actions のワークフロー（`.github/workflows/`）と、GitHub Pages での公開、依存関係の更新の仕組みをまとめています<br>
手元で同じチェックを動かす方法は [開発の手引き](./development.md) と [はみ出し・見た目の確認](./checks.md) を参照してください

`main` へのマージに必須のチェックは、`build`・`cspell`・`prose`・`actionlint`・`Check this repository` です

## build

すべての PR で `.github/workflows/build.yml`（チェック名 `build`）が `pnpm run build:all` を実行し、GitHub Pages と同じ手順で全スライドがビルドできるかを確認します（公開はしません）<br>
Renovate の依存関係更新 PR で Slidev が壊れていないかもここで検知できます

## lint

PR と `main` への push で `.github/workflows/lint.yml`（チェック名 `lint`）が `pnpm run lint`・`pnpm run typecheck`・`pnpm run fmt:check` を実行します<br>
各ツールの対象・設定と、警告の扱いは [lint・整形・型チェック](./development.md#lint整形型チェック) を参照してください

## cspell

PR と `main` への push で `.github/workflows/cspell.yml`（チェック名 `cspell`）が Gitフックと同じ `mise run spell` で、`cspell.config.yaml` の設定どおりに追跡しているファイル全体の誤字を確かめます。cSpell のバージョンと調べ方は [tamachi-go/.github](https://github.com/tamachi-go/.github#cspell-のワークフローテンプレート) の `tools/_cspell` にあり、`tools/spell.sh` が `mise.toml` の `SPELL_SHA` に固定したコミットのものを取ってきて使います。`SPELL_SHA` は Renovate が .github の `main` に合わせて上げ、CI が通れば自動でマージします。pnpm の依存は入れません<br>
辞書に単語を足すときは [誤字対策](./development.md#誤字対策) を参照してください

## prose

PR で `.github/workflows/prose.yml`（チェック名 `prose`）が `mise run prose` を実行し、変更した Markdown の行を textlint で検査します<br>
Markdown と検査の仕組みが変わっていなければ、検査せずに成功で終わります<br>
指摘の見方は [日本語の検査](./development.md#日本語の検査) を参照してください

## actionlint

PR と `main` への push で `.github/workflows/actionlint.yml`（チェック名 `actionlint`）が `mise run actionlint` を実行し、すべてのワークフローを検査します<br>
手元での実行方法は [ワークフローの検査](./development.md#ワークフローの検査) を参照してください

## repo-check

PR と `main` への push で `.github/workflows/repo-check.yml`（チェック名 `Check this repository`）が、JavaScript の混入と、lint・formatter の呼び忘れなどを検査します<br>
中身は tamachi-go/.github の `tools/repo-check` です。落とすもの・例外の書き方・手元での実行方法は [repo-check.md](https://github.com/tamachi-go/.github/blob/main/docs/repo-check.md) を参照してください

## slide-check

PR では `.github/workflows/slide-check.yml` が [`check:overflow`・`check:visual`](./checks.md) の両方を動かします（どちらもすべての PR。スタイル・コンポーネント・依存の更新でも見た目が変わるため）

- チェック名 `overflow`: `pnpm run check:overflow` を実行し、はみ出しがあれば落ちます
- チェック名 `visual`: `pnpm run check:visual -- HEAD^1` でマージ先の今の先端（PR のマージコミットの1つ目の親）と比べます。差が出たときと失敗したときの扱いは次のとおりです
  - Renovate 以外の PR で差あり（終了コード 3）: 本文を変える PR では差が出るのが正しいので、落としません。「見た目の差」の warning を出し、ジョブの Summary に一覧を出し、画像を Artifact `slides-visual-diff` に残します
  - Renovate の PR（head のブランチが `renovate/` で始まる）で差あり: 落として、自動でマージされないようにします。Renovate の PR は本文を変えず、パッチは自動でマージされるためです。Summary と Artifact は同じく残ります
  - それ以外の失敗: 落ちます

落ちた・差が出たときの見方は [はみ出し・見た目の確認](./checks.md#落ちた差が出たとき) を参照してください

## export-pdf

`slides/` に変更のあった push / PR では `.github/workflows/export-pdf.yml` が変更されたスライドだけを PDF にエクスポートし、Actions の実行結果に Artifact `slides-pdf` として添付します<br>
全件まとめて出力したい場合は Actions タブから `Export PDF` を手動実行（`workflow_dispatch`）してください

## deploy-pages（GitHub Pages への公開）

`main` に push すると GitHub Actions（`.github/workflows/deploy-pages.yml`）が `pnpm run build:all` で `slides/` 配下の全イベントをビルドし、GitHub Pages にアーカイブとして公開します。公開するものに関係しない README・`docs/`・`mise.toml`・lint や cSpell の設定などだけの変更では作り直しません（`deploy-pages.yml` の `paths-ignore`。ただし `actions.lock` が変わる（action の更新）ときは走ります）<br>
Actions タブから `Deploy to GitHub Pages` を手動実行（`workflow_dispatch`）しても公開できます

- 一覧: `https://tamachi-go.github.io/slide/`
- 各イベント: `https://tamachi-go.github.io/slide/slides/<名前>/`

初回のみ、リポジトリの Settings → Pages → Source を **GitHub Actions** に設定してください

## 依存関係の更新

- [Renovate](https://docs.renovatebot.com): 設定は [`renovate.json`](../renovate.json)、共通設定は [tamachi-go/.github の renovate-config.json](https://github.com/tamachi-go/.github/blob/main/renovate-config.json) にあります
  - npm パッケージ・`package.json` の `packageManager`（pnpm）・`.node-version` の Node.js・`mise.toml` のツール（lefthook・actionlint・shellcheck）・`jdx/mise-action` の `with: version`（mise 本体のバージョン）を更新します。`with: version` も Renovate が更新するのは、Dependabot が上げないためです
  - PR は月曜 0〜12 時台（JST）に作られ、状況は「Dependency Dashboard」issue で確認できます
  - リリースから 7 日（npm パッケージのメジャーは pnpm も含めて 14 日）経つまで PR を作りません。`.node-version` の Node.js は 10 日待ち（Renovate が公開日に使う `https://nodejs.org/dist/index.json` の `date` より配布が遅れることがあるため）、LTS のバージョンにだけ上げます。脆弱性修正は待たずに作ります
  - Slidev（`@slidev/*`）はまとめて 1 PR、devDependencies のマイナー・パッチもまとめて 1 PR にします。`@types/node` のメジャー更新は Dependency Dashboard で承認したときだけ作ります
  - パッチの更新は、チェックがすべて通れば Renovate が自動でマージします。npm パッケージ・pnpm・`.node-version` の更新では GitHub Pages も作り直され、`mise.toml` のツールと `cspell.yml`・`prose.yml`・`actionlint.yml` の mise 本体の更新では作り直しません（`deploy-pages.yml` の `paths-ignore`）。グループの PR は、入っている更新がすべてパッチのときだけ自動でマージします（devDependencies のグループにマイナーが 1 つでも混ざれば人が見ます）。脆弱性修正は自動でマージしません
  - Renovate の PR では `visual` が見た目の差で落ちるので、見た目が変わるパッチの更新は自動でマージされずに残ります。下の順に見て、問題がなければ手でマージします<br>
    ただし `playwright-chromium` と Node.js の更新では、`visual` に差が出ず、見た目が変わっても止まりません。比較元と今の両方を、同じバージョンの playwright で撮り、同じバージョンの Node.js でビルドするためです。使うのは、今の作業ツリーの playwright と、CI で入れた Node.js です（[`check:visual`](./checks.md#checkvisual)）
- `mise.toml` の `SPELL_SHA` と `PROSE_SHA` は、cSpell と textlint を取ってくる tamachi-go/.github のコミットです。更新の PR は曜日を選ばずに作られ、チェックがすべて通れば Renovate が自動でマージします。人が見るのは、自動でマージされずに残ったときだけです。`cspell` か `prose` が落ちていたら、更新のせいかほかの原因かをログで見分けます（[Renovate の共通設定](https://github.com/tamachi-go/.github/blob/main/docs/renovate.md#残った-pr-の見分け方と人が見るときに確かめること)）。GitHub Pages は作り直しません
- Dependabot（[`.github/dependabot.yml`](../.github/dependabot.yml)）: GitHub Actions の `uses:` のみ（`jdx/mise-action` の `with: version` は上げません）。action を上げる PR で `.github/workflows/actions.lock` も一緒に再生成するため。Dependabot の PR は自動でマージしないので、すべて人が見ます

手で依存や workflow を変えるときは、次を守ります

- workflow の `uses:` を足す・変えるときは `gh actions-lock` で `.github/workflows/actions.lock` を作り直し、一緒にコミットします（lock は手で編集しません）。このリポジトリは lock を導入済みです。そのため、workflow が使う action は lock にあるものでなければならず、実行されるのは lock に固定したコミットです（[GitHub Docs](https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles)）。`gh actions-lock` は拡張なので、入っていなければ `gh extension install github/gh-actions-lock` で入れます
- `pnpm-workspace.yaml` の `minimumReleaseAge: 2880`（公開から 2 日未満のバージョンを解決しない）は外しません
- ビルドスクリプトを持つ依存は `pnpm-workspace.yaml` の `permissions` で `build: true` にしていないと `pnpm install` が落ちます。落ちても機械的に足さず、本当にビルドスクリプトが要る依存か確かめてから足します
- `permissions` は pnpm 12.11 以上が前提です（`package.json` の `packageManager` のバージョン）。古い pnpm でバージョンの自動切り替えを切って入れると、`playwright-chromium` のビルドが黙って飛ばされることがあります
- 依存が同梱する agent skills（`.claude/skills` などにリンクされる指示書やスクリプト）は原則として承認しません。`pnpm install` の最後に「Packages awaiting approval」で skills が出たら、中身を読んで判断し、拒否するなら `permissions` のそのパッケージに `skills: false` を書きます。`pnpm approve '!<パッケージ名>'` では build など承認待ちでない権限まで拒否されることがあるので、build を許可している依存には使いません

Renovate の PR のうち、次のどれかに当たるものは、自動でマージされずに残ったものです

- 本文の `**Automerge**:` の行が `Disabled` で始まるもの
- 本文の `**Automerge**:` の行が `Enabled.` なのに、チェックがすべて通ってから 6 時間ほど過ぎても開いているもの
- 本文の `**Automerge**:` の行が `Enabled.` で、落ちたチェックがあるもの（見た目の差で `visual` が落ちたパッチの更新など）

Dependabot の PR と、自動でマージされずに残った Renovate の PR は、次の順に見ます

1. `build`・`lint` が通っているか（Slidev などが壊れていないか）
2. `slide-check` の `overflow` が通り、`visual` に差がないか（依存の更新では本文は変わらないので、差がないのが普通です。Renovate の PR では差があると `visual` が落ちます）
3. 差があれば Artifact `slides-visual-diff` の画像で、どのスライドがどう変わったかを確かめる。Renovate の PR は、変化に問題がなく、落ちた理由が `visual` の見た目の差だけなら、手でマージする
