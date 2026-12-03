# 能登ポケモン図鑑

能登のポケふた・ポケモンモニュメントを巡って「のと図鑑」を埋めていく、スマホ用のスタンプラリー風サイトです（2026年12月の能登旅行用・私的利用）。

- 図鑑：未発見のポケモンはシルエット＆「？？？」（全29種＋ボーナス1）。スポットで「みつけた！」を押すと登録＆演出。
- 記録：各スマホのブラウザ（localStorage）に保存。友だちとは別々に記録されます。
- マップ：全スポットの地図（OpenStreetMap）＋各スポットのGoogleマップリンク、巡回ルートをGoogleマップで開くボタン。
- スポット：設置場所・スタンプの場所・営業時間・12月の注意点。
- 対象は「ポケふた」と「立体のポケモン（像・オブジェ・ベンチ・遊具）」のみ。壁画・パネル・イラストは数えない。
- 証拠写真：「みつけた！」で撮影/選択した写真を端末内（IndexedDB）に保存。「写真に保存」で共有シートから写真アプリへ。
- 図鑑完成（ボーナス除く29種）でゲーム風の「しょうじょう」を表示。
- UI：図鑑本体は赤い図鑑デザイン、メニュー類は Liquid Glass 風。アイコンは Material Symbols Rounded、文字は Noto Sans JP（しょうじょうは DotGothic16）。

## ポケモン画像の扱い

このリポジトリにはポケモンの画像ファイルを含めていません。画像はブラウザが表示するときにポケモン公式「ポケモンずかん」（zukan.pokemon.co.jp）から直接読み込みます（`data.js` の `OFFICIAL_IMG`）。

## 公開（GitHub Pages）

Settings → Pages → Source: Deploy from a branch → `main` / `(root)` → Save。数分で `https://<ユーザー名>.github.io/notopoke/` で開けます。

## ローカルで動かす

```
python3 -m http.server 8000
```

## クレジット

- 初代ふうテーマのアイコン：[pixelarticons](https://github.com/halfmage/pixelarticons)（MIT License、`px/LICENSE`）
- しょうじょうのフォント：美咲ゴシック（門真 なむ、自由に利用・再配布可）
- 初代ふうテーマの本文フォント：DotGothic16（Google Fonts、SIL OFL）
- 初代ふうテーマのポケモンのドット絵：[PokeAPI/sprites](https://github.com/PokeAPI/sprites) をGitHubから表示時に読み込み（リポジトリには含めない）。ポケモンの著作権は任天堂・クリーチャーズ・ゲームフリークにあります
