# TNFD 拠点別自然リスク地図 — MVP

物流企業向け TNFD 開示支援サービスのデモ MVP。拠点ごとの自然関連リスク（洪水・水ストレス・生物多様性）を地図上で可視化します。

## アーキテクチャ

| サービス | 技術 | ポート |
|---|---|---|
| **UI** | Next.js + MapLibre GL JS | `:3000` |
| **API** | FastAPI (Python) | `:8000` |
| **DB** | PostgreSQL + PostGIS | `:5432` |
| **Tiles** | tileserver-gl | `:8080` |

すべて Docker Compose で一括起動します。環境変数の変更のみで AWS（ECS/RDS/CloudFront）へ移植可能です。

## クイックスタート

### 前提条件

- Docker / Docker Compose がインストール済み
- ポート 3000, 5432, 8000, 8080 が空いていること

### 起動手順

```bash
# 1. リポジトリをクローン
git clone <repository-url>
cd tnfd-risk-map-

# 2. 環境変数ファイルを準備（デフォルト値で動作します）
cp .env.example .env

# 3. 全サービスをビルド＆起動
docker compose up --build
```

### 起動後の確認

| URL | 内容 |
|---|---|
| http://localhost:3000 | リスクマップ UI |
| http://localhost:8000/docs | API ドキュメント (Swagger) |
| http://localhost:8000/redoc | API ドキュメント (ReDoc) |
| http://localhost:8000/health | ヘルスチェック |

## 期待される動作

1. **地図表示** — 東京周辺を中心とした地図が表示される
2. **拠点ピン** — 20 件の拠点がリスクレベルに応じた色（赤=High / 橙=Medium / 緑=Low）で表示
3. **レイヤー切替** — 右上のトグルで洪水・水ストレス・生物多様性レイヤーの表示/非表示を切替
4. **ポップアップ** — ピンクリックでスコア内訳（バーグラフ付き）と根拠文が表示
5. **ランキング連動** — 左パネル Top10 クリックで地図がズームし、ポップアップが自動表示

## デモデータ

### 拠点（20 件）
`data/demo_assets.csv` — 東京周辺の仮想物流拠点。各拠点に洪水・水ストレス・生物多様性の個別スコア（0〜5）を持つ。

### リスクレイヤー（3 件）
- `data/demo_layers/flood_hazard.geojson` — 洪水ハザード地域
- `data/demo_layers/water_stress.geojson` — 水ストレス高リスク地域
- `data/demo_layers/biodiversity.geojson` — 保護地域・生態系重要地域

### スコアリング
`shared/scoring/weights.yaml` で重みと閾値を定義。

```
total_score = (flood × 0.45 + water × 0.25 + biodiv × 0.20) × importance_multiplier
risk_level  = Low (≤2.0) / Medium (≤3.5) / High (>3.5)
```

## オフラインタイル導入手順

デモ当日にインターネット接続がない場合、ローカルタイルサーバーを使用できます。

### 準備手順

1. [Mapbox Studio](https://studio.mapbox.com/) または [Maputnik](https://maputnik.github.io/) で東京周辺（bbox: `139.5,35.4,140.0,35.85`）のタイルをエクスポート
2. エクスポート形式は **MBTiles** を選択
3. ファイル名を `tokyo.mbtiles` とし、`data/mbtiles/` に配置
4. `docker compose up` で自動的に読み込まれる
5. `.env` の `NEXT_PUBLIC_OFFLINE_TILES=true`（デフォルト）のままで動作

### デモ当日の確認チェック

- [ ] `data/mbtiles/tokyo.mbtiles` が存在するか確認
- [ ] インターネット切断状態で `docker compose up` → 地図が表示されるか確認

> MBTiles が未配置の場合、自動的に OpenStreetMap の公開タイルにフォールバックします（インターネット接続が必要）。

## 環境変数

| 変数名 | デフォルト値 | 説明 |
|---|---|---|
| `DB_USER` | `tnfd` | PostgreSQL ユーザー名 |
| `DB_PASSWORD` | `tnfdpass` | PostgreSQL パスワード |
| `DB_NAME` | `tnfd_risk` | データベース名 |
| `CORS_ORIGINS` | `http://localhost:3000` | CORS 許可オリジン（カンマ区切り） |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | API エンドポイント |
| `NEXT_PUBLIC_TILES_URL` | `http://localhost:8080` | タイルサーバー URL |
| `NEXT_PUBLIC_OFFLINE_TILES` | `true` | オフラインタイル使用フラグ |
| `NEXT_PUBLIC_FALLBACK_TILES` | OpenStreetMap URL | フォールバックタイル URL |

## API エンドポイント

| Method | Path | 説明 |
|---|---|---|
| GET | `/health` | ヘルスチェック |
| GET | `/assets` | 拠点一覧（スコア付き・total_score 降順） |
| GET | `/layers` | レイヤーメタ一覧 |
| GET | `/layers/{id}` | レイヤー GeoJSON（flood / water_stress / biodiversity） |

## ディレクトリ構成

```
tnfd-risk-map-/
├── docker-compose.yml          # 一発起動
├── .env.example                # 環境変数テンプレート
├── README.md                   # 本ファイル
├── SPEC.md                     # 仕様書
├── services/
│   ├── ui/                     # Next.js + MapLibre GL JS
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── next.config.js
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── pages/
│   │       │   ├── _app.tsx
│   │       │   └── index.tsx
│   │       ├── components/
│   │       │   ├── Map.tsx
│   │       │   ├── PinLayer.tsx
│   │       │   ├── RiskLayerToggle.tsx
│   │       │   ├── Popup.tsx
│   │       │   └── RankingPanel.tsx
│   │       ├── utils/
│   │       │   └── tileUrl.ts
│   │       └── styles/
│   │           └── globals.css
│   ├── api/                    # FastAPI
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   ├── main.py
│   │   ├── schemas.py
│   │   ├── routers/
│   │   │   ├── assets.py
│   │   │   └── layers.py
│   │   └── db/
│   │       ├── connection.py
│   │       ├── models.py
│   │       └── seed.py
│   └── tiles/
│       └── config.json
├── shared/
│   └── scoring/
│       └── weights.yaml
└── data/
    ├── demo_assets.csv
    ├── demo_layers/
    │   ├── flood_hazard.geojson
    │   ├── water_stress.geojson
    │   └── biodiversity.geojson
    └── mbtiles/
        └── .gitkeep
```

## 将来拡張

- **実データ差し替え** — GeoJSON ファイルと CSV を差し替えるだけで切り替え可能
- **新レイヤー追加** — weights.yaml に新項目を追加 + GeoJSON + API ルーティングで完了
- **AI エージェント層** — FastAPI のエンドポイントは外部から呼ばれる前提で設計済み
- **財務換算** — Asset スキーマに `asset_value` フィールド追加で対応可能
- **CSV 再投入** — `POST /ingest/assets` で随時流し込み可能（Phase 2 実装予定）
