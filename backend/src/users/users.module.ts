import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { PrismaService } from '../prisma/prisma.service'; // 追加

@Module({
  controllers: [UsersController],
  providers: [UsersService, PrismaService], // PrismaServiceを追加
})
export class UsersModule {}