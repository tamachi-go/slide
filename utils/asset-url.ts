// public/ のファイルは GitHub Pages で /slide/slides/<名前>/ 配下に置かれるので、BASE_URL を前に付けて参照する
export function assetUrl(path: string): string {
  return import.meta.env.BASE_URL + path.replace(/^\//, '')
}
