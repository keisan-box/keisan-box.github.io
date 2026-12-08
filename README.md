# かんたん計算ツール箱（長期施策：無料Webツール）

検索され続ける計算・変換ツールを GitHub Pages（無料）で公開し、広告・アフィリエイトで収益化するサイト。

## 中身
- `tools.json` … ツール一覧（タイトル・説明・カテゴリ）
- `src/tools/<slug>.html` … 各ツール本体（入力UI・計算JS・解説文）
- `build.py` … `dist/` に全ページ・sitemap.xml・robots.txt・ads.txt を生成
- `.github/workflows/deploy.yml` … push時と毎週月曜3時（JST）に自動ビルド＆公開
- `config.json` … サイトURL、AdSenseのID、アフィリエイト枠、相互送客リンク

## 自動で回る部分
- push / 毎週の再ビルドで sitemap の更新日が更新され、公開も自動
- ツール追加は `tools.json` に1行＋`src/tools/` に1ファイル

## 公開手順（初回のみ・本人作業あり）
1. GitHub アカウントを作る（入力までサポート可。メール認証は本人）
2. 公開リポジトリ `keisan-box.github.io` を作成（ルートで公開＝AdSense審査に有利）
3. claude.ai で GitHub を連携 → こちらで push
4. リポジトリ Settings → Pages → Source を「GitHub Actions」に
5. Google Search Console にサイト登録（本人のGoogleアカウント）
6. 記事・アクセスが育ったら（目安1〜3か月）AdSense申請 → `config.json` の `adsense_client` に ca-pub-xxxx を入れる

## 収益化
- AdSense：審査通過後に自動で広告タグと ads.txt を出力
- アフィリエイト：`affiliate_banner_html` に A8.net 等のバナーHTMLを入れると全ページに表示

## ゲーム
- `games.json` … ゲーム一覧、`src/games/<slug>.html` … ゲーム本体（Canvas + JS、外部ライブラリなし）
- まるもちタワー（`mochi-tower`）：揺れるおもちをタップで落として積むオリジナルのカジュアルゲーム。「今日のチャレンジ」は日本時間の日付で毎日条件が変わり、結果は X などにシェアできる
- ゲームページにも AdSense / アフィリエイト枠が自動で入る。ゲーム追加は `games.json` に1行＋`src/games/` に1ファイル
