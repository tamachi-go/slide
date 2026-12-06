// vize は vite.config.* の `vue:` を読むが、Slidev のビルド設定に lint の設定を混ぜないよう別ファイルにして -c で渡す。
// 同じ形（`vue:` の下）で書かないと vize が廃止済みの vize.config.* とみなしてエラーにする。
export default {
  vue: {
    linter: {
      preset: 'happy-path',
      rules: {
        // 既存の WifiInfo.vue が該当する。直すと props の型が変わるので、lint 導入とは別の PR で扱う
        'script/no-required-prop-with-default': 'warn',
      },
    },
  },
}
