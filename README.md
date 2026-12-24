# 全国七福神めぐり

全国の七福神巡りコース（40都道府県・135コース）を日本地図から探し、回った札所の記録と制覇バッジを残せるアプリ。県内すべて制覇すると地図のその県が濃い金色＋🏅になります。

- Google Play: https://play.google.com/store/apps/details?id=jp.k3286.shichifukujinmeguri
- パッケージ名: `jp.k3286.shichifukujinmeguri`
- 現在のバージョン: 2.5（versionCode 16、リファクタリング＝地図描画・検索・バッジ一覧の効率化とメモリ削減。見た目・機能は2.4と同じ。本番は2.4（versionCode 15、2026-12-24 08:37公開、100%）で、2.5は公開準備中）
- 構成: 単一Activity + WebView（既存アプリと同じ方式）。広告用に AdMob 依存AAR/JARを手動組み込み（`tools/prepare_ads.py` でマニフェスト統合）
- 日本地図はWikimedia Commons「Japan prefectures.svg」（Andreasl01作、CC0）を加工して埋め込み、出典をアプリ内に明記。都道府県タップで絞り込み、県そのものの色で制覇の進み具合を表示
- 札所の地図リンクはGoogleマップ検索を外部アプリ/ブラウザで開く
- 広告: Google AdMob のバナー広告を「バッジ」と「設定」の画面の下部に表示（コースや七福神紹介の画面には表示しません）。デバッグビルドではテスト広告ユニットを使用
- 更新のお知らせ: 起動時に GitHub Pages の `docs/version.json`（https://k3286.github.io/zenkoku-shichifukujin-meguri/version.json）を確認し、新しい版があれば画面上部にバナーを表示（「Playで更新」でPlayページ、×でその版は再表示しない。個人情報は送らない。取得できないときは何も出ない）

![アイコン](docs/images/icon.png)

## 画面

| 日本地図 | 地図の拡大 | 順路とナビ |
|---|---|---|
| ![日本地図](docs/images/screenshot-1-map.png) | ![地図の拡大](docs/images/screenshot-2-zoom.png) | ![順路](docs/images/screenshot-3-route.png) |

| バッジ | 設定 |
|---|---|
| ![バッジ](docs/images/screenshot-4-badges.png) | ![設定](docs/images/screenshot-5-settings.png) |

使い方: https://k3286.github.io/zenkoku-shichifukujin-meguri/help.html

プライバシーポリシー: https://k3286.github.io/zenkoku-shichifukujin-meguri/privacy-policy.html

## できること

- トップ画面のリアルな日本地図（都道府県境界あり、県タップでコース絞り込み、県の色で制覇の進み具合が分かる）
- 収録コース135件（40都道府県。未収録の県は今後の更新で追加予定で、設定画面にも明記。札所未確認の3件は「札所は確認中」表示。確認中コースだけの県（福岡県）は地図で灰色＋「？」表示にし、県選択時に「札所確認中のため、まだ制覇できません」と表示）
- コース一覧・検索（検索欄は地図の上。コース名・地域・札所名・神様名で検索でき、神様名の表記ゆれ・かな読み・複数語ANDに対応。「京都」は京都府だけに当たり東京都に誤一致しない。検索中は地図と「近くのコース」を畳んで件数と結果を検索欄のすぐ下に表示。いまの条件はチップで表示し個別・一括解除でき、空結果時にも解除ボタンが出る。すべて／進行中／未訪問／制覇済みの絞り込みチップ、最後に開いたコースの「続きから」表示、県を選んで近隣県のコースを表示する「近くのコース」）
- 地図の県タップでその地域に拡大表示（当たり判定拡大、地方ボタン（地方全体が収まる表示）、地図のドラッグ移動とピンチズーム、拡大時に県名表示（県名は各県の形の中・中心付近のやや上に収め、小さい県は文字を小さくして県外に出さない。🏅・？も県の中で県名と重ならない位置）。未収録県は「まだ収録していません、今後の更新で追加予定」と表示。複数県にまたがるコースは、またがる両方の県に数える）
- スタート札所を選ぶと順路候補（公式順／逆回り／まだ行ってない所を先に／未訪問だけ回る）が表示され、札所一覧が並び替わる。同じ札所に複数柱が祀られている場合は1行にまとめ、1回の訪問で全部回ったことになる
- 「この順路でナビ開始」でGoogleマップの経路案内を開く（移動手段はコースごとに徒歩／車を選択でき、未設定のコースは徒歩が既定で、コースごとの選択を覚える）
- コース詳細: 札所・神様・ご利益、地図リンク
- 回ったチェック＋日付記録（yyyy/mm/dd）、コース達成率。訪問チェック時の現在地確認（任意機能。設定でオン/オフ、初回は説明→位置情報の権限要求（前景のみ・精密＋おおよそ）。座標を確認できた札所だけ対象で、精度誤差を差し引いても1km以上離れているときだけ確認ダイアログ。許可なし・座標なし・取得失敗・精度不良は通常記録。現在地・距離は保存も送信もせず、バックアップにも入れない。札所座標はOpenStreetMap contributors（ODbL 1.0）から `tools/make_station_coords.py` で生成し、曖昧なものは除外。座標カバー率は579/954札所＝60.7%）
- 制覇バッジ: 札所を全部回るとコース名入りバッジを獲得（お祝い表示、一度獲得したらチェックを外しても保持）。「バッジ」タブでコレクション表示（獲得済みカラー／未獲得グレー、獲得済みだけ表示の絞り込みあり）。札所確認中の3コースはバッジ分母（132件）と金色判定から除外。コース一覧と日本地図にも制覇印。地図の県そのものの色が制覇状況で変化（未収録=薄灰、未制覇=通常色、一部制覇=橙で進むほど濃く、県内すべて制覇だけ濃い金色＋🏅、確認中=灰色＋？、凡例表示あり）。円やピンは使わない。県選択でその県の制覇数が分かる。獲得したバッジはコース詳細から取り消し可能（確認あり、直後は元に戻せる。札所チェックは残り、地図の色・メダル・バッジ数も連動して戻る）
- 七福神7柱の紹介
- 設定画面はスコアシートアプリと同じ仕様（設定・その他／初回案内／アプリ情報の表形式：バージョン・使い方（ヘルプ）・プライバシーポリシー・フィードバックを送る・更新を確認する。使い方とポリシーは外部ページ、フィードバックは他アプリ共通フォーム）
- 起動時の更新お知らせ（新しい版があるときだけ表示）
- 戻るボタンは詳細→一覧→終了の順。チェック解除・記録リセットは取り消し可能。未来日付は今日に丸め、日付クリアでは記録は消えない（日付未設定表示）
- 記録の書き出し（JSON共有）・読み込み・リセット、文字サイズ（標準／大きめ）とピンチ拡大
- オフライン時は外部リンクを開く前に確認。WebView描画異常時は読み直して復旧

## ビルド

Gradleは使わず手動ビルド（`~/TOOLS.md` 参照）。

```sh
./build.sh
```

`shichifukujin-meguri-v15.apk`（デバッグ署名）と、Play提出用の
`shichifukujin-meguri-v15.aab`（upload鍵署名）ができます。
配布はPlayトラック（内部テスト等）経由が原則で、ファイルサーバーへは上げません。

## テスト

```sh
cd ~/workspace/.render-tools && node shichifukujin/test_shichifukujin.mjs
node shichifukujin/test_shichifukujin_ads.mjs  # 広告配置テスト
node shichifukujin/test_shichifukujin_update.mjs  # 更新のお知らせテスト
node shichifukujin/test_shichifukujin_feedback.mjs  # フィードバックリンク先テスト
node shichifukujin/test_shichifukujin_coverage.mjs  # 収録範囲明記テスト
node shichifukujin/test_shichifukujin_settings.mjs  # 設定画面スコアシート仕様テスト
node shichifukujin/test_shichifukujin_improve.mjs  # 動作仕様改善16件テスト
node shichifukujin/test_shichifukujin_confirming.mjs  # 札所確認中の見せ方テスト
node shichifukujin/test_shichifukujin_search.mjs  # 検索改善1〜7テスト
node shichifukujin/test_shichifukujin_map_medal.mjs  # 地図のメダル・金色表示テスト
node shichifukujin/test_shichifukujin_map_gesture.mjs  # 地図ドラッグ・ピンチ・地方表示テスト
node shichifukujin/test_shichifukujin_refactor25.mjs  # リファクタリング（描画・検索の効率化）テスト
```

スマホ幅360pxとタブレット幅820pxの両方で確認します。

## version.json の運用（更新のお知らせ）

- `docs/version.json` は現在 Play で公開されている版を書きます（いまは本番公開中の 2.4 / versionCode 15）。
- 新版は Play の審査が通って公開されてから、`docs/version.json` をその版に上げます。先に上げると、まだ無い版の「更新あり」が出てしまいます。
- GitHub Pages は main ブランチの `/docs` を公開元にします。
