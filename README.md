# slide

<div style="text-align: center;">
  <img src="./public/images/common/gopher_only.png" width="360" />
</div>

運営スライド管理しており、[Slidev](https://sli.dev/) で作成しています

[こちらにて公開中](https://tamachi-go.github.io/slide/)

## はじめかた

pnpm と [mise](https://mise.jdx.dev) が入っていれば、clone 後に以下でスライドを書き始められます<br>
セットアップ（`pnpm install` まで）は [開発の手引き](docs/development.md)、`gen` 以降は [スライドの書き方](docs/writing-slides.md) を参照してください

```bash
mise install                   # mise.toml のツールと Node.js（.node-version のバージョン）を入れる
mise exec -- lefthook install  # Gitフックを設定
pnpm install                   # 依存関係のインストール
pnpm run gen -- 20261218       # slides/20261218.md を新規作成
pnpm run switch -- 20261218    # slides.md をそのファイルに切り替え
pnpm run dev                   # http://localhost:3030 で確認
```

## ドキュメント

| ドキュメント                               | 内容                                                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| [スライドの書き方](docs/writing-slides.md) | スライドの作成・切り替え、起動、レイアウト、コンポーネント・画像と alt、QR コード、PDF への書き出し             |
| [開発の手引き](docs/development.md)        | 事前準備、Gitフック、lint・整形・型チェック、配色、assetUrl、ビルド、誤字対策、日本語の検査、ワークフローの検査 |
| [はみ出し・見た目の確認](docs/checks.md)   | `check:overflow`・`check:visual` の使い方、落ちた・差が出たときの見方、見ないもの・見逃すもの                   |
| [CI](docs/ci.md)                           | GitHub Actions の各ワークフロー、GitHub Pages での公開、PDF の Artifact、依存関係の更新                         |

## ライセンス

コード（`components/`・`layouts/`・`utils/`・`scripts/`・`global-bottom.vue`・`style.css`・設定ファイルなど）は [MIT License](./LICENSE) です

スライド本文（`slides/*.md`）と画像（`public/images/`）は MIT License の対象外です

- 画像の権利はそれぞれの権利者に帰属します（スポンサー・他イベントのロゴやバナー、X のロゴなど）
- tamachi.go のロゴ・マスコット（`public/images/common/square.png`・`gopher_only.png`）は [tamachi-go/assets](https://github.com/tamachi-go/assets) のものです。Go Gopher のデザインは [Renée French](https://reneefrench.blogspot.com/) さんによるもので [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)、tamachi.go による改変部分は [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ja) です。利用時のクレジット表記は [assets の README](https://github.com/tamachi-go/assets#ライセンス) を参照してください
