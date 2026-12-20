# 全国七福神めぐり

全国の七福神巡りコースを日本地図から探し、札所を回った記録を残せるアプリ。

- パッケージ名: `jp.k3286.shichifukujinmeguri`
- 現在のバージョン: 1.7（versionCode 8）
- 構成: 単一Activity + WebView（既存アプリと同じ方式）。広告用に AdMob 依存AAR/JARを手動組み込み（`tools/prepare_ads.py` でマニフェスト統合）
- 日本地図はWikimedia Commons「Japan prefectures.svg」（Andreasl01作、CC0）を加工して埋め込み、出典をアプリ内に明記。都道府県タップで絞り込み、コースのある県にピン表示
- 札所の地図リンクはGoogleマップ検索を外部アプリ/ブラウザで開く
- 広告: Google AdMob のバナー広告を「バッジ」と「設定」の画面の下部に表示（コースや七福神紹介の画面には表示しません）。デバッグビルドではテスト広告ユニットを使用
- 更新のお知らせ: 起動時に GitHub Pages の `docs/version.json`（https://k3286.github.io/zenkoku-shichifukujin-meguri/version.json）を確認し、新しい版があれば画面上部にバナーを表示（「Playで更新」でPlayページ、×でその版は再表示しない。個人情報は送らない。取得できないときは何も出ない）

## できること

- トップ画面のリアルな日本地図（都道府県境界あり、県タップでコース絞り込み、コースのある県にピン）
- 収録コース135件（40都道府県。札所未確認の3件は「札所は確認中」表示）
- コース一覧・検索
- 地図の県タップでその地域に拡大表示
- スタート札所を選ぶと順路候補（公式順／逆回り／まだ行ってない所を先に）が表示され、札所一覧が並び替わる
- 「この順路でナビ開始」でGoogleマップの徒歩経路案内を開く
- コース詳細: 札所・神様・ご利益、地図リンク
- 回ったチェック＋日付記録（yyyy/mm/dd）、コース達成率
- 制覇バッジ: 札所を全部回るとコース名入りバッジを獲得（お祝い表示、一度獲得したらチェックを外しても保持）。「バッジ」タブでコレクション表示（獲得済みカラー／未獲得グレー、獲得数表示）。コース一覧と日本地図にも制覇印。地図の県は制覇状況で色が段階変化（未制覇=薄赤、一部制覇=制覇割合に応じて濃いオレンジ、県内全制覇=金色＋🏅、凡例表示あり）。県選択でその県の制覇数が分かる
- 七福神7柱の紹介
- 初回案内、使い方、フィードバック（設定の「フィードバックを送る」から、他アプリと共通のフィードバックフォームを開きます）
- 起動時の更新お知らせ（新しい版があるときだけ表示）

## ビルド

Gradleは使わず手動ビルド（`~/TOOLS.md` 参照）。

```sh
./build.sh
```

`shichifukujin-meguri-v8.apk`（デバッグ署名）と、Play提出用の
`shichifukujin-meguri-v8.aab`（upload鍵署名）ができます。
配布はPlayトラック（内部テスト等）経由が原則で、ファイルサーバーへは上げません。

## テスト

```sh
cd ~/workspace/.render-tools && node shichifukujin/test_shichifukujin.mjs
node shichifukujin/test_shichifukujin_ads.mjs  # 広告配置テスト
node shichifukujin/test_shichifukujin_update.mjs  # 更新のお知らせテスト
node shichifukujin/test_shichifukujin_feedback.mjs  # フィードバックリンク先テスト
```

スマホ幅360pxとタブレット幅820pxの両方で確認します。

## version.json の運用（更新のお知らせ）

- `docs/version.json` は現在 Play で公開されている版を書きます（いまは内部テスト版 1.7 / versionCode 8）。
- 新版は Play の審査が通って公開されてから、`docs/version.json` をその版に上げます。先に上げると、まだ無い版の「更新あり」が出てしまいます。
- GitHub Pages は main ブランチの `/docs` を公開元にします。
