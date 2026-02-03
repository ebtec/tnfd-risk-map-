# TNFD 拠点別自然リスク地図 — MVP仕様書（Claude Code 渡し版）

> **バージョン** 2026-02-03 v1.0  
> **宛先** Claude Code セッション  
> **目的** このドキュメント1つを読んで、動くリポジトリを生成できる状態にする

---

## 0. 絶対条件（安全・品質・手戻り防止）

1. **破壊的操作禁止** — `rm -rf` / `rmdir` / `del` / `format` / ルート階層削除などは実行しない。必要な場合は「コマンド全文＋対象パス＋理由＋代替案」を提示し、人間の明示承認を得る。
2. **作業範囲** — リポジトリ配下のみで作業。ホームや外部ドライブを触らない。
3. **実行環境固定** — Docker Compose で構成を固定し、ローカル→AWS移行が「作業化」できる状態にする。
4. **検証可能** — 変更はすべて成果物として提示し、検証可能な形にする。

---

## 1. プロダクト背景（なぜこれを作るのか）

### 1.1 商材としての位置付け

物流企業向けのTNFD開示支援サービスの中で、「拠点別自然リスク地図」が最も短期で経営インパクトが出る商材である。

- **キラーポイント** — 「Locate」の結果が地図で一発に見える＋監査に耐える成果物になる
- **売りやすい組み合わせ** — (A) 拠点別リスク地図 → (B) 財務換算（ストレステスト）の2点セット
- **高単価になりやすい提供形態** — 初回납品＋毎期アップデート運用（サブスク）

### 1.2 今回の成果物とスコープ

今回は **(A) 拠点別自然リスク地図の「デモMVP」** を作る。(B) 財務換算は後続タスクとする。

- **対象** — 東京周辺の仮想拠点 20 件、3レイヤー（洪水・水ストレス・生物多様性）
- **デモ想定シナリオ** — 顧客（物流企業）の社内会議室で、インターネット接続が不明な環境でも動く
- **将来** — AWS上に同じコンテナで移植し、実データに差し替えて商材化する

---

## 2. アーキテクチャ

### 2.1 構成図（テキスト）

```
┌─────────────────────────────────────────────────┐
│  ブラウザ  (http://localhost:3000)               │
│   Next.js (React) + MapLibre GL JS              │
│   - 拠点ピン・レイヤー切替・ランキング・ポップアップ│
└────────────┬────────────────────┬───────────────┘
             │ GET /assets        │ GET /layers/{id}
             ▼                    ▼
┌─────────────────┐  ┌─────────────────────────┐
│  FastAPI (API)  │  │  tileserver-gl (Tiles)  │
│  :8000          │  │  :8080                  │
│  - /health      │  │  - ベース地図タイル配信  │
│  - /assets      │  │  - MBTiles/PMTiles      │
│  - /layers      │  │    (オフライン対応)      │
│  - /layers/{id} │  └─────────────────────────┘
└────────┬────────┘
         │ ORM / PostGIS
         ▼
┌─────────────────┐
│  PostgreSQL     │
│  + PostGIS      │
│  :5432          │
│  - 拠点データ    │
│  - スコア       │
│  - レイヤーメタ  │
└─────────────────┘
```

### 2.2 ローカル→AWS 対応表

| ローカル（Docker Compose） | AWS（将来移植先） | 変更が必要なもの |
|---|---|---|
| Next.js コンテナ | S3 + CloudFront（または ECS） | なし（コード変更なし） |
| FastAPI コンテナ | ECS / Fargate | なし |
| PostgreSQL コンテナ | RDS for PostgreSQL + PostGIS | **接続先（環境変数のみ）** |
| tileserver-gl コンテナ | S3 + CloudFront（PMTiles）または ECS | **タイルURL（環境変数のみ）** |

> **原則：全接続先は環境変数で管理し、コード変更なしでローカル↔AWSを切り替えられる。**

### 2.3 設計の禁事項

- AIに「地図の真偽・リスク判断」を任せない。GIS計算は決定論（Python / PostGIS）で固める。
- AIエージェント層（LangGraph等）はPhase 2以降で追加する。MVPでは不要。
- ただし、FastAPIのエンドポイント・命名規則は「後にエージェント層から呼ばれる」ことを想定して設計する。

---

## 3. リポジトリ構成

```
tnfd-risk-map/
├── docker-compose.yml          # 一発起動
├── .env                        # 環境変数テンプレ（.env.example）
├── README.md                   # デモ実行手順・オフラインタイル導入手順
│
├── services/
│   ├── ui/                     # Next.js + MapLibre GL JS
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── next.config.js
│   │   └── src/
│   │       ├── pages/index.tsx          # シングルページ
│   │       ├── components/
│   │       │   ├── Map.tsx              # MapLibre地図本体
│   │       │   ├── PinLayer.tsx         # 拠点ピン
│   │       │   ├── RiskLayerToggle.tsx  # レイヤー切替トグル
│   │       │   ├── Popup.tsx            # クリック時ポップアップ
│   │       │   └── RankingPanel.tsx     # 左パネル Top10
│   │       └── utils/
│   │           └── tileUrl.ts           # オフライン/オンライン切り替え
│   │
│   ├── api/                    # FastAPI
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   ├── main.py             # エントリポイント・CORS設定
│   │   ├── routers/
│   │   │   ├── assets.py       # GET /assets
│   │   │   └── layers.py       # GET /layers, GET /layers/{id}
│   │   ├── db/
│   │   │   ├── connection.py   # 環境変数からDB接続
│   │   │   ├── models.py       # SQLAlchemy モデル
│   │   │   └── seed.py         # デモデータ投入スクリプト
│   │   └── schemas.py          # Pydantic スキーマ（OpenAPI = 自動生成）
│   │
│   └── tiles/                  # tileserver-gl
│       └── config.json         # MBTilesの配置パス指定
│
├── shared/
│   └── scoring/
│       └── weights.yaml        # リスク重み・閾値定義
│
└── data/
    ├── demo_assets.csv         # デモ拠点 20 件（東京周辺）
    ├── demo_layers/
    │   ├── flood_hazard.geojson
    │   ├── water_stress.geojson
    │   └── biodiversity.geojson
    └── mbtiles/                # ← オフラインタイル配置先（別途準備）
        └── .gitkeep
```

---

## 4. Docker Compose 定義

```yaml
# docker-compose.yml
version: "3.8"

services:
  db:
    image: postgis/postgis:16-3.4
    environment:
      POSTGRES_USER: ${DB_USER:-tnfd}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-tnfdpass}
      POSTGRES_DB: ${DB_NAME:-tnfd_risk}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U tnfd"]
      interval: 5s
      timeout: 3s
      retries: 5

  api:
    build: ./services/api
    ports:
      - "8000:8000"
    depends_on:
      db:
        condition: service_healthy
    environment:
      DATABASE_URL: postgresql://${DB_USER:-tnfd}:${DB_PASSWORD:-tnfdpass}@db:5432/${DB_NAME:-tnfd_risk}
      WEIGHTS_PATH: /app/shared/scoring/weights.yaml
      CORS_ORIGINS: http://localhost:3000
    volumes:
      - ./shared:/app/shared
      - ./data:/app/data

  tiles:
    image: maptiler/tileserver-gl:latest
    ports:
      - "8080:8080"
    volumes:
      - ./data/mbtiles:/data
    command: ["--config", "/data/config.json"]

  ui:
    build: ./services/ui
    ports:
      - "3000:3000"
    depends_on:
      - api
      - tiles
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:8000
      NEXT_PUBLIC_TILES_URL: http://localhost:8080
      NEXT_PUBLIC_OFFLINE_TILES: "true"   # MBTilesがある場合true
      NEXT_PUBLIC_FALLBACK_TILES: "https://tile.openstreetmap.org/{z}/{x}/{y}.png"

volumes:
  pgdata:
```

---

## 5. スコアリング仕様

### 5.1 weights.yaml

```yaml
# shared/scoring/weights.yaml
version: "1.0"
description: "TNFD リスクスコアリング重み定義 — クライアントごとに重み変更・再計算可能"

layers:
  flood:
    weight: 0.45
    score_range: [0, 5]
    description: "洪水・浸水ハザード"
  water_stress:
    weight: 0.25
    score_range: [0, 5]
    description: "水ストレス指標"
  biodiversity:
    weight: 0.20
    score_range: [0, 5]
    description: "保護地域・重要生物多様性の近接度"
  # 将来追加可能
  # regulatory:
  #   weight: 0.10
  #   score_range: [0, 5]
  #   description: "規制・保護地域の近接"

thresholds:
  low:
    max: 2.0       # total_score ≤ 2.0 → Low
  medium:
    max: 3.5       # 2.0 < total_score ≤ 3.5 → Medium
  high:
    min: 3.5       # total_score > 3.5 → High

importance_multiplier:
  bcp_critical: 1.2   # BCP重要拠点は×1.2
  default: 1.0

# 計算式
# total_score = (Σ weight_i × score_i) × importance_multiplier
# risk_level  = thresholds で Low / Medium / High に判定
```

### 5.2 スコア計算のルール

- 計算は **API側（Python）で行う**。UIは表示のみ。
- 重みの合計は 1.0 とする（現時点で flood 0.45 + water 0.25 + biodiv 0.20 = 0.90。将来 regulatory 0.10 を追加で 1.0）。
- MVPでは `importance_multiplier` は全拠点 `default: 1.0` とし、CSVに `bcp_critical` フラグを持たせて将来拡張可能にする。

---

## 6. API 設計（OpenAPI 準拠）

### 6.1 エンドポイント一覧

| Method | Path | 説明 | レスポンス |
|---|---|---|---|
| GET | `/health` | ヘルスチェック | `{"status": "ok"}` |
| GET | `/assets` | 拠点一覧（スコア付き） | Asset[] |
| GET | `/layers` | レイヤーメタ一覧 | LayerMeta[] |
| GET | `/layers/{id}` | レイヤーGeoJSON | GeoJSON FeatureCollection |
| POST | `/ingest/assets` | CSV投入（Phase 2） | `{"status": "ok", "count": N}` |

### 6.2 レスポンススキーマ

```python
# schemas.py（Pydantic）

class Asset(BaseModel):
    id: str
    name: str
    lat: float
    lon: float
    flood_score: float          # 0–5
    water_score: float          # 0–5
    biodiv_score: float         # 0–5
    total_score: float          # 計算済み
    risk_level: str             # "Low" / "Medium" / "High"
    bcp_critical: bool          # BCP重要拠点フラグ
    description: str | None     # 短い説明（テンプレ）

class LayerMeta(BaseModel):
    id: str                     # "flood" / "water_stress" / "biodiversity"
    name: str                   # 表示名
    type: str                   # "geojson"
    default_on: bool            # 起動時のデフォルトON/OFF
    color: str                  # レイヤー色（#HEX）
```

### 6.3 CORS

- `CORS_ORIGINS` は環境変数で管理。ローカルは `http://localhost:3000`、AWS上では実際のドメインに変える。
- OpenAPI docs は `/docs`（Swagger）と `/redoc` で自動公開。

---

## 7. デモデータ

### 7.1 demo_assets.csv（20件、東京周辺）

| id | name | lat | lon | flood_score | water_score | biodiv_score | bcp_critical | description |
|---|---|---|---|---|---|---|---|---|
| A001 | 東京中央倉庫 | 35.6762 | 139.6503 | 4.5 | 3.0 | 1.5 | true | 東京湾岸・浸水リスク高 |
| A002 | 横浜ターミナル | 35.4437 | 139.6432 | 3.8 | 2.5 | 2.0 | true | 港湾近接・高潮リスク |
| … | … | … | … | … | … | … | … | … |

> Claude Codeは 20 件分を実際に生成する。緯度経度は東京周辺（35.5–35.8, 139.5–140.0）で現実的な物流拠点を想定して。

### 7.2 GeoJSON レイヤー（3件）

各レイヤーは東京周辺のポリゴン（数件〜十件程度）で構成する。

- `flood_hazard.geojson` — 洪水ハザード地域（河川・内水・湾岸エリア）
- `water_stress.geojson` — 水ストレス高リスク地域
- `biodiversity.geojson` — 保護地域・生態系重要地域

> データは「サンプルで動く」状態で十分。後で実データ（IBAT・Aqueduct等）に差し替え可能な設計にする。

---

## 8. UI 仕様

### 8.1 画面構成

```
┌──────────────────────────────────────────────────────┐
│  Header: "TNFD 拠点自然リスクマップ"                  │
├──────────┬───────────────────────────────────────────┤
│ 左パネル  │         地図エリア（MapLibre GL JS）       │
│          │                                           │
│ ランキング│  [ベースマップ + 拠点ピン + リスクレイヤー] │
│ Top 10   │                                           │
│          │              右上: レイヤートグル          │
│  ①東京中央│              ☑ Flood Hazard              │
│    ■■■■  │              ☑ Water Stress               │
│  ②横浜TR │              ☐ Biodiversity               │
│    ■■■░  │                                           │
│  …       │  [クリック時: ポップアップ]                │
│          │  ┌─────────────────────┐                  │
│          │  │ 東京中央倉庫         │                  │
│          │  │ 総合: 4.1 ● High   │                  │
│          │  │ Flood:  4.5 ████░  │                  │
│          │  │ Water:  3.0 ███░░  │                  │
│          │  │ Biodiv: 1.5 █░░░░  │                  │
│          │  │ 洪水：浸水深推定高リスク│                │
│          │  └─────────────────────┘                  │
└──────────┴───────────────────────────────────────────┘
```

### 8.2 拠点ピン仕様

| risk_level | 色 | アイコン |
|---|---|---|
| High | 赤（#E53935） | ● 大径 |
| Medium | 橙（#FB8C00） | ● 中径 |
| Low | 緑（#43A047） | ● 小径 |

### 8.3 レイヤートグル仕様

- 右上に配置。各レイヤーのON/OFFを個別に切り替え可能。
- 切り替えタイミングで `GET /layers/{id}` を呼び、GeoJSONをMapに追加/削除する。
- レイヤーの色・透過率は `LayerMeta.color` で統一（APIから受け取る）。

### 8.4 ポップアップ仕様

- 拠点ピンクリック時に表示。
- 内訳バーグラフ（小さくでも視覚インパクトがある）を含む。
- 根拠の短文はCSVの `description` を使用（テンプレでOK）。

### 8.5 ランキングパネル仕様

- 左パネルに `total_score` 降順で Top 10 表示。
- クリック →該該拠点へ地図がズーム → ポップアップ自動表示。
- 各行に内訳バーを小さく表示（「なぜ高い？」が一目でわかる）。

### 8.6 オフライン・オンライン 切り替え

- `NEXT_PUBLIC_OFFLINE_TILES=true` かつ `data/mbtiles/tokyo.mbtiles` がある場合 → `tileserver-gl`（ローカル）を使用。
- それ以外 → `NEXT_PUBLIC_FALLBACK_TILES`（OpenStreetMap等の公開タイル）へフォールバック。
- この切り替えは `utils/tileUrl.ts` で環境変数に基づいて静的に決定する。

---

## 9. オフラインタイル方針（別タスク）

> **このタスク（Claude Code実装）ではMBTilesの生成は行えない。** 以下を README に明記し、別途手動で準備する。

### 9.1 準備手順（READMEに記載内容）

1. [Mapbox Studio](https://studio.mapbox.com/) または [Maputnik](https://maputnik.github.io/) で東京周辺（bbox: `139.5,35.4,140.0,35.85`）のタイルを エクスポート。
2. エクスポート形式は **MBTiles** を選ぶ。
3. ファイル名を `tokyo.mbtiles` とし、リポジトリの `data/mbtiles/` に配置する。
4. `docker-compose.yml` の `tiles` サービスの volume mount で自動に読み込まれる。
5. `NEXT_PUBLIC_OFFLINE_TILES=true`（デフォルト）のままで動く。

### 9.2 デモ当日の確認チェック

- `data/mbtiles/tokyo.mbtiles` が存在するか確認。
- インターネット切断状態で `docker compose up` → 地図が表示されるか確認。

---

## 10. 実装手順（Claude Codeが行うこと）

### Phase 1: リポジトリ雛形＋データ

1. リポジトリ構成（Section 3）を作成。
2. `docker-compose.yml`（Section 4）を作成。
3. `shared/scoring/weights.yaml`（Section 5）を作成。
4. `data/demo_assets.csv` 20件を生成（東京周辺、現実的な緯度経度）。
5. `data/demo_layers/*.geojson` 3件を生成（東京周辺のポリゴン）。

### Phase 2: API実装

1. `services/api/` を構築（Dockerfile, requirements.txt, コード）。
2. PostgreSQL + PostGIS への接続を環境変数で管理。
3. Seed スクリプトを実装（起動時にCSVからDBに投入）。
4. スコア計算を API側で実装（weights.yaml を読み込む）。
5. 全エンドポイントを実装し、OpenAPI docs で確認。

### Phase 3: UI実装

1. `services/ui/` を構築（Next.js + MapLibre GL JS）。
2. 起動時に `/assets` と `/layers` を取得。
3. 拠点ピン表示（色＝risk_level）。
4. レイヤートグル + GeoJSON表示/非表示。
5. ポップアップ（内訳バー＋根拠文）。
6. ランキングパネル（Top10 + ズーム連動）。
7. オフライン/オンライン タイルフォールバック。

### Phase 4: 検証

1. `docker compose up --build` で全サービス起動確認。
2. UI表示・ピン・レイヤー切替・ポップアップ・ランキング連動を確認。
3. README を完成（コマンド＋期待挙動＋オフラインタイル導入手順）。

---

## 11. 受け入れ基準（Done の定義）

- [ ] `docker compose up --build` で UI / API / DB / Tiles が立ち上がる
- [ ] UIで拠点ピン（色分け）が見える
- [ ] レイヤートグルでGeoJSONの表示・非表示が切り替わる
- [ ] ピンクリックでスコア内訳ポップアップが見える
- [ ] Top10ランキングと地図が連動（クリック→ズーム→ポップアップ）
- [ ] API の `/docs` で OpenAPI 仕様が確認できる
- [ ] 環境変数の変更だけで接続先が切り替わる（AWS移行の土台）
- [ ] READMEがデモ実行に十分（コマンド・期待挙動・オフラインタイル導入手順）

---

## 12. セキュリティ・運用の注意

- ブラウザから外部へのリクエスト先は、`NEXT_PUBLIC_API_URL` と `NEXT_PUBLIC_TILES_URL`（環境変数）以外には行かない。
- OpenAPI docs (`/docs`, `/redoc`) はデモ用で公開OK。AWS移動後は認証・無効化を検討。
- `.env` ファイルは `.gitignore` に追加し、`.env.example` のみをコミットする。
- DBパスワードはデフォルト値を持たせるが、本番（AWS）では必ず環境変数で上書きする。

---

## 13. 将来拡張のための設計ポイント（MVPで仕込む）

| 拡張事項 | MVPで仕込むポイント |
|---|---|
| 実データ差し替え | GeoJSONはAPIで配信 → ファイルを変えるだけで切り替え可能 |
| AIエージェント層追加 | FastAPIのエンドポイント命名・スキーマは「外部から呼ばれる」前提で設計 |
| 新レイヤー追加 | weights.yaml に新項目を追加 + GeoJSON + APIルーティングで完了 |
| 財務換算（ストレステスト） | Asset スキーマに `asset_value` フィールドを持たせ、スコア計算と分離 |
| サプライヤーリスク | 別エンドポイント（`/suppliers`）で同じDB上に追加可能 |
| CSV再投入 | `POST /ingest/assets` で随時流し込み可能（Phase 2で実装） |
| オフライン拡張 | MBTilesのbbox変更で全国対応可能 |

---

*以上がClaude Codeに渡す仕様書の全文です。これを1つ読んで動くリポジトリを生成できる粒度にしています。*
