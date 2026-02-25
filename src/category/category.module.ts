import { Module } from '@nestjs/common';
import { CategoriesService } from './category.service';
import { CategoriesController } from './category.controller';
import { PrismaService } from '../../prisma/prisma.service';

@Module({
  providers: [CategoriesService, PrismaService],
  controllers: [CategoriesController],
  exports: [CategoriesService],
})
export class CategoriesModule {}
