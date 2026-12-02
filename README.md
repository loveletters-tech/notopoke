# 能登ポケモン図鑑

能登のポケふた・ポケモンモニュメントを巡って「のと図鑑」を埋めていく、スマホ用のスタンプラリー風サイトです（2026年12月の能登旅行用・私的利用）。

- 図鑑：未発見のポケモンはシルエット＆「？？？」。スポットで「みつけた！」を押すと登録＆演出。
- 記録：各スマホのブラウザ（localStorage）に保存。友だちとは別々に記録されます。
- マップ：全スポットの地図（OpenStreetMap）＋各スポットのGoogleマップリンク、巡回ルートをGoogleマップで開くボタン、Googleマイマップ用KML。
- スポット：設置場所・スタンプの場所・営業時間・12月の注意点。

## ポケモン画像の扱い

このリポジトリにはポケモンの画像ファイルを含めていません。画像はブラウザが表示するときにポケモン公式「ポケモンずかん」（zukan.pokemon.co.jp）から直接読み込みます（`data.js` の `OFFICIAL_IMG`）。
画像を端末に保存して使いたい場合は、`img/0130.png`（全国図鑑番号4桁）のように置いて「せってい → この端末/ローカルの img フォルダ」を選びます。`img/` は `.gitignore` 済みです。

## Googleマイマップで見る

1. https://www.google.com/mymaps で「新しい地図を作成」→「インポート」→ `noto-pokemon.kml` を選ぶ
2. 地図を「リンクを知っている全員が閲覧可」で共有 → メニューの「自分のサイトに埋め込む」で `https://www.google.com/maps/d/embed?mid=...` をコピー
3. `data.js` の `DEFAULT_MYMAPS` に貼る（またはサイトの「せってい」に貼る）

## 公開（GitHub Pages）

Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save。数分で `https://<ユーザー名>.github.io/notopoke/` で開けます。

## ローカルで動かす

```
python3 -m http.server 8000
```
