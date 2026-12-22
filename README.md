# RFM顧客分析ツール（RFM Pipeline & Viewer）

取引明細CSVをアップロードするだけで、データ清洗から顧客セグメント化、機械学習モデルによる予測、SHAPによる説明までを自動実行し、結果をWeb画面（Viewer）で確認できる分析ツールです。

専門知識のない現場でも使えるよう、顧客セグメントには「Champions（最優良顧客）」のような分かりやすい名前と、セグメントごとの具体的な施策の示唆を表示します（施策文はルールベースの定型文です。例として「高価値顧客には専属サポートの提供を推奨」といった内容が、セグメントの特性に応じて表示されます）。

同梱の `data_layer/uploads/data.csv` はサンプルデータ（約54万行、45MB）で、そのまま試用できます。実顧客データではありません。

## 背景

台湾のAIコンテスト向けに、多国籍チームで開発した作品です（入賞）。全体設計とフロントエンドUIを担当しました。

共同制作者: fuuu555、Joseph Chen、拓馬（takuma119）

## 機能

アップロード後、以下のパイプライン（Stage 1–8）が自動実行されます。

| Stage | 内容 |
|---|---|
| 1 | データ清洗（顧客ID欠損・重複の除去、日付変換） |
| 2 | 返品・キャンセル数量の推定と金額の再計算 |
| 3 | 商品説明のキーワードと価格帯による商品クラスタリング（KMeans、5群）。群にはルールベースで名前を付けます |
| 4 | RFM分析（Recency=最終購入からの日数、Frequency=購入回数、Monetary=総支出）を顧客ごとに計算し、四分位スコアから8セグメントに分類 |
| 5 | 複数の分類モデル（Random Forest、Gradient Boosting、KNN、ロジスティック回帰、SVC、決定木、AdaBoost）とVotingアンサンブルでセグメントを予測 |
| 6 | テスト期間データでの予測・評価 |
| 7 | SHAPによる特徴重要度とサンプル別の説明（グラフ・CSV出力） |
| 8 | 結果CSVのDBへの自動取込（デフォルトはSQLiteファイル `data/rfm.db`。MySQLにも切替可能。下記参照） |

Viewer（6ページ）では、期間（月・年）を切り替えながら次を確認できます。

1. 概要: KPI（売上・注文数・アクティブ会員・高価値会員）と地域分布
2. インサイト: 時系列の推移
3. 商品群: Stage 3の商品クラスタ（キーワード、単価、返品率）、CSVダウンロード、キーワードランキング
4. 顧客セグメント: Stage 4のセグメント（規模、消費額、頻度、施策の示唆）、顧客CSVダウンロード、セグメント別トップ商品
5. モデル評価: Stage 5–6の分類器評価
6. SHAP詳細: モデル別の特徴重要度ランキングとグラフ

顧客セグメントは次の8種類です: Champions / Loyal Customers / At Risk / Lost / Need Attention / Promising / Big Spenders / Standard。

## 必要な環境

- Python 3.12 で動作確認（`requirements.txt` の依存関係で確認）
- Node.js（フロントエンドのビルド確認は Node.js 24 で実施）
- MySQL（Stage 8をMySQLへ取込む場合のみ。デフォルトのSQLiteでは不要）

## クイックスタート（Windows）

クローン後、プロジェクト直下の `start.bat` をダブルクリックするだけで起動できます。初回のみ、Python仮想環境（`.venv`）の作成・`requirements.txt` のインストールと、フロントエンドの `npm install` が自動で実行されるため数分かかります（事前に Python 3.12 と Node.js のインストールが必要です）。2回目以降はセットアップをスキップして、バックエンド（http://localhost:8000）とフロントエンド（http://localhost:5173）が立ち上がり、ブラウザが開きます。停止は、開いた2つのコマンドウィンドウを閉じるだけです。手動でセットアップ・起動する場合は以下の手順を参照してください。

## セットアップ

### 1. バックエンド（FastAPI）

プロジェクトのルートで実行します。

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn backend.server:app --reload --port 8000
```

NLTKのデータ（punkt、averaged_perceptron_tagger）はStage 3実行時に自動でダウンロードされます。

### 2. 環境変数（.env）※任意

**`.env` は任意です。** 無くてもバックエンドは起動し、CSVアップロードからStage 1–8、Viewer表示までそのまま完走します。Stage 8（DB取込）はデフォルトでSQLiteファイル `data/rfm.db` へ取込むため、DBサーバーの準備は不要です（SQLiteファイルは生成物としてGit対象外です）。

従来のMySQL方式に戻す場合は、プロジェクトのルートに `.env` を作成し（`.env.example` をコピーして編集）、`DATA_DB_URL` を設定してください。`.env` はGitに含めないでください。

```ini
# MySQLへ取込む場合のみ設定（未設定ならSQLite: data/rfm.db）
DATA_DB_URL=mysql+pymysql://<user>:<password>@localhost:3306/<database>
# DB取込自体を止める場合
# DATA_DB_URL=none
# 任意: アップロード上限MB（既定100）
MAX_UPLOAD_MB=100
```

フロントエンド側は任意で `VITE_API_BASE_URL`（既定 `http://localhost:8000`）と `VITE_MAX_UPLOAD_MB` を設定できます。これらはViteが読むため、リポジトリルートの `.env` ではなく `frontend/.env` に置いてください（`frontend/.env` もGit対象外です）。

※商品群の命名と施策文は現在ルールベースです。コード内コメントにGemini命名（`USE_GEMINI_NAMING` / `GEMINI_API_KEY`）の構想がありますが、未実装のためAPIキーは不要です。

### 3. フロントエンド（React + Vite）

```powershell
cd frontend
npm install
npm run dev
```

ブラウザで http://localhost:5173 を開きます。

## 使い方

1. バックエンドとフロントエンドを起動する
2. 画面に取引明細CSVをドラッグ＆ドロップする（上限は既定100MB）。同梱のサンプル `data_layer/uploads/data.csv` をそのままアップロードして試すこともできます
3. Stage 1–8が自動実行され、進捗が表示される（`.env` が無ければStage 8はSQLite `data/rfm.db` へ取込みます）
4. 完了後、Viewerで期間を切り替えながら結果を確認する。既存の分析結果だけを見たい場合はアップロードをスキップできます

### 入力CSVの形式

次の列を持つ取引明細CSVを想定しています（列名は英語のまま）。

| 列名 | 内容 |
|---|---|
| `InvoiceNo` | 注文番号 |
| `StockCode` | 商品コード |
| `Description` | 商品説明 |
| `Quantity` | 数量（返品は負数） |
| `InvoiceDate` | 購入日時 |
| `UnitPrice` | 単価 |
| `CustomerID` | 顧客ID |
| `Country` | 国・地域 |

## フォルダ構成

```
backend/        FastAPIサーバー（アップロード受付、pipeline実行、レポートAPI）
data_layer/     Stage 1–7の分析スクリプトとpipeline
  artifacts/    分析結果の出力先（生成物、Git対象外）
  uploads/      アップロードされたCSVの保存先（同梱サンプル data.csv のみGit対象）
database/       DB取込（Stage 8。デフォルトSQLite、DATA_DB_URL設定時はMySQL等）
data/           SQLite DBファイル（data/rfm.db）の置き場（生成物、Git対象外）
frontend/       React + ViteのViewer
  src/pages/    アップロード画面とViewer各ページ
```

主なAPI: `POST /upload`、`GET /pipeline/status`、`GET /report/latest`（`?period=YYYY-MM` または `YYYY`）、`GET /stage3/cluster/{id}/download`、`GET /stage3/cluster/{id}/top-keywords`、`GET /stage3/top-keywords`、`GET /stage4/segment/{id}/download`、`GET /stage4/segment/{id}/top-products`。

## 注意点・既知の問題

- Stage 4の訓練/テスト分割日は `2011-10-01` に固定されています。対象データの期間が異なる場合は `data_layer/stage4_customer_segmentation.py` の修正が必要です（同梱サンプルデータはこの前提に合っています）。
- UIの表示言語は中国語・日本語・英語が混在しています（コンテスト当時のまま）。
- Stage 8は `DATA_DB_URL` 未設定時にSQLite（`data/rfm.db`）へ取込みます。`DATA_DB_URL=none` で取込をスキップできます。MySQL設定時に接続できない場合はStage 8がエラーになりますが、Stage 1–7の結果とViewer表示は利用できます。
- SQLite化前の版に戻したい場合は、タグ `pre-sqlite`（`git checkout pre-sqlite`）がSQLite化前コミットです。

## ライセンス

未定（チーム共同制作のため）。
