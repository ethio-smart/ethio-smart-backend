import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { OtpService } from './otp.service';

@Module({
   imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET ||'"MOLA KASA"',
      signOptions: { expiresIn: '15m' },
    }),
  ],           
  providers: [AuthService,OtpService],
  controllers: [AuthController]
})
export class AuthModule {}
