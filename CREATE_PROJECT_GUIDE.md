## NestJS + Prisma v7 


### ディレクトリ構成

```
sample-app/                  # ルートディレクトリ
├── backend/                 # NestJS プロジェクト (API)
│   ├── src/                 # ソースコード
│   ├── prisma/              # DBスキーマ・マイグレーション
│   └── Dockerfile           # Backend用イメージ定義
├── docker-compose.yml       # サービス全体の司令塔
└── .gitignore               # Git除外設定（ルートで一括管理）

```

### ルートディレクトリの作成

```Bash
mkdir sample-app
cd sample-app
```


### Backend (NestJS) の生成

```Bash
mkdir backend
cd backend

# カレントディレクトリ(.)にNestJSをインストール
npx @nestjs/cli new . --package-manager npm

# NestJSが勝手に作った .git フォルダを削除（ルートで一括管理するため）
rm -rf .git
```

### Prisma v7 とアダプターの導入

```Bash
# Prisma本体
npm install @prisma/client@latest
npm install prisma@latest --save-dev

# アダプター・設定用パーツ
npm install pg @prisma/adapter-pg @nestjs/config @nestjs/mapped-types
npm install @types/pg --save-dev
npm install class-validator class-transformer # DTOバリデーション用

# Prisma初期化（PostgreSQLを指定）
npx prisma init --datasource-provider postgresql
```

### スキーマの編集と「型」の生成
`src/prisma/prisma.service.ts` を作る前に、設定を済ませて型を生成します。
`prisma/schema.prisma` を開き、以下のように編集します。

```ts
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["driverAdapters"] // アダプター方式を有効化
}

datasource db {
  provider = "postgresql"
}

// テンプレート用の初期モデル
model User {
  id    Int     @id @default(autoincrement())
  email String  @unique
  name  String?
}
```
編集後、コードを書く前に型を生成します。

```Bash
# これにより、後で作成するServiceが参照する「型」が作られます
npx prisma generate
```

### PrismaService (Adapter版) の実装手順

アダプター方式を使うために、PostgreSQL用のドライバとアダプターをインストールします。
`また、ConfigService` を使うための NestJS モジュールも必要です。

```Bash


# backend ディレクトリで実行
npm install pg @prisma/adapter-pg
npm install @types/pg --save-dev
npm install @nestjs/config
```

### Dockerの配置
ルートディレクトリに移動して、DB用の `docker-compose.yml `を作成します。

`docker-compose.yml` (ルート直下)

```YAML
version: "3.8"
services:
  db:
    image: postgres:17
    container_name: sample-app-db
    restart: always
    environment:
      POSTGRES_USER: user
      POSTGRES_PASSWORD: password
      POSTGRES_DB: sample_db
    ports:
      - "5432:5432"
    volumes:
      - db_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d sample_db -h localhost || exit 1"]
      interval: 5s
      timeout: 5s
      retries: 10
volumes:
  sample_db_data:
```

### 接続設定の同期
`backend/.env` を開き、Dockerの設定と接続文字列を合わせます。

backend/.env
```
DATABASE_URL="postgresql://user:password@localhost:5432/sample_db?schema=public"
```


### PrismaService の作成

`backend/src/prisma/prisma.service.ts` を作成

```ts
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService) {
    const url = config.get<string>('DATABASE_URL');
    if (!url) {
      throw new Error('DATABASE_URL is not defined. Set it in .env or environment variables.');
    }
    const adapter = new PrismaPg({ connectionString: url });
    super({ adapter } as any);
  }
  // アプリが起動した時に実行される
  async onModuleInit() {
    await this.$connect();
  }

  // アプリが終了する時に実行される
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

### PrismaModule を作成する

個別の Module で毎回 PrismaService を定義するのではなく、一つの Module にまとめて使い回します。

`src/prisma/prisma.module.ts` (新規作成)

```ts

import { Module, Global } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // これをつけると、他のModuleでいちいちimportしなくて良くなります
@Module({
  providers: [PrismaService],
  exports: [PrismaService], // 外から使えるようにエクスポートする
})
export class PrismaModule {}
```

### AppModule への登録

`PrismaService` をアプリ全体で使えるように、`app.module.ts` に `ConfigModule` と共に登録します。


```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaService } from './prisma/prisma.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true, // これでどこでも ConfigService が使えます
      PrismaModule
    }),
  ],
  providers: [PrismaService],
  exports: [PrismaService], // 他のModuleでも使い回すなら export しておくと便利
})
export class AppModule {}
```



### DBへの反映
以下のコマンドを叩いて、テーブルを作成します。

```Bash
npx prisma migrate dev --name init
```


### Users モジュールを用意(テスト)

#### Usersモジュールの生成
NestJSのCLIを使って、必要なファイルを一括生成します。
これで `src/users/ `フォルダの中に、モジュール、コントローラー、サービスが揃います。
```Bash
# backend ディレクトリで実行
npx nest generate module users
npx nest generate controller users
npx nest generate service users
```

#### DTO（データ転送オブジェクト）
`src/users/dto/create-user.dto.ts`

```ts

import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateUserDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  name?: string;
}
```

#### UsersService

`src/users/users.service.ts`

```ts

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    return this.prisma.user.create({ data: dto });
  }

  async findAll() {
    return this.prisma.user.findMany();
  }
}
```

#### UsersController
HTTPリクエストを受け取る窓口を作ります。

`src/users/users.controller.ts`

```ts
import { Controller, Get, Post, Put, Body, Param, ParseIntPipe } from '@nestjs/common';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  create(@Body() body: { email: string; name?: string }) {
    return this.usersService.create(body);
  }

  @Get()
  findAll() {
    return this.usersService.findAll();
  }
}
```

#### UsersModule で PrismaService を使えるようにする

`UsersModule` が `PrismaService` を認識できるようにインポート設定を確認します。

`src/users/users.module.ts`

```ts
import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { PrismaService } from '../prisma/prisma.service'; // 追加

@Module({
  controllers: [UsersController],
  providers: [UsersService, PrismaService], // PrismaServiceを追加
})
export class UsersModule {}
```

### AppModule の修正
src/app.module.ts

```ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    UsersModule, // 追記
  ],
})
export class AppModule {}
```

#### テーブルを作成

```bash
npx prisma migrate dev --name init
```

### アプリ起動

```bash
# コンテナビルド（初回）
docker-compose up -d

# コンテナ起動（初回以降）
docker-compose start

# コンテナ停止
docker-compose stop

# バックエンド起動
cd backend
npm run start:dev
```



#### 動作確認の方法

`npm run start:dev` でアプリを起動した状態で、以下のテストを行ってみてください。

- POST（作成）:

```Bash
curl -X POST http://localhost:3000/users \
-H "Content-Type: application/json" \
-d '{"email": "test@example.com", "name": "Gemini"}'
```

- GET（一覧）:

```Bash
curl http://localhost:3000/users
```

### Prisma Studio の起動

`backend` ディレクトリで以下のコマンドを実行してください。
コマンドを実行すると、自動的にブラウザで http://localhost:5555 が開きます。
User モデルをクリックすると、先ほど curl で追加したデータが一覧で表示されます。
値を直接書き換えて「Save changes」を押すと、DBの内容を更新できます。

```Bash
npx prisma studio
```