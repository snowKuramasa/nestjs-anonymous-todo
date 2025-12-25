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