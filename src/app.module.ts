import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsModule } from './bookings/bookings.module';
import { UsersModule } from './users/users.module';
import { ServicesModule } from './services/services.module';
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [ TypeOrmModule.forRoot({
  type: 'postgres',
  host: 'ep-plain-waterfall-aiyp1qg7-pooler.c-4.us-east-1.aws.neon.tech',
  port: 5432,
  username: 'neondb_owner',
  password: 'npg_OdXQD9UyAu8N',
  database: 'neondb',
  autoLoadEntities: true,
  synchronize: true,
  ssl: {
    rejectUnauthorized: false,
  },
}), BookingsModule, UsersModule, ServicesModule, AuthModule

  
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
