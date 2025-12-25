# NestJS + Prisma v7 Fullstack Template

NestJS と Prisma v7 (Driver Adapters) を使用したバックエンド開発のテンプレートです。
DBには PostgreSQL (Docker) を使用し、型安全かつバリデーションが設定された CRUD 環境がすぐに整います。

## 🛠 技術スタック
- **Framework:** NestJS
- **ORM:** Prisma v7 (w/ Driver Adapters)
- **DB:** PostgreSQL 17 (Docker)
- **Validation:** class-validator, class-transformer

## 🚀 セットアップ手順

### 1. リポジトリのクローンと依存関係のインストール
```bash
# クローン (または Use this template で作成)
git clone <your-repo-url>
cd <your-repo-name>/backend

# 依存関係のインストール
npm install
```

### 2. 環境変数の設定
backend ディレクトリで .env ファイルを作成します。

```bash
cp .env.example .env
```

### 3. データベースの起動 (Docker)
ルートディレクトリに戻って Docker コンテナを起動します。

```Bash
docker-compose up -d
```

### 4. データベースのマイグレーションと型生成

```Bash

cd backend
npx prisma migrate dev --name init
npx prisma generate
```

### 5. アプリケーションの起動

```Bash
npm run start:dev
```
🧪 動作確認
起動後、以下の curl コマンドで User の作成が可能です。

```bash

curl -X POST http://localhost:3000/users \
-H "Content-Type: application/json" \
-d '{"email": "test@example.com", "name": "Developer"}'
🔍 便利ツール
Prisma Studio: npx prisma studio (DBの内容をブラウザで確認)
```


---

### 6. `.gitignore` の確認（重要）
もし設定していない場合は、ルートディレクトリまたは `backend/` 直下の `.gitignore` に以下が入っているか確認してください。

```text
# .gitignore
node_modules/
dist/
.env
# Prisma
/prisma/migrations/
```